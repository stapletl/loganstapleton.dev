// When everything in the story happens, in seconds. The flat drawing (flat.ts) and the 3D scene (scene.ts) both follow it: each
// frame is worked out from the time alone, so the story can start over, wait, or be looked at in any place.

// Up to the walls, a step has about 3 seconds. From the furniture on it has 4, of which what moves takes up to 3, so there is time to look.

/** When the search is over and the plan begins. */
const PLAN = 11.6;

export const AT = {
  /** A request is typed, and pressed. */
  search: 0.2,
  /** Its words become filters. */
  ask: 3.2,
  /** The filters take homes off the map. */
  map: 5.6,
  /** One is chosen, and the map comes down to it. */
  pick: 8.6,
  dive: 9.25,
  rooms: PLAN,
  walls: PLAN + 3,
  openings: PLAN + 4.1,
  furniture: PLAN + 6,
  /** Every door is checked, and one is blocked. */
  audit: PLAN + 7.9,
  fix: PLAN + 10.9,
  /** From here on in 3D. */
  solid: PLAN + 14,
  fill: PLAN + 18,
  light: PLAN + 22,
  done: PLAN + 26,
} as const;

/** How many homes there are, and how many each filter leaves: when it starts to, and the number. They are the demo's own (see scripts/ground.mts). */
const ALL = 1500;
export const FILTERS = [
  { label: "40 min to Ikebukuro", at: AT.map + 0.7, left: 680 },
  { label: "Up to ¥200,000", at: AT.map + 1.15, left: 617 },
  { label: "Cat allowed", at: AT.map + 1.6, left: 107 },
  { label: "3 bedrooms or more", at: AT.map + 2.05, left: 6 },
] as const;

function homes(t: number): string {
  const all = `Narrow down ${ALL.toLocaleString("en-US")} homes`;
  if (t < FILTERS[0].at) return all;
  let left = ALL;
  for (const filter of FILTERS) left = Math.round(mix(left, filter.left, easeOut(part(t, filter.at, 0.5))));
  return `${all} to ${left.toLocaleString("en-US")}`;
}

/** What each step says. */
export const STEPS: { from: number; words: string | ((t: number) => string) }[] = [
  { from: AT.search, words: "Say what you want in your own words" },
  { from: AT.ask, words: "AI turns it into filters" },
  { from: AT.map, words: homes },
  { from: AT.pick, words: "Pick an example home" },
  { from: AT.rooms, words: "This is how each example is created" },
  { from: AT.walls, words: "Add walls, doors, and windows" },
  { from: AT.furniture, words: "Arrange the furniture, check the doors" },
  { from: AT.fix - 0.9, words: "Move the washer out of the way" },
  { from: AT.solid, words: "Raise it into 3D" },
  { from: AT.fill, words: "Furnish every room" },
  { from: AT.light, words: "Add light, shade, and wood grain" },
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
  const push = easeInOut(part(t, AT.map + 0.6, 2.4));
  const dive = easeGently(part(t, AT.dive, AT.rooms - 0.1 - AT.dive));
  const near = mix(TOKYO.span, CLOSER.span, push);
  const aside = (1 - easeInOut(part(t, AT.dive, 1.25))) / -near;
  return { span: near * (VIEW.span / CLOSER.span) ** dive, x: mix(TOKYO.x, CLOSER.x, push) * aside, y: mix(TOKYO.y, CLOSER.y, push) * aside };
}
