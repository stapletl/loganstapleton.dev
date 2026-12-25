// When everything in the story happens, in seconds. The flat drawing (flat.ts) and the 3D scene (scene.ts) both follow it: each
// frame is worked out from the time alone, so the story can start over, wait, or be looked at in any place.

// Each step has about 4 seconds: what moves takes up to 3 of them, and then there is time to look.

export const AT = {
  /** Rectangles of the template, then the stretch to the size of the home. */
  rooms: 0.2,
  stretch: 2.7,
  walls: 4.3,
  openings: 5.9,
  furniture: 8.4,
  /** Every door is checked, and one is blocked. */
  audit: 10.3,
  fix: 13.3,
  /** From here on in 3D. */
  solid: 16.4,
  fill: 20.4,
  light: 24.4,
  done: 28.4,
} as const;

/** What each step says, in the words of the demo's own About page. */
export const STEPS: { from: number; words: string }[] = [
  { from: AT.rooms, words: "A template, stretched to 83\u00a0m²" },
  { from: AT.walls, words: "Walls stand where rooms meet" },
  { from: AT.furniture, words: "Furniture, then a door check" },
  { from: AT.fix - 0.9, words: "The washer blocked one, so it moved" },
  { from: AT.solid, words: "The same plan, 2.4\u00a0m high" },
  { from: AT.fill, words: "178,000 triangles, all from code" },
  { from: AT.light, words: "Then light, shade and wood grain" },
];

/** What the picture shows of the plan: its middle, and how many metres fit across it. The camera starts out seeing exactly the same. */
export const VIEW = { x: 5.44, y: 4.95, span: 14 } as const;

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** How far along something is that starts at `from` and takes `takes` seconds: 0 to 1. */
export const part = (t: number, from: number, takes: number) => clamp((t - from) / takes);
export const easeOut = (k: number) => 1 - (1 - k) ** 3;
export const easeInOut = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2);
/** Goes a little too far and comes back. */
export const settle = (k: number) => 1 + 2.1 * (k - 1) ** 3 + 1.1 * (k - 1) ** 2;
