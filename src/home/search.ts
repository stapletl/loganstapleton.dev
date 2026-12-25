// The start of the story: a request in plain words, and the filters that the AI makes of it. The filters stay for the map (map.ts).
import { faded, font, type Pen } from "./pen.ts";
import { AT, easeInOut, easeOut, FILTERS, mix, part, settle } from "./story.ts";

/** The request, and which of FILTERS its parts become. The demo's AI makes exactly these of it. */
const REQUEST: [words: string, filter?: number][] = [["Three bedrooms", 3], [" for us and "], ["our cat", 2], [", "], ["under ¥200,000", 1], [", "], ["within 40 minutes of\u00a0Ikebukuro", 0]];
const TEXT = REQUEST.map(([words]) => words).join("");

/** When each letter is there, in seconds: quicker inside a word, with a breath after a comma. */
const TYPING = 2.8;
const typed = (() => {
  let sum = 0;
  const times = [...TEXT].map((letter, i) => (sum += letter === " " ? 1.5 : TEXT[i - 1] === "," ? 4 : 1 + 0.45 * Math.sin(i * 2.7)));
  return times.map((time) => AT.search + 0.35 + (time / sum) * TYPING);
})();
const PRESS = AT.ask - 0.5;

/** The box with the request: where it is typed, and where it waits for the filters. */
const BOX = { left: 60, width: 880, pad: 50, line: 66, size: 45, top: 318, up: 60 };
const NODE = { x: 500, y: 480, r: 54 };
const CHIP = { size: 38, height: 78, pad: 28, gap: 18 };
/** From the wire to a filter beside it. */
const STUB = 26;

interface Run {
  text: string;
  /** Its first letter in TEXT. */
  first: number;
  x: number;
  width: number;
  line: number;
  filter?: number;
}

/** Breaks the request into lines, and those into runs that belong to one filter or to none. */
function layOut(pen: Pen): Run[] {
  font(pen, BOX.size);
  const wide = (text: string) => pen.measureText(text).width;
  const lines: { text: string; first: number }[] = [{ text: "", first: 0 }];
  let at = 0;
  for (const word of TEXT.match(/[^ ]+ */g) as string[]) {
    const line = lines[lines.length - 1];
    if (wide((line.text + word).trimEnd()) > BOX.width - 2 * BOX.pad) lines.push({ text: word, first: at });
    else line.text += word;
    at += word.length;
  }
  const owner = REQUEST.flatMap(([words], i) => [...words].map(() => i));
  return lines.flatMap(({ text, first }, line) => {
    const runs: Run[] = [];
    for (let from = 0; from < text.trimEnd().length; ) {
      let to = from;
      while (to < text.trimEnd().length && owner[first + to] === owner[first + from]) to++;
      runs.push({ text: text.slice(from, to), first: first + from, x: wide(text.slice(0, from)), width: wide(text.slice(from, to)), line, filter: REQUEST[owner[first + from]][1] });
      from = to;
    }
    return runs;
  });
}

type Point = [x: number, y: number];
/** Two rows of filters, on both sides of the wire from the AI or from the left edge of the picture. They are in the demo's order. */
function rows(widths: number[], top: number, wired: boolean): Point[] {
  return [
    [0, 1],
    [2, 3],
  ].flatMap((row, n) => {
    let x = wired ? NODE.x - STUB - widths[row[0]] : 42;
    return row.map((i, side): Point => {
      if (wired && side) x = NODE.x + STUB;
      const middle: Point = [x + widths[i] / 2, top + n * (CHIP.height + CHIP.gap) + CHIP.height / 2];
      x += widths[i] + CHIP.gap;
      return middle;
    });
  });
}

