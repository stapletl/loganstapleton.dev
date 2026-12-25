// Takes the map of the story (src/home/ground.json) out of the rental search demo: Tokyo, its homes with the filter that rules
// each of them out, and the streets around the one that the story ends in. It uses the demo's own search engine.
//   node scripts/ground.mts ../tokyo-rental-search
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

type Line = number[];
type Place = { lat: number; lng: number };
type Home = Place & { id: string };

const demo = resolve(process.argv[2] ?? "../tokyo-rental-search");
const read = (file: string) => JSON.parse(readFileSync(`${demo}/${file}.json`, "utf8"));
const load = (file: string) => import(pathToFileURL(`${demo}/src/${file}.ts`).href);
const { createEngine } = await load("domain/engine/index");
const { clip, SQUARE, STREET, toWorld, unpack, WORLD } = await load("features/map/geometry");

const HOME = "TR-1722";
/** "Three bedrooms for us and our cat, under ¥200,000, within 40 minutes of Ikebukuro", as the demo's AI turns it into filters. */
const FILTERS = [{ commute_to: "Ikebukuro", max_commute_minutes: 40 }, { max_monthly: 200000 }, { pet: "cat" }, { min_bedrooms: 3 }];

const region = read("data/region");
const homes: Home[] = read("data/listings");
const base = read("public/map/base");
const home = homes.find(({ id }) => id === HOME) as Home;
const [homeX, homeY] = toWorld(home);
/** How many metres one of the demo's map units is at the home. */
const METRES = (40_075_016.7 / WORLD) * Math.cos((home.lat * Math.PI) / 180);

/** From the demo's units to metres east and south of the home. */
const metres = (line: Line) => line.map((v, i) => (v - (i % 2 ? homeY : homeX)) * METRES);
const at = (place: Place) => metres(toWorld(place));

/** Drops the points that a line can do without (Douglas–Peucker). */
function simpler(line: Line, tolerance: number): Line {
  if (line.length <= 4) return line;
  const [ax, ay] = line;
  const [bx, by] = line.slice(-2);
  const length = Math.hypot(bx - ax, by - ay);
  let far = 0;
  let worst = 0;
  for (let i = 2; i < line.length - 2; i += 2) {
    const d = length ? Math.abs((by - ay) * (line[i] - ax) - (bx - ax) * (line[i + 1] - ay)) / length : Math.hypot(line[i] - ax, line[i + 1] - ay);
    if (d > worst) [worst, far] = [d, i];
  }
  if (worst <= tolerance) return [ax, ay, bx, by];
  return [...simpler(line.slice(0, far + 2), tolerance).slice(0, -2), ...simpler(line.slice(far), tolerance)];
}

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
/** Steps from point to point in whole `unit`s, 5 bits a letter, with a space between lines. `unpack` in map.ts reads it. */
function pack(lines: Line[], unit: number, all = false): string {
  let [atX, atY] = [0, 0];
  const step = (value: number) => {
    let rest = value < 0 ? -2 * value - 1 : 2 * value;
    let out = "";
    do {
      out += LETTERS[(rest & 31) | (rest > 31 ? 32 : 0)];
      rest >>= 5;
    } while (rest);
    return out;
  };
  return lines
    .map((line) => {
      let out = "";
      for (let i = 0; i < line.length; i += 2) {
        const [x, y] = [Math.round(line[i] / unit), Math.round(line[i + 1] / unit)];
        if (!all && i && x === atX && y === atY) continue;
        out += step(x - atX) + step(y - atY);
        [atX, atY] = [x, y];
      }
      return out;
    })
    .join(" ");
}

/** A box in metres from the home. */
type Box = [left: number, top: number, right: number, bottom: number];
const around = (reach: number): Box => [-reach, -reach, reach, reach];
const cut = (lines: Line[], box: Box) => lines.flatMap((line) => clip(line, ...box) as Line[]).filter((line) => line.length > 2);
const layer = (lines: Line[], unit: number, tolerance: number) => ({ unit, d: pack(lines.map((line) => simpler(line, tolerance)), unit) });

