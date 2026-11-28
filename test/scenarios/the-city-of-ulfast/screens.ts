import type { ScreenMoment } from "../../harness/screens.ts";

// The table moments the screen review shoots (`pnpm browser shot --moment the-city-of-ulfast --landscape`; test/harness/screens.ts): one for each new widget of The City of Ulfast's table (docs/scenarios/vengeance-of-mordor/the-city-of-ulfast.md, Table), a layout
// (the same JSON `pnpm game scene` takes) and a note that says which printed line or widget it shows. `scripts/browser/scene.test.ts` builds each one in Node and fails when a layout no longer builds. The dials and marks are src/play/readouts/mordor/ulfast.ts.
const GUARD = "22037";
const STREETS = "22044";

export const screens: ScreenMoment[] = [
  {
    name: "guard-cost",
    note: "22037:A:3, 22051:B:1: stage 2B holding 2 resources, true solo, threat 36. City Guard's engagement cost is 45 less 10 = 35, so it is considered engaged with the player: the \"Cost\" dial says 35, the seat mark says \"Guard In\", the card wears the \"Engaged\" chip. Its note says the 2 resources and X, 3. None warns.",
    layout: { stage: "22051", side: "B", phase: "Quest", seats: 1, timeCounters: 2, threat: [36, 0], staging: [GUARD, STREETS] },
  },
  {
    name: "guard-marks",
    note: "22037:A:3: stage 2B holding 2 resources, two-handed, threats 36 and 28. Player 1 is engaged with City Guard (mark \"P1 · In\"); Player 2 is 7 threat below its engagement cost 35 (mark \"P2 · Out\"; the 7 is in the note). On stage B the Guard dmg dial stands first, so a top bar that scrolls (667 by 375) cuts the Cost dial, never the damage; the card wears the \"Engaged P1\" chip above its cost pill.",
    layout: { stage: "22051", side: "B", phase: "Quest", seats: 2, timeCounters: 2, threat: [36, 28], staging: [GUARD, STREETS] },
  },
  {
    name: "guard-damage",
    note: "22052:B:1: stage 3B holding 3 resources, City Guard with 8 damage. The \"Guard dmg\" dial (first on a stage B) counts 8 against the cap of 15 the stage sets; it is a goal dial and never warms. The engagement cost is 45 less 15 = 30.",
    layout: { stage: "22052", side: "B", phase: "Quest", seats: 1, timeCounters: 3, threat: [29, 0], staging: [{ code: GUARD, damage: 8 }, STREETS] },
  },
];
