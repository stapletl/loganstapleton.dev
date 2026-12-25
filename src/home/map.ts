// The map of the story: Tokyo with a dot for each home, and the way down to the streets around one of them.
import type { Rect } from "./plan/types.ts";
import { disc, faded, font, label, type Pen } from "./pen.ts";
import { AT, camera, clamp, easeInOut, easeOut, FILTERS, mix, part, settle, VIEW } from "./story.ts";

export type Ground = typeof import("./ground.json");
interface Layer {
  unit: number;
  d: string;
}
interface Dot {
  x: number;
  y: number;
  /** How far it is from the station that the trip goes to, 0 to 1. */
  far: number;
}

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const VALUE = new Map([...LETTERS].map((letter, i) => [letter, i]));
/** Reads what scripts/ground.mts packed: steps from point to point, 5 bits a letter, with a space between lines. */
function unpack({ unit, d }: Layer, line: () => void, point: (x: number, y: number, first: boolean) => void) {
  let i = 0;
  const step = () => {
    let value = 0;
    for (let shift = 0; ; shift += 5) {
      const digit = VALUE.get(d[i++]) as number;
      value |= (digit & 31) << shift;
      if (digit < 32) return value & 1 ? -(value + 1) / 2 : value / 2;
    }
  };
  let [x, y, first] = [0, 0, true];
  while (i < d.length) {
    if (d[i] === " ") {
      line();
      first = true;
      i++;
      continue;
    }
    x += step();
    y += step();
    point(x * unit, y * unit, first);
    first = false;
  }
  line();
}
function lines(layer: Layer, closed = false) {
  const path = new Path2D();
  unpack(
    layer,
    () => closed && path.closePath(),
    (x, y, first) => (first ? path.moveTo(x, y) : path.lineTo(x, y)),
  );
  return path;
}
/** How big a dot is while this many filters are done. */
const SIZES = [3.6, 4.4, 4.8, 7.5, 12.5];
/** How long a dot that is ruled out takes to go. */
const GO = 0.45;

