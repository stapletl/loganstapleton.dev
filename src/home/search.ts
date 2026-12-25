// The start of the story: a request in plain words, and the filters that its words turn into. The filters stay for the map (map.ts).
import { faded, font, type Pen } from "./pen.ts";
import { AT, easeInOut, easeOut, FILTERS, mix, part, settle } from "./story.ts";

/** The request, and which of FILTERS its parts become. The demo's AI makes exactly these of it. */
const REQUEST: [words: string, filter?: number][] = [["Three bedrooms", 3], [" for us and "], ["our cat", 2], [", "], ["under ¥200,000", 1], [", "], ["within 40 minutes of\u00a0Ikebukuro", 0]];
const TEXT = REQUEST.map(([words]) => words).join("");

/** When each letter is there, in seconds: quicker inside a word, with a breath after a comma. */
const TYPING = 1.8;
const typed = (() => {
  let sum = 0;
  const times = [...TEXT].map((letter, i) => (sum += letter === " " ? 1.5 : TEXT[i - 1] === "," ? 4 : 1 + 0.45 * Math.sin(i * 2.7)));
  return times.map((time) => AT.search + 0.35 + (time / sum) * TYPING);
})();
const PRESS = AT.ask - 0.5;

/** The box with the request, below the place of the filters. */
const BOX = { left: 60, width: 880, pad: 50, line: 66, size: 45, top: 318 };
const CHIP = { size: 38, height: 78, pad: 28, gap: 18, left: 42, top: 42 };
/** How long the words of a filter are on their way. */
const FLIGHT = 0.9;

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
/** The middles of the filters, in two rows at the top. They are in the demo's order. */
function rows(widths: number[]): Point[] {
  return [
    [0, 1],
    [2, 3],
  ].flatMap((row, n) => {
    let x = CHIP.left;
    return row.map((i): Point => {
      const middle: Point = [x + widths[i] / 2, CHIP.top + n * (CHIP.height + CHIP.gap) + CHIP.height / 2];
      x += widths[i] + CHIP.gap;
      return middle;
    });
  });
}

export function search(pen: Pen) {
  const runs = layOut(pen);
  font(pen, CHIP.size);
  const widths = FILTERS.map(({ label }) => pen.measureText(label).width + 2 * CHIP.pad);
  const places = rows(widths);
  const height = 2 * BOX.pad + (runs[runs.length - 1].line + 1) * BOX.line - 14;
  /** When the words of a filter leave the request, in the order in which they are read. */
  const reading = REQUEST.flatMap(([, filter]) => (filter === undefined ? [] : [filter]));
  const leaves = (filter: number) => AT.ask + 0.55 + reading.indexOf(filter) * 0.25;

  return (pen: Pen, t: number) => {
    const { colour } = pen;
    const read = easeInOut(part(t, AT.ask, 0.5));
    const out = easeInOut(part(t, AT.map, 0.45));
    const top = BOX.top - 50 * out;
    const base = (line: number) => top + BOX.pad + line * BOX.line + 38;
    pen.textAlign = "left";
    pen.lineCap = "round";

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
        faded(pen, filter === undefined ? mix(1, 0.55, read) : 1 - mark, () => {
          pen.fillStyle = colour.text;
          pen.fillText(shown, at, base(line));
        });
        // Words that have left stay behind as a trace.
        faded(pen, filter === undefined ? 0 : mark * mix(1, 0.35, part(t, leaves(filter), 0.3)), () => {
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

    // ---- the filters: marked words lift off, and turn into one on the way ----
    const away = 1 - part(t, AT.dive, 0.3);
    pen.textAlign = "center";
    // Those that leave later pass over the ones that are there already.
    reading.forEach((i) => {
      const { label, at } = FILTERS[i];
      const k = part(t, leaves(i), FLIGHT);
      if (k <= 0) return;
      const go = easeInOut(k);
      const done = easeOut(part(t, at, 0.3));
      const [x, y] = places[i];
      // Words on two lines start as two slips of paper, which meet where the filter goes.
      const slips = runs
        .filter(({ filter }) => filter === i)
        .map((run) => ({
          text: run.text,
          x: mix(BOX.left + BOX.pad + run.x + run.width / 2, x, go),
          y: mix(base(run.line) - 14, y, go),
          width: mix(run.width + 28, widths[i], go),
          height: mix(68, CHIP.height, go),
        }));
      /** All slips as one shape, this much bigger on each side. */
      const shape = (more: number) => {
        pen.beginPath();
        for (const slip of slips) pen.roundRect(slip.x - slip.width / 2 - more, slip.y - slip.height / 2 - more, slip.width + 2 * more, slip.height + 2 * more, 12 + more);
      };
      const size = 1 + 0.06 * Math.sin(Math.PI * part(t, at, 0.35));
      faded(pen, Math.min(1, k * 8) * away, () => {
        pen.save();
        pen.translate(x, y - 30 * (1 - away));
        pen.scale(size, size);
        pen.translate(-x, -y);
        shape(2);
        pen.fillStyle = colour.ink;
        pen.fill();
        shape(-2);
        pen.fillStyle = colour.field;
        pen.fill();
        // Over the edge as well, or a pale line shows between the two.
        faded(pen, done, () => {
          shape(0);
          pen.fillStyle = colour.ink;
          pen.fill();
        });
        pen.clip();
        pen.fillStyle = colour.ink;
        font(pen, BOX.size);
        faded(pen, 1 - part(k, 0.3, 0.25), () => {
          for (const slip of slips) pen.fillText(slip.text, slip.x, slip.y + 15);
        });
        font(pen, CHIP.size);
        const [middleX, middleY] = (["x", "y"] as const).map((side) => slips.reduce((sum, slip) => sum + slip[side], 0) / slips.length);
        faded(pen, part(k, 0.5, 0.25), () => {
          pen.fillText(label, middleX, middleY + 13);
          faded(pen, done, () => {
            pen.fillStyle = colour.field;
            pen.fillText(label, middleX, middleY + 13);
          });
        });
        pen.restore();
      });
    });
  };
}
