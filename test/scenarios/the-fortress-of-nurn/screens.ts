import type { ScreenMoment } from "../../harness/screens.ts";

// The table moments the screen review shoots (`pnpm browser shot --moment the-fortress-of-nurn --landscape`; test/harness/screens.ts): one for each new widget of The Fortress of Nurn's table (docs/scenarios/vengeance-of-mordor/the-fortress-of-nurn.md, Table), a layout
// (the same JSON `pnpm game scene` takes) and a note that says which printed line or widget it shows. `scripts/browser/scene.test.ts` builds each one in Node and fails when a layout no longer builds. The dials, marks and pills are src/play/readouts/mordor/nurn.ts and nurn-cards.ts.
const POWER = ["21066", "21067", "21068"];
const FILL = (to: string, owner: number, count: number) => Array.from({ length: count }, () => ({ code: "filler", to, owner }));

export const screens: ScreenMoment[] = [
  {
    name: "castles-and-ulchor",
    note: "22159:B:3, 22148:A:2, 22158:A:2: two-handed on stage 1B, 2 Castle side quests in the victory display. The \"Castles\" goal dial counts 2 of 3, \"Ulchor\" says his Threat X (3) and \"Dungeons\" the 3 of 4 progress placed this round. The Storm the Castle cards show their A side and no quest points.",
    layout: { stage: "22159", side: "B", phase: "Quest", seats: 2, victory: ["22161", "22162"], staging: ["22148", "22158", "22163", "22164"], progressPlaced: 3, piles: { powerOfMordorDeck: POWER } },
  },
  {
    name: "under-the-castle-quests",
    note: "22149:A:1, 22159:A:1, 22161:A:1: two-handed, the cards under the quests. Each Castle side quest wears a pill with its facedown cards and \"+1\" for the faceup Power of Mordor card; the Castles dial note counts the cards under the quest deck; each seat mark counts its own cards, never which.",
    layout: {
      stage: "22159", side: "A", phase: "Quest", seats: 2, staging: ["22148", "22161", "22162", "22163", "22164"], piles: { powerOfMordorDeck: POWER },
      under: [...FILL("22159", 0, 8), ...FILL("22159", 1, 8), ...FILL("22161", 0, 8), ...FILL("22161", 1, 8), ...FILL("22162", 0, 8), ...FILL("22162", 1, 7), ...FILL("22163", 0, 8), ...FILL("22163", 1, 8), ...FILL("22164", 0, 8), ...FILL("22164", 1, 8), { code: "21066", to: "22161", up: true }, { code: "21067", to: "22162", up: true }],
    },
  },
  {
    name: "final-confrontation",
    note: "22160:B:2: solo on stage 2B, 6 damage on Thane Ulchor against 6 progress on the stage. The \"Damage\" dial is at its cap and warns near; \"Ulchor\" says his Threat X.",
    layout: { stage: "22160", side: "B", phase: "Quest", seats: 1, progress: 6, victory: ["22161", "22162", "22163"], staging: [{ code: "22148", damage: 6 }] },
  },
];