export function search(pen: Pen) {
  const runs = layOut(pen);
  font(pen, CHIP.size);
  const widths = FILTERS.map(({ label }) => pen.measureText(label).width + 2 * CHIP.pad);
  const [below, above] = [rows(widths, 625, true), rows(widths, 42, false)];
  const height = 2 * BOX.pad + (runs[runs.length - 1].line + 1) * BOX.line - 14;
  /** When the words of a filter leave for the AI, in the order in which they are read, and when it comes back. */
  const reading = REQUEST.flatMap(([, filter]) => (filter === undefined ? [] : [filter]));
  const leaves = (filter: number) => AT.ask + 0.75 + reading.indexOf(filter) * 0.2;
  const comes = (filter: number) => AT.ask + 2.35 + filter * 0.17;

  return (pen: Pen, t: number) => {
    const { colour } = pen;
    const rise = easeInOut(part(t, AT.ask, 0.7));
    const out = easeInOut(part(t, AT.map, 0.45));
    const top = mix(BOX.top, BOX.up, rise) - 50 * out;
    const base = (line: number) => top + BOX.pad + line * BOX.line + 38;
    pen.textAlign = "left";
    pen.lineCap = "round";

    // ---- the way to the AI and back ----
    faded(pen, 1 - out, () => {
      pen.strokeStyle = colour.pale;
      pen.lineWidth = 4;
      const wire = (k: number, draw: () => void) => {
        if (k <= 0) return;
        pen.setLineDash([k * 600, 1200]);
        pen.beginPath();
        draw();
        pen.stroke();
        pen.setLineDash([]);
      };
      wire(easeInOut(part(t, AT.ask + 0.4, 0.6)), () => {
        pen.moveTo(NODE.x, top + height);
        pen.lineTo(NODE.x, NODE.y - NODE.r);
      });
      wire(easeInOut(part(t, comes(0) - 0.35, 0.8)), () => {
        pen.moveTo(NODE.x, NODE.y + NODE.r);
        pen.lineTo(NODE.x, below[3][1]);
      });
      FILTERS.forEach((_, i) =>
        wire(part(t, comes(i) + 0.15, 0.15), () => {
          pen.moveTo(NODE.x, below[i][1]);
          pen.lineTo(NODE.x + (i % 2 ? STUB : -STUB), below[i][1]);
        }),
      );
    });

    // ---- the request ----
    faded(pen, 1 - out, () => {
      pen.beginPath();
      pen.roundRect(BOX.left, top, BOX.width, height, 16);
      pen.fillStyle = colour.field;
      pen.fill();
      pen.strokeStyle = colour.ink;
      pen.lineWidth = 5;
      pen.stroke();
      font(pen, BOX.size);
      const letters = typed.filter((time) => time <= t).length;
      if (!letters) {
        pen.fillStyle = colour.muted;
        faded(pen, 0.7, () => pen.fillText("What are you looking for?", BOX.left + BOX.pad, base(0)));
      }
      let caret: Point = [BOX.left + BOX.pad, base(0)];
      for (const { text, first, x, width, line, filter } of runs) {
        const shown = text.slice(0, Math.max(0, letters - first));
        if (!shown) continue;
        const at = BOX.left + BOX.pad + x;
        const mark = filter === undefined ? 0 : easeOut(part(t, leaves(filter) - 0.45, 0.35));
        faded(pen, mark * 0.14, () => {
          pen.beginPath();
          pen.roundRect(at - 7, base(line) - 42, width + 14, 56, 8);
          pen.fillStyle = colour.ink;
          pen.fill();
        });
        // What no filter needs steps back.
        faded(pen, filter === undefined ? mix(1, 0.55, rise) : 1, () => {
          pen.fillStyle = colour.text;
          pen.fillText(shown, at, base(line));
        });
        faded(pen, mark, () => {
          pen.fillStyle = colour.ink;
          pen.fillText(shown, at, base(line));
        });
        caret = [at + pen.measureText(shown).width, base(line)];
      }
      const typing = letters > 0 && letters < TEXT.length;
      if (t < PRESS && (typing || Math.floor((t + 0.25) * 2) % 2 === 0)) {
        pen.fillStyle = colour.ink;
        pen.fillRect(caret[0] + 3, caret[1] - 40, 4.5, 50);
      }
      // The button, which goes in when it is pressed.
      const push = 1 - 0.14 * Math.sin(Math.PI * part(t, PRESS, 0.35));
      pen.save();
      pen.translate(BOX.left + BOX.width - 62, top + height - 62);
      pen.scale(push, push);
      pen.beginPath();
      pen.roundRect(-42, -42, 84, 84, 10);
      pen.fillStyle = colour.ink;
      pen.fill();
      pen.beginPath();
      pen.arc(-5, -5, 16, 0, 2 * Math.PI);
      pen.moveTo(7, 7);
      pen.lineTo(20, 20);
      pen.strokeStyle = colour.field;
      pen.lineWidth = 6.5;
      pen.stroke();
      pen.restore();
    });

    // ---- the AI ----
    const there = part(t, AT.ask + 0.35, 0.45);
    faded(pen, Math.min(1, there * 3) * (1 - out), () => {
      const swell = REQUEST.reduce((sum, [, filter]) => sum + (filter === undefined ? 0 : Math.sin(Math.PI * part(t, leaves(filter) + 0.55, 0.3))), 0);
      const r = NODE.r * settle(there) * (1 + 0.07 * swell);
      const busy = part(t, AT.ask + 1.1, 0.3) * (1 - part(t, AT.ask + 3, 0.35));
      faded(pen, busy, () => {
        pen.save();
        pen.translate(NODE.x, NODE.y);
        pen.rotate((t - AT.ask) * 3.2);
        pen.beginPath();
        pen.arc(0, 0, r + 20, 0, 2 * Math.PI);
        pen.setLineDash([(2 * Math.PI * (r + 20)) / 24, (2 * Math.PI * (r + 20)) / 12]);
        pen.strokeStyle = colour.ink;
        pen.lineWidth = 5;
        pen.stroke();
        pen.restore();
      });
      pen.beginPath();
      pen.arc(NODE.x, NODE.y, r, 0, 2 * Math.PI);
      pen.fillStyle = colour.ink;
      pen.fill();
      font(pen, 42 * settle(there), 700);
      pen.textAlign = "center";
      pen.fillStyle = colour.field;
      pen.fillText("AI", NODE.x, NODE.y + 15);
      pen.textAlign = "left";
    });

    // ---- the words on their way there ----
    font(pen, BOX.size);
    for (const { text, x, width, line, filter } of runs) {
      if (filter === undefined) continue;
      const k = part(t, leaves(filter), 0.75);
      if (k <= 0 || k >= 1) continue;
      const go = easeInOut(k);
      const size = mix(1, 0.12, go ** 1.5);
      faded(pen, 1 - go ** 6, () => {
        pen.save();
        pen.translate(mix(BOX.left + BOX.pad + x + width / 2, NODE.x, easeOut(k) * go), mix(base(line) - 14, NODE.y, go));
        pen.scale(size, size);
        // The marked words lift off as a slip of paper of their own.
        pen.beginPath();
        pen.roundRect(-width / 2 - 14, -34, width + 28, 68, 10);
        pen.fillStyle = colour.field;
        pen.fill();
        pen.strokeStyle = colour.ink;
        pen.lineWidth = 4;
        pen.stroke();
        pen.textAlign = "center";
        pen.fillStyle = colour.ink;
        pen.fillText(text, 0, 15);
        pen.restore();
      });
    }

    // ---- the filters ----
    const away = 1 - part(t, AT.dive, 0.3);
    font(pen, CHIP.size);
    pen.textAlign = "center";
    FILTERS.forEach(({ label, at }, i) => {
      const k = part(t, comes(i), 0.6);
      if (k <= 0) return;
      // Down the wire, and off to its side.
      const [down, side] = [easeOut(Math.min(1, k * 1.5)), easeOut(part(k, 0.2, 0.8))];
      const [lift, done] = [easeInOut(part(t, AT.map + i * 0.05, 0.7)), easeOut(part(t, at, 0.3))];
      const size = mix(0.12, 1, settle(part(k, 0.15, 0.85))) * (1 + 0.06 * Math.sin(Math.PI * part(t, at, 0.35)));
      faded(pen, Math.min(1, k * 3) * away, () => {
        pen.save();
        pen.translate(mix(mix(NODE.x, below[i][0], side), above[i][0], lift), mix(mix(NODE.y + NODE.r, below[i][1], down), above[i][1], lift) - 30 * (1 - away));
        pen.scale(size, size);
        pen.beginPath();
        pen.roundRect(-widths[i] / 2, -CHIP.height / 2, widths[i], CHIP.height, 12);
        pen.fillStyle = colour.field;
        pen.fill();
        faded(pen, done, () => {
          pen.fillStyle = colour.ink;
          pen.fill();
        });
        pen.strokeStyle = colour.ink;
        pen.lineWidth = 4;
        pen.stroke();
        pen.fillStyle = colour.ink;
        pen.fillText(label, 0, 13);
        faded(pen, done, () => {
          pen.fillStyle = colour.field;
          pen.fillText(label, 0, 13);
        });
        pen.restore();
      });
    });
  };
}
