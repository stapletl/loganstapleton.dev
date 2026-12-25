// When everything in the story happens, in seconds. The flat drawing (flat.ts) and the 3D scene (scene.ts) both follow it: each
// frame is worked out from the time alone, so the story can start over, wait, or be looked at in any place.

// Each step has about 4 seconds: what moves takes up to 3 of them, and then there is time to look.

/** When the search is over and the plan begins. */
const PLAN = 17;

export const AT = {
  /** A request is typed, and pressed. */
  search: 0.2,
  /** The AI makes filters of it. */
  ask: 4.2,
  /** The filters take homes off the map. */
  map: 8.4,
  /** One is chosen, and the map comes down to it. */
  pick: 13,
  dive: 14.2,
  /** Rectangles of the template, then the stretch to the size of the home. */
  rooms: PLAN,
  stretch: PLAN + 2.5,
  walls: PLAN + 4.1,
  openings: PLAN + 5.7,
  furniture: PLAN + 8.2,
  /** Every door is checked, and one is blocked. */
  audit: PLAN + 10.1,
  fix: PLAN + 13.1,
  /** From here on in 3D. */
  solid: PLAN + 16.2,
  fill: PLAN + 20.2,
  light: PLAN + 24.2,
  done: PLAN + 28.2,
} as const;

/** How many homes there are, and how many each filter leaves: when it starts to, and the number. They are the demo's own (see scripts/ground.mts). */
const ALL = 1500;
export const FILTERS = [
  { label: "40 min to Ikebukuro", at: AT.map + 1.25, left: 680 },
  { label: "Up to ¥200,000", at: AT.map + 1.8, left: 617 },
  { label: "Cat allowed", at: AT.map + 2.35, left: 107 },
  { label: "3 bedrooms or more", at: AT.map + 2.9, left: 6 },
] as const;

function homes(t: number): string {
  let left = ALL;
  for (const filter of FILTERS) left = Math.round(mix(left, filter.left, easeOut(part(t, filter.at, 0.5))));
  return `${left.toLocaleString("en-US")} ${t < FILTERS[0].at ? "example homes" : "homes match"}`;
}

/** What each step says. How the home is made is in the words of the demo's own About page. */
export const STEPS: { from: number; words: string | ((t: number) => string) }[] = [
  { from: AT.search, words: "Say what you want in your own words" },
  { from: AT.ask, words: "AI turns it into filters" },
  { from: AT.map, words: homes },
  { from: AT.pick, words: "Pick one, and see how it was made" },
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
/** Without a rush in the middle. */
export const easeGently = (k: number) => (1 - Math.cos(Math.PI * k)) / 2;
/** Goes a little too far and comes back. */
export const settle = (k: number) => 1 + 2.1 * (k - 1) ** 3 + 1.1 * (k - 1) ** 2;

/** What the map shows first, and what is left of it once the filters are done: the middle, in metres east and south of the home, and the metres across. */
const TOKYO = { x: 16500, y: 5500, span: 76000 };
const CLOSER = { x: 8500, y: 4200, span: 41000 };

/** What the map shows at any moment: how many metres fit across it, and where the home is, from the middle and in shares of the picture. It ends just as VIEW is. */
export function camera(t: number) {
  const push = easeInOut(part(t, AT.map + 1.1, 3));
  const dive = easeGently(part(t, AT.dive, AT.rooms - 0.1 - AT.dive));
  const near = mix(TOKYO.span, CLOSER.span, push);
  const aside = (1 - easeInOut(part(t, AT.dive, 1.5))) / -near;
  return { span: near * (VIEW.span / CLOSER.span) ** dive, x: mix(TOKYO.x, CLOSER.x, push) * aside, y: mix(TOKYO.y, CLOSER.y, push) * aside };
}
