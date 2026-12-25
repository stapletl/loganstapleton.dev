// Builds the home as triangles, says when each piece of it appears, and finds the lines to draw it with. Plain arrays, no WebGL.
import { buildHome } from "./model/house.js";
import { plan } from "./plan/home.ts";
import { modelOf } from "./plan/model.ts";
import { AT, clamp } from "./story.ts";

/** Metres from the middle of the home to the middle of its living room, where the furniture and the light start. */
export const LIVING = { x: 0.3, z: 1.6 } as const;
const FAR = 7;
/** How long the furniture takes to arrive, from the first piece to the last. */
const ARRIVAL = 2.2;
/** When something this far from the living room appears. */
export const arrival = { from: AT.fill, far: FAR, takes: ARRIVAL };
/** Leaves (`S.leaf` in mesh.js) are too small to outline. */
const LEAF = 15;
/** Two triangles that meet at more than about 38° have an edge between them. */
const FLAT = Math.cos(0.66);

export interface Built {
  floor: ReturnType<typeof buildHome>["floors"][number];
  /** For every vertex: the middle of its piece (x, z), the height it stands at, and when it appears. */
  pop: Float32Array;
  glassPop: Float32Array;
  /** Pairs of vertices: the edges of everything, and the sides of all triangles of the furniture. */
  edges: Uint32Array;
  sides: Uint32Array;
}

export function build(): Built {
  const starts: Record<string, number> = {};
  const floor = buildHome(modelOf(plan), (part: string, at: number) => {
    starts[part] = at;
  }).floors[0];
  const { count, pos, mat, idx } = floor.solid;

  // ---- pieces ----
  const pop = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) pop[i * 4 + 3] = -99; // The house itself is always there: its walls rise by their height.
  const stands: number[] = [...floor.stands.filter((n: number) => n >= starts.furniture), count];
  for (let s = 0; s + 1 < stands.length; s++) {
    const [from, to] = [stands[s], stands[s + 1]];
    if (from === to) continue;
    const lo = [1e9, 1e9, 1e9];
    const hi = [-1e9, -1e9, -1e9];
    for (let i = from; i < to; i++)
      for (let a = 0; a < 3; a++) {
        lo[a] = Math.min(lo[a], pos[i * 3 + a]);
        hi[a] = Math.max(hi[a], pos[i * 3 + a]);
      }
    const [x, z] = [(lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2];
    // The balcony goes up with the walls.
    const railing = from >= starts.balcony && from < starts["outdoor things"];
    const when = railing ? AT.solid + 0.8 : AT.fill + clamp(Math.hypot(x - LIVING.x, z - LIVING.z) / FAR) * ARRIVAL;
    for (let i = from; i < to; i++) pop.set([x, z, lo[1], when], i * 4);
  }

  // ---- lines ----
  // The same corner is there once for every surface that meets in it, so corners are told apart by where they are.
  const corner = new Uint32Array(count);
  const known = new Map<number, number>();
  for (let i = 0; i < count; i++) {
    const [x, y, z] = [0, 1, 2].map((a) => Math.round((pos[i * 3 + a] + 16) * 2000));
    const key = (x * 65536 + y) * 65536 + z;
    const first = known.get(key);
    if (first === undefined) known.set(key, i);
    corner[i] = first ?? i;
  }
  const seen = new Map<number, { a: number; b: number; n: number[]; sharp: boolean }>();
  const sides: number[] = [];
  for (let i = 0; i < idx.length; i += 3) {
    const v = [idx[i], idx[i + 1], idx[i + 2]];
    if (mat[v[0] * 4] === LEAF) continue;
    const [p, q, r] = v.map((n) => [pos[n * 3], pos[n * 3 + 1], pos[n * 3 + 2]]);
    const [e, f] = [q, r].map((o) => o.map((c, a) => c - p[a]));
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    const size = Math.hypot(...n);
    if (size < 1e-9) continue;
    for (let a = 0; a < 3; a++) n[a] /= size;
    for (let a = 0; a < 3; a++) {
      const [from, to] = [v[a], v[(a + 1) % 3]];
      const [c, d] = [corner[from], corner[to]];
      if (c === d) continue;
      const key = Math.min(c, d) * count + Math.max(c, d);
      const other = seen.get(key);
      if (!other) {
        seen.set(key, { a: from, b: to, n, sharp: true });
        if (v[0] >= starts.furniture && (v[0] < starts.balcony || v[0] >= starts["outdoor things"])) sides.push(from, to);
      } else if (n[0] * other.n[0] + n[1] * other.n[1] + n[2] * other.n[2] > FLAT) other.sharp = false;
    }
  }
  const edges: number[] = [];
  // A room of two rectangles has two pieces of floor. The line between them is not something you would draw.
  const seam = (a: number, b: number) => {
    if (a >= starts.furniture || Math.abs(pos[a * 3 + 1]) > 0.03 || Math.abs(pos[b * 3 + 1]) > 0.03) return false;
    const [x, z] = [(pos[a * 3] + pos[b * 3]) / 2, (pos[a * 3 + 2] + pos[b * 3 + 2]) / 2];
    return !floor.walls.some((w: (typeof floor.walls)[number]) => {
      const [dx, dz] = [x - w.x, z - w.z];
      return Math.abs(dx * w.nx + dz * w.nz) < 0.2 && Math.abs(dx * w.nz - dz * w.nx) < w.len / 2 + 0.2;
    });
  };
  for (const { a, b, sharp } of seen.values()) if (sharp && !seam(a, b)) edges.push(a, b);

  // Windows are there with their walls. The rest of the glass is the water in the bath, which comes with the tub.
  const { count: panes, pos: glass, wal } = floor.glass;
  const glassPop = new Float32Array(panes * 4).fill(-99);
  for (let i = 0; i < panes; i++) {
    if (wal[i * 2]) continue;
    const [x, z] = [glass[i * 3], glass[i * 3 + 2]];
    glassPop.set([x, z, 0, AT.fill + clamp(Math.hypot(x - LIVING.x, z - LIVING.z) / FAR) * ARRIVAL + 0.15], i * 4);
  }
  return { floor, pop, glassPop, edges: new Uint32Array(edges), sides: new Uint32Array(sides) };
}