// ---- all of Tokyo ----
const REGION: Box = [-32000, -42000, 66000, 58000];
const inside = (line: Line) => line.some((x, i) => i % 2 === 0 && x > REGION[0] && x < REGION[2] && line[i + 1] > REGION[1] && line[i + 1] < REGION[3]);
interface Square {
  x: number;
  y: number;
  sea?: string;
  rivers?: { m: string; w: number }[];
  a?: string;
  b?: string;
  m?: string;
}
const squares: Square[] = base.squares;
const linesOf = ({ x, y }: Square, packed = "") => (packed ? (unpack(packed, x * SQUARE, y * SQUARE) as Line[]).map(metres) : []);
const sea = squares.flatMap((q) => linesOf(q, q.sea)).filter(inside);
const rail = (base.rail as { m: string }[]).flatMap(({ m }) => (unpack(m, ...base.origin) as Line[]).map(metres));
const rivers = squares.flatMap((q) => (q.rivers ?? []).flatMap(({ m, w }) => linesOf(q, m).map((line) => ({ line, w }))));
/** Rivers of about the same width, each group with one of its own in metres. */
const WIDTHS = [60, 100, 160, 260];
const wide = WIDTHS.map((w, i) => ({ w, ...layer(rivers.filter((r) => r.w > (WIDTHS[i - 1] ?? 20) && r.w <= w + (i === 3 ? 100 : 0) && inside(r.line)).map((r) => r.line), 40, 60) }));

// ---- the homes, by the filter that rules them out, and those that are left ----
const engine = createEngine({ ...region, listings: homes });
let left = homes;
const groups = FILTERS.map((_, i) => {
  const hits = new Set((engine.match(Object.assign({}, ...FILTERS.slice(0, i + 1)), true).hits as Home[]).map(({ id }) => id));
  const gone = left.filter(({ id }) => !hits.has(id));
  left = left.filter(({ id }) => hits.has(id));
  return gone;
});
if (!left.some(({ id }) => id === HOME)) throw new Error(`${HOME} is not among the ${left.length} homes left`);
const dots = (group: Home[]) => pack([group.flatMap(at)], 60, true);
const fromNorth = (a: Home, b: Home) => b.lat - a.lat;
const station = region.stations.find((s: { name: string }) => s.name === FILTERS[0].commute_to);

// ---- near the home ----
const NEAR = around(7000);
const STREETS = around(1400);
const reach = STREETS[2] / METRES / STREET;
const files = new Set<string>();
for (const x of [homeX / STREET - reach, homeX / STREET, homeX / STREET + reach]) for (const y of [homeY / STREET - reach, homeY / STREET, homeY / STREET + reach]) files.add(`s-${Math.floor(x) >> 2}-${Math.floor(y) >> 2}`);
const streets = [...files]
  .filter((file) => base.streets.includes(file.slice(2)))
  .flatMap((file) => read(`public/map/${file}`) as ({ x: number; y: number } & Record<string, string>)[])
  .flatMap((q) => [..."dcbam"].flatMap((kind) => (typeof q[kind] === "string" ? (unpack(q[kind], q.x * STREET, q.y * STREET) as Line[]).map(metres) : [])));

const ground = {
  /** Goes wherever the file goes, as the licenses ask. */
  notice:
    "Not under this project's MIT License. Rail lines and station: station_database by Seo-4d696b75, CC BY-SA 4.0, simplified. Roads and rivers: Geospatial Information Authority of Japan, processed. Sea: National Land Numerical Information (administrative areas), MLIT Japan, processed. See docs/data-license.md.",
  sea: layer(sea, 40, 60),
  rivers: wide,
  rail: layer(rail.filter(inside), 40, 70),
  homes: { unit: 60, gone: groups.map((group) => dots(group.sort(fromNorth))), left: dots([home, ...left.filter((h) => h !== home)]) },
  station: at(station).map(Math.round),
  near: {
    rail: layer(cut(rail, NEAR), 2, 3),
    roads: layer(cut(squares.flatMap((q) => [q.a, q.b, q.m].flatMap((packed) => linesOf(q, packed))), NEAR), 4, 6),
    rivers: layer(cut(rivers.map(({ line }) => line), NEAR), 4, 8),
    streets: layer(cut(streets, STREETS), 1, 1.2),
  },
};
const out = new URL("../src/home/ground.json", import.meta.url);
writeFileSync(out, `${JSON.stringify(ground)}\n`);
let count = homes.length;
console.log("homes:", [count, ...groups.map((g) => (count -= g.length))].join(" → "));
console.log("letters:", JSON.stringify(ground, (key, value) => (key === "d" ? value.length : value)).slice(0, 700));
