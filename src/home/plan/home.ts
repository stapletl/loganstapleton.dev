// The home of the story: Half Moon Heights from the Tokyo rental search demo. Like all homes there, it is made up.
import { createPlan } from "./plan.ts";
import type { Listing, Template } from "./types.ts";

const LISTING: Listing = {
  id: "TR-1722",
  layout: "3LDK",
  bedrooms: 3,
  size_m2: 83.1,
  home_type: "concrete",
  parking: "none",
  features: ["balcony", "auto-lock", "elevator", "separate bath and toilet", "corner unit", "fibre internet", "south-facing"],
};

const TEMPLATE: Template = {
  rooms: [
    ["e", [4.6, 0, 1.5, 1.5]],
    ["o", [3.6, 0, 1, 1.5]],
    ["r", [0, 0.5, 2.8, 3]],
    ["s", [2.8, 0.5, 0.8, 1]],
    ["h", [2.8, 1.5, 4.9, 1.1]],
    ["w", [6.1, 0, 1.6, 1.5]],
    ["b", [7.7, 0, 1.8, 1.7]],
    ["c", [2.8, 2.6, 0.8, 1.8]],
    ["c", [0, 3.5, 2.8, 0.9]],
    ["l", [3.6, 2.6, 4.1, 4.9], [2.8, 4.4, 0.8, 3.1]],
    ["r", [0, 4.4, 2.8, 3.1]],
    ["r", [7.7, 1.7, 2.9, 3.4]],
    ["c", [7.7, 5.1, 2.9, 0.8]],
  ],
  open: "m 4.9 0 e n;o 4.6 1.5 e 1.5;d 3.75 1.5 e s .68;f 2.85 1.5 e .7;d 2.8 1.7 s w .75;s 6.4 1.5 e .8;d 7.7 .3 s w .62;d 5.2 2.6 e s .8;d 7.7 1.8 s e .7;f 7.8 5.1 e 2.7;f 3.6 2.7 s 1.6;f .1 3.5 e 2.6;d 2.8 4.8 s w .75;w .8 .5 e 1.4;w .6 7.5 e 1.7;w 3.5 7.5 e 3.4;w 10.6 2.5 s 1.8;x 0 5.2 s 1.4;x 8.7 1.7 e 0",
  fix: "wc 3.85 .08 .5 .75 n;basin 6.16 .06 1 .48;wm 6.16 .85 .56 .55;tub 7.8 .8 1.6 .82;bed .1 1.1 2 1.4;desk .1 2.6 1.3 .5;kit 7.02 2.8 .62 2.5;dining 5.4 4 .9 1.6;sofa 3 5.5 .82 1.8;table 4.2 5.8 .6 1.2;bed .1 5.7 2 1.4;bed 9.05 2.4 1.45 2",
  bal: [0, 7.5, 7.7, 1.3],
};

/** Where the solver put the furniture once the template had been stretched to 83 m². */
const SETTLED =
  "wc 397 10 48 72 n;tub 801 104 164 80 s;bed 10 129 204 152 w;kit 722 380 62 222 e;fridge 722 318 62 60 e;dining 557 471 90 150 e;sofa 308 628 84 202 w;table 431 681 62 115 w;bed 929 273 149 204 n;wm 632 49 57 62 w;basin 682 10 45 36 n;bed 10 629 204 152 w";

export const plan = createPlan(LISTING, TEMPLATE, { pieces: SETTLED, doors: "" });
