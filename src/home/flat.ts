// The middle of the story, as a drawing: rectangles, walls and doors, furniture, and the check that moves the washing machine.
// Units are metres. `markup` is the drawing before it starts, and `drawFlat` puts it at any moment of the story.
import { drawFacing, drawPiece, n2 } from "./plan/fixtures.ts";
import { DIRECTION, lengthOf, parsePieces, scaleRect } from "./plan/geometry.ts";
import { plan } from "./plan/home.ts";
import type { Opening, Piece, Rect, Vector } from "./plan/types.ts";
import { AT, camera, clamp, easeInOut, easeOut, mix, part, settle, VIEW } from "./story.ts";

const { template, scale, rooms, walls, openings, pieces, balcony, box } = plan;
const [kx, ky] = scale;
/** From the front door outwards, 0 to 1: the order in which things appear. */
const DOOR: Vector = [5.5, 0];
const order = (x: number, y: number) => clamp(Math.hypot(x - DOOR[0], y - DOOR[1]) / 9.6);

// ---- the template ----
/** Space around each rectangle while they are still just rectangles. */
const GAP = 0.06;
const WET = "wbo";
/** The template at its own size, in the middle of the home it becomes. */
const inset: Vector = [(box[2] * (1 - 1 / kx)) / 2, (box[3] * (1 - 1 / ky)) / 2];
const tiles = template.rooms.flatMap(([kind, ...rects], i) =>
  rects.map((r, n) => {
    const from: Rect = [r[0] + inset[0], r[1] + inset[1], r[2], r[3]];
    return { kind, from, to: rooms[i][n + 1] as Rect };
  }),
);

/** What the home covers before it is stretched, for the map that comes down to it. */
export const footprint = tiles.map(({ from }) => from);

// ---- walls and openings ----
const lines = walls.map((w) => {
  const [x, y] = w.vertical ? [w.pos, (w.from + w.to) / 2] : [(w.from + w.to) / 2, w.pos];
  return { d: w.vertical ? `M${n2(w.pos)} ${n2(w.from)}V${n2(w.to)}` : `M${n2(w.from)} ${n2(w.pos)}H${n2(w.to)}`, wide: w.kind === 2 ? 0.2 : 0.11, when: order(x, y) };
});

interface Gap {
  kind: Opening[0];
  at: Vector;
  dir: Vector;
  long: number;
  swing: Vector | null;
  when: number;
}
const gaps = openings.map((o): Gap => {
  const at: Vector = [o[1] * kx, o[2] * ky];
  const dir = DIRECTION[o[3]];
  const long = lengthOf(o, scale);
  return { kind: o[0], at, dir, long, swing: o[0] === "d" || o[0] === "m" ? DIRECTION[o[4]] : null, when: order(at[0] + (dir[0] * long) / 2, at[1] + (dir[1] * long) / 2) };
});
/** A point along an opening, and off to its side. */
const spot = ({ at, dir }: Gap, along: number, off = 0) => `${n2(at[0] + dir[0] * along + dir[1] * off)} ${n2(at[1] + dir[1] * along + dir[0] * off)}`;

