import type { ScreenMoment } from "../../harness/screens.ts";

// The table moments the screen review shoots (`pnpm browser shot --moment challenge-of-the-wainriders --landscape`; test/harness/screens.ts): one for each new widget of Challenge of the Wainriders' table (docs/scenarios/vengeance-of-mordor/challenge-of-the-wainriders.md, Table), a layout
// (the same JSON `pnpm game scene` takes) and a note that says which printed line or widget it shows. `scripts/browser/scene.test.ts` builds each one in Node and fails when a layout no longer builds. The dials and marks are src/play/readouts/mordor/wainriders.ts.
const CHAMPION = "22066";

export const screens: ScreenMoment[] = [
  {
    name: "circuit-ahead",
    note: "22064:A:1, 22065:A:1, 22075:B:1: two-handed, The Challengers at stage 4 (3 stages done) and The Wainriders at stage 2 (1 done) with 5 damage on their stage. The \"Lead\" dial says \"+2\" and its note says where each stands and that Aggressive Racer gains surge and Veteran Wainrider gets +2 Threat and cannot leave the staging area; the \"Damage\" dial counts 5 against the stage's 8 quest points (4 for each player); the \"Need\" dial says the racing test needs 1 result. The Champion is not engaged.",
    layout: { stage: "22075", side: "B", phase: "Quest", seats: 2, circuit: { challengers: 3, wainriders: 1, damage: 5 }, staging: [CHAMPION] },
  },
  {
    name: "circuit-level",
    note: "22066:A:3: true solo, both objectives at stage 3. Wainrider Champion is considered engaged with the player: the \"Lead\" dial says \"Level\", the seat mark says \"Champ In\", the card wears the engaged chip and its preview says whom it is engaged with.",
    layout: { stage: "22075", side: "B", phase: "Combat", seats: 1, circuit: { challengers: 2, wainriders: 2, damage: 3 }, staging: [CHAMPION] },
  },
  {
    name: "circuit-last",
    note: "22065:A:2: two-handed, The Challengers at stage 6 of the second lap and The Wainriders at stage 6 too (11 stages done). The \"Damage\" dial warns that going through their last stage loses the game; Ravine Ledge in the staging area makes the racing test need 2 results.",
    layout: { stage: "22075", side: "B", phase: "Quest", seats: 2, circuit: { challengers: 11, wainriders: 11, damage: 6 }, staging: [CHAMPION, "22072"] },
  },
  {
    name: "circuit-behind",
    note: "22064:A:1: two-handed, The Wainriders at stage 3 (2 done) ahead of The Challengers at stage 2 (1 done): the \"Lead\" dial says \"−1\"; no surge. Stage 2B's racing test is Attack STRAIGHT.",
    layout: { stage: "22075", side: "B", phase: "Quest", seats: 2, circuit: { challengers: 1, wainriders: 2, damage: 2 }, staging: [CHAMPION] },
  },
];