export function map(ground: Ground, footprint: Rect[]) {
  const sea = lines(ground.sea, true);
  const rail = lines(ground.rail);
  const rivers = ground.rivers.map((layer) => ({ wide: layer.w, path: lines(layer) }));
  const near = { rail: lines(ground.near.rail), roads: lines(ground.near.roads), rivers: lines(ground.near.rivers), streets: lines(ground.near.streets) };
  const [stationX, stationY] = ground.station;
  const dots = (d: string) => {
    const out: Dot[] = [];
    unpack({ unit: ground.homes.unit, d }, () => {}, (x, y) => out.push({ x, y, far: clamp(Math.hypot(x - stationX, y - stationY) / 60000) }));
    return out;
  };
  const gone = ground.homes.gone.map(dots);
  /** The first one is the home of the story, exactly in its place. Two in one building stand side by side, so that all can be counted. */
  const left = dots(ground.homes.left).map((dot, i, all) => {
    const twin = all.slice(0, i).some(({ x, y }) => x === dot.x && y === dot.y);
    return i ? { ...dot, x: dot.x + (twin ? 1150 : 0) } : { ...dot, x: 0, y: 0 };
  });

  return (pen: Pen, t: number) => {
    if (t < AT.map || t > AT.rooms + 0.2) return;
    const { colour } = pen;
    const view = camera(t);
    const scale = 1000 / view.span;
    const [homeX, homeY] = [500 + view.x * 1000, 500 + view.y * 1000];
    const shown = easeOut(part(t, AT.map + 0.15, 0.7));

    // ---- the ground ----
    const stroke = (path: Path2D, style: string, metres: number, least: number) => {
      pen.strokeStyle = style;
      pen.lineWidth = Math.max(metres, least / scale);
      pen.stroke(path);
    };
    /** From nothing at `from` metres across to all of it at `to`. */
    const between = (from: number, to: number) => clamp(Math.log(view.span / from) / Math.log(to / from));
    const closer = between(15000, 8000);
    pen.save();
    pen.translate(homeX, homeY);
    pen.scale(scale, scale);
    faded(pen, shown * between(6000, 11000), () => {
      pen.fillStyle = colour.water;
      pen.fill(sea);
      stroke(sea, colour.water, 0, 1.5);
      for (const { wide, path } of rivers) stroke(path, colour.water, wide * 1.6, 1.5);
      stroke(rail, colour.rail, 0, 2.6);
    });
    faded(pen, closer * between(60, 130) * (view.span > 60 ? 1 : 0), () => {
      stroke(near.rivers, colour.water, 14, 3);
      stroke(near.roads, colour.street, 11, 3.5);
    });
    faded(pen, between(4200, 2300) * (1 - part(t, AT.rooms - 0.5, 0.4)), () => stroke(near.streets, colour.street, 4.6, 2.4));
    faded(pen, closer * (view.span > 60 ? between(60, 130) : 0), () => stroke(near.rail, colour.rail, 7, 3.2));
    pen.restore();

    // It ends above the words.
    const fade = pen.createLinearGradient(0, pen.foot - 90, 0, pen.foot);
    fade.addColorStop(0, "#0000");
    fade.addColorStop(1, "#000");
    const clear = () => {
      pen.globalCompositeOperation = "destination-out";
      pen.fillStyle = fade;
      pen.fillRect(0, pen.foot - 90, 1000, 1000);
      pen.globalCompositeOperation = "source-over";
    };

    // ---- the homes ----
    const chosen = part(t, AT.pick + 0.7, 0.3);
    const away = 1 - part(t, AT.dive, 0.35);
    let size = SIZES[0];
    FILTERS.forEach(({ at }, i) => {
      size = mix(size, SIZES[i + 1], easeInOut(part(t, at, 0.6)));
    });
    const appear = (dot: Dot) => settle(part(t, AT.map + 0.2 + dot.far * 0.7, 0.35)) * (t > AT.map + 0.2 + dot.far * 0.7 ? 1 : 0);
    const put = (dots: Dot[], more: number, radius: (dot: Dot) => number) => {
      pen.beginPath();
      for (const dot of dots) {
        const r = radius(dot);
        if (r > 0) disc(pen, homeX + dot.x * scale, homeY + dot.y * scale, r + more);
      }
      pen.fill();
    };
    if (away > 0) {
      const ring = part(t, FILTERS[0].at, 1);
      if (ring > 0 && ring < 1)
        faded(pen, 1 - ring, () => {
          pen.beginPath();
          disc(pen, homeX + stationX * scale, homeY + stationY * scale, easeOut(ring) * 420);
          pen.strokeStyle = colour.ink;
          pen.lineWidth = 3;
          pen.stroke();
        });
      // Those that a filter has just ruled out swell a little, and go. It starts at the station.
      const going = gone.map((dots, i) => (dot: Dot) => {
        const k = part(t, FILTERS[i].at + dot.far * 0.5, GO);
        return size * appear(dot) * (1 + 0.4 * Math.sin(Math.PI * Math.min(1, k * 1.4))) * (1 - k ** 2);
      });
      const waiting = gone.map((dots, i) => dots.filter((dot) => t < FILTERS[i].at + dot.far * 0.5));
      const leaving = gone.map((dots, i) => dots.filter((dot) => t >= FILTERS[i].at + dot.far * 0.5 && t < FILTERS[i].at + dot.far * 0.5 + GO));
      faded(pen, away * 0.45, () => {
        pen.fillStyle = colour.ink;
        leaving.forEach((dots, i) => put(dots, 0, going[i]));
      });
      faded(pen, away, () => {
        const others = left.slice(1);
        // A thin edge keeps them apart from the lines under them.
        for (const [style, more] of [[colour.paper, 2.4], [colour.ink, 0]] as const) {
          pen.fillStyle = style;
          waiting.forEach((dots, i) => put(dots, more, going[i]));
          faded(pen, more ? 1 : mix(1, 0.4, chosen), () => put(others, more, (dot) => size * appear(dot)));
        }
      });
      clear();
      // ---- the station ----
      const named = easeOut(part(t, AT.map + 0.7, 0.4)) * away;
      faded(pen, named, () => {
        const [x, y] = [homeX + stationX * scale, homeY + stationY * scale];
        pen.beginPath();
        pen.roundRect(x - 9, y - 9, 18, 18, 4);
        pen.fillStyle = colour.paper;
        pen.strokeStyle = colour.text;
        pen.lineWidth = 5;
        pen.fill();
        pen.stroke();
        font(pen, 34, 700);
        pen.textAlign = "left";
        pen.fillStyle = colour.text;
        label(pen, "Ikebukuro", x + 20, y + 12);
      });
    }

    if (away <= 0) clear();

    // ---- the one: a dot, then its real shape ----
    const wide = Math.max(...footprint.map(([x, , w]) => x + w)) - Math.min(...footprint.map(([x]) => x));
    const dot = size * mix(1, 1.35, easeInOut(chosen)) * appear(left[0]);
    const real = part((wide * scale) / dot, 1.6, 5);
    pen.fillStyle = colour.paper;
    if (real < 1) put([left[0]], 2.4, () => dot * (1 - real));
    pen.fillStyle = colour.ink;
    if (real < 1) put([left[0]], 0, () => dot * (1 - real));
    faded(pen, 1 - easeInOut(part(t, AT.rooms - 0.55, 0.6)), () => {
      if (wide * scale < 2) return;
      pen.beginPath();
      // A hair more on each side, or the joints between the rooms show.
      const more = 0.5 / scale;
      for (const [x, y, w, h] of footprint) pen.rect(homeX + (x - VIEW.x - more) * scale, homeY + (y - VIEW.y - more) * scale, (w + 2 * more) * scale, (h + 2 * more) * scale);
      pen.fill();
    });

    // ---- a hand that picks it ----
    const press = part(t, AT.dive - 0.3, 0.45);
    if (press > 0 && press < 1)
      faded(pen, 1 - press, () => {
        pen.beginPath();
        disc(pen, homeX, homeY, 16 + 60 * easeOut(press));
        pen.strokeStyle = colour.ink;
        pen.lineWidth = 4;
        pen.stroke();
      });
    faded(pen, easeOut(chosen) * away, () => {
      font(pen, 36, 700);
      pen.textAlign = "center";
      pen.fillStyle = colour.ink;
      label(pen, "Half Moon Heights", homeX, homeY - 36);
    });
    const come = easeInOut(part(t, AT.pick, 0.85));
    faded(pen, Math.min(1, come * 5) * away, () => {
      pen.save();
      pen.translate(mix(900, homeX + 3, come), mix(800, homeY + 3, come));
      const push = 1 - 0.16 * Math.sin(Math.PI * part(t, AT.dive - 0.4, 0.3));
      pen.scale(push, push);
      pen.beginPath();
      for (const [x, y] of [[0, 0], [0, 47], [11, 37], [19, 55], [28, 51], [20, 33], [35, 33]]) pen.lineTo(x, y);
      pen.closePath();
      pen.lineJoin = "round";
      pen.strokeStyle = colour.paper;
      pen.lineWidth = 9;
      pen.stroke();
      pen.fillStyle = colour.text;
      pen.fill();
      pen.restore();
    });
  };
}