/** The gap in the wall and what is in it, `k` of the way open. */
function opening(gap: Gap, k: number): string {
  const { kind, at, dir, long, swing } = gap;
  const outer = "mwx".includes(kind);
  const half = (long / 2) * Math.min(1, k * 1.6);
  const hole = `<path class="hole" d="M${spot(gap, long / 2 - half)}L${spot(gap, long / 2 + half)}" stroke-width="${outer ? 0.23 : 0.14}"/>`;
  if (swing) {
    // The leaf turns on its hinge and draws its own arc.
    const turn = easeOut(k) * (Math.PI / 2);
    const tip = [0, 1].map((i) => at[i] + long * (Math.cos(turn) * dir[i] + Math.sin(turn) * swing[i]));
    const sweep = dir[0] * swing[1] - dir[1] * swing[0] > 0 ? 1 : 0;
    const end = `${n2(tip[0])} ${n2(tip[1])}`;
    return `${hole}<path class="thin" d="M${spot(gap, long)}A${n2(long)} ${n2(long)} 0 0 ${sweep} ${end}"/><path class="leaf" d="M${spot(gap, 0)}L${end}"/>`;
  }
  switch (kind) {
    case "o":
      return hole;
    case "s": {
      const slide = mix(0, 0.46, easeOut(k)) * long;
      return `${hole}<path class="leaf" d="M${spot(gap, 0, -0.04)}L${spot(gap, long * 0.54, -0.04)}M${spot(gap, slide, 0.04)}L${spot(gap, slide + long * 0.54, 0.04)}"/>`;
    }
    case "f": {
      const folds = Math.max(2, Math.round(long / 0.45));
      const zigzag = Array.from({ length: folds + 1 }, (_, i) => spot(gap, (long * i) / folds, i % 2 ? 0.12 * easeOut(k) : 0));
      return `${hole}<path class="leaf" d="M${zigzag.join("L")}"/>`;
    }
    default:
      return `${hole}<path class="thin" d="M${spot(gap, long / 2 - half, -0.08)}L${spot(gap, long / 2 + half, -0.08)}M${spot(gap, long / 2 - half, 0.08)}L${spot(gap, long / 2 + half, 0.08)}M${spot(gap, long / 2 - half)}L${spot(gap, long / 2 + half)}"/>`;
  }
}

// ---- furniture ----
/** Where the stretched template had the two pieces that the solver moved, by the wash room. */
const before = (kind: string) => {
  const drawn = parsePieces(template.fix).find((p) => p[0] === kind) as Piece;
  return scaleRect([drawn[1], drawn[2], drawn[3], drawn[4]], scale);
};
const MOVED = { basin: before("basin"), wm: before("wm") };
const isMoved = (kind: string): kind is keyof typeof MOVED => kind in MOVED;
const things = pieces.map((piece) => ({ piece, middle: [piece[1] + piece[3] / 2, piece[2] + piece[4] / 2], when: order(piece[1] + piece[3] / 2, piece[2] + piece[4] / 2) }));
const rectOf = ([, x, y, w, h]: Piece): Rect => [x, y, w, h];

/** The space that has to stay free in front of each door, in metres deep. */
const FREE = 0.5;
const zones = gaps
  .filter(({ kind }) => "dsf".includes(kind))
  .map((gap) => {
    const { at, dir, long, swing, kind } = gap;
    const end = [0, 1].map((i) => at[i] + dir[i] * long);
    if (swing) {
      const tip = [0, 1].map((i) => at[i] + swing[i] * long);
      const sweep = dir[0] * swing[1] - dir[1] * swing[0] > 0 ? 1 : 0;
      return { gap, blocked: false, d: `M${n2(at[0])} ${n2(at[1])}L${n2(end[0])} ${n2(end[1])}A${n2(long)} ${n2(long)} 0 0 ${sweep} ${n2(tip[0])} ${n2(tip[1])}z` };
    }
    const deep = [Math.abs(dir[1]) * FREE, Math.abs(dir[0]) * FREE];
    const wide = [Math.abs(dir[0]) * long, Math.abs(dir[1]) * long];
    return { gap, blocked: kind === "s", d: `M${n2(at[0] - deep[0])} ${n2(at[1] - deep[1])}h${n2(wide[0] + 2 * deep[0])}v${n2(wide[1] + 2 * deep[1])}h${n2(-wide[0] - 2 * deep[0])}z` };
  })
  .sort((a, b) => Number(a.blocked) - Number(b.blocked) || a.gap.when - b.gap.when);

/** Where to look while the washing machine moves, and how close. */
const CLOSE = { x: 6.95, y: 1.15, zoom: 3 };

const outline = lines
  .filter(({ wide }) => wide === 0.2)
  .map(({ d }) => d)
  .join("");
const rect = ([x, y, w, h]: Rect, gap: number) => `x="${n2(x + gap)}" y="${n2(y + gap)}" width="${n2(w - 2 * gap)}" height="${n2(h - 2 * gap)}"`;
const many = (n: number, one: (i: number) => string) => Array.from({ length: n }, (_, i) => one(i)).join("");

export const viewBox = [VIEW.x - VIEW.span / 2, VIEW.y - VIEW.span / 2, VIEW.span, VIEW.span].map(n2).join(" ");
/** Nothing can be seen of it until the map is down at the home. Then the rectangles are pale lines, waiting to be inked. */
export const markup = `<g data-all>
<g class="pale">${tiles.map(({ from }) => `<rect ${rect(from, GAP)} opacity="0"/>`).join("")}</g>
<path data-deck class="deck" d=""/>
<g data-tiles>${tiles.map(({ kind, from }) => `<rect ${rect(from, GAP)} class="${WET.includes(kind) ? "wet" : "dry"}" pathLength="1" opacity="0"/>`).join("")}</g>
<path data-size class="size" d="${outline}" opacity="0"/>
<g data-zones>${zones.map(({ d }) => `<path class="zone" d="${d}" opacity="0"/>`).join("")}</g>
<g data-things>${many(things.length, () => '<g opacity="0"></g>')}</g>
<rect data-ghost class="ghost" ${rect(MOVED.wm, 0)} rx=".05" opacity="0"/>
<g data-walls>${lines.map(({ d }) => `<path class="wall" d="${d}" opacity="0"/>`).join("")}</g>
<g data-gaps>${many(gaps.length, () => "<g></g>")}</g>
</g>`;

/** Only the furniture, black lines and white areas on nothing, to lie on the floor of the 3D scene until the real pieces grow out of it. */
export const outlines = `<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="2048" viewBox="${viewBox}"><style>*{fill:#fff;stroke:#000;stroke-width:.035px}</style>${pieces.map((piece) => drawFacing(piece, walls)).join("")}</svg>`;

/** Finds the parts of the drawing once, and returns what puts it at a moment of the story. */
export function flat(svg: SVGSVGElement): (t: number) => void {
  const find = <E extends SVGElement>(name: string) => svg.querySelector(`[data-${name}]`) as E;
  const all = find<SVGGElement>("all");
  const [tile, wall, gapAt, thing, zone] = ["tiles", "walls", "gaps", "things", "zones"].map((name) => [...find(name).children] as SVGElement[]);
  const pale = [...(svg.querySelector(".pale") as Element).children] as SVGElement[];
  const [size, ghost, deck] = [find("size"), find("ghost"), find("deck")];
  const set = (el: Element, values: Record<string, number | string>) => {
    for (const name in values) {
      const value = typeof values[name] === "number" ? String(+values[name].toFixed(3)) : values[name];
      if (el.getAttribute(name) !== value) el.setAttribute(name, value);
    }
  };
  /** Changes what is inside an element only when it is different. */
  const inside = new Map<Element, string>();
  const fill = (el: Element, svgText: string) => {
    if (inside.get(el) === svgText) return;
    inside.set(el, svgText);
    el.innerHTML = svgText;
  };

  return (t) => {
    // ---- rooms ----
    const stretch = easeInOut(part(t, AT.stretch, 1.1));
    tiles.forEach(({ from, to }, i) => {
      const [x, y, w, h] = from.map((v, n) => mix(v, to[n], stretch)) as Rect;
      const gap = mix(GAP, 0, stretch);
      const at = { x: x + gap, y: y + gap, width: w - 2 * gap, height: h - 2 * gap };
      const inked = easeInOut(part(t, AT.rooms + i * 0.12, 0.8));
      set(tile[i], { ...at, opacity: inked > 0 ? 1 : 0, "stroke-dashoffset": 1.02 * (1 - inked), "fill-opacity": easeOut(part(t, AT.rooms + 0.5 + i * 0.12, 0.7)), "stroke-opacity": 1 - part(t, AT.walls + 0.9, 0.7) });
      set(pale[i], { opacity: part(t, AT.rooms - 0.6, 0.3) - part(t, AT.stretch - 0.4, 0.4) });
    });
    set(size, { opacity: easeOut(part(t, AT.stretch - 0.9, 0.5)) * (1 - part(t, AT.stretch + 1, 0.35)) });

    // ---- walls swell out of the lines between the rooms, and open up for doors and windows ----
    lines.forEach(({ wide, when }, i) => {
      const k = part(t, AT.walls + when * 0.9, 0.75);
      set(wall[i], { opacity: k > 0 ? 1 : 0, "stroke-width": mix(0.05, wide, settle(k)) });
    });
    gaps.forEach((gap, i) => {
      const k = part(t, AT.openings + gap.when * 0.8, 0.9);
      fill(gapAt[i], k > 0 ? opening(gap, k) : "");
    });
    if (balcony) {
      const k = easeOut(part(t, AT.openings + 0.6, 1));
      const [x, y, w, h] = balcony;
      const boards = Array.from({ length: 5 }, (_, i) => y + (h * (i + 1)) / 6)
        .filter((v) => v < y + h * k)
        .map((v) => `M${n2(x)} ${n2(v)}h${n2(w)}`);
      set(deck, { d: k > 0 ? `M${n2(x)} ${n2(y)}h${n2(w)}v${n2(h * k)}h${n2(-w)}z${boards.join("")}` : "", opacity: k });
    }

    // ---- furniture ----
    const basin = easeInOut(part(t, AT.fix, 0.75));
    const washer = easeInOut(part(t, AT.fix + 0.35, 0.9));
    things.forEach(({ piece, middle: [x, y], when }, i) => {
      const k = part(t, AT.furniture + when * 1.1, 0.65);
      const size = mix(0.6, 1, settle(k));
      const [kind] = piece;
      const el = thing[i];
      if (isMoved(kind)) {
        const now = MOVED[kind].map((v, n) => mix(v, rectOf(piece)[n], kind === "wm" ? washer : basin)) as Rect;
        const [mx, my] = [now[0] + now[2] / 2, now[1] + now[3] / 2];
        fill(el, k > 0 ? drawPiece([kind, ...now, piece[5]]) : "");
        set(el, { opacity: easeOut(k), transform: `translate(${n2(mx * (1 - size))} ${n2(my * (1 - size))}) scale(${size.toFixed(3)})` });
      } else {
        fill(el, drawFacing(piece, walls));
        set(el, { opacity: easeOut(k), transform: `translate(${n2(x * (1 - size))} ${n2(y * (1 - size))}) scale(${size.toFixed(3)})` });
      }
    });

    // ---- the check: the space in front of every door, one after the other, and one that is not free ----
    zones.forEach(({ blocked }, i) => {
      const from = AT.audit + (i / zones.length) * 1.5;
      const shown = blocked ? easeOut(part(t, from, 0.3)) * (1 - part(t, AT.fix + 1.35, 0.4)) : Math.sin(Math.PI * part(t, from, 0.8));
      set(zone[i], { opacity: shown });
    });
    set(ghost, { opacity: (washer > 0 ? 1 : 0) * (1 - part(t, AT.fix + 1.45, 0.35)) });

    // ---- the last of the way down from the map ----
    if (t < AT.rooms) {
      const { span, x, y } = camera(t);
      const zoom = VIEW.span / span;
      set(all, { transform: `translate(${(VIEW.x * (1 - zoom) + x * VIEW.span).toFixed(3)} ${(VIEW.y * (1 - zoom) + y * VIEW.span).toFixed(3)}) scale(${zoom.toFixed(4)})` });
      return;
    }

    // ---- closer, and back ----
    const near = easeInOut(part(t, AT.audit + 1.5, 1.2)) * (1 - easeInOut(part(t, AT.fix + 1.6, 1.2)));
    const zoom = CLOSE.zoom ** near;
    // At the closest, CLOSE is in the middle. On the way there it moves in a straight line, at the pace of the zoom.
    const go = (1 - 1 / zoom) / (1 - 1 / CLOSE.zoom);
    const [cx, cy] = [mix(VIEW.x, CLOSE.x, go), mix(VIEW.y, CLOSE.y, go)];
    set(all, { transform: `translate(${(VIEW.x - cx * zoom).toFixed(3)} ${(VIEW.y - cy * zoom).toFixed(3)}) scale(${zoom.toFixed(4)})` });
  };
}
