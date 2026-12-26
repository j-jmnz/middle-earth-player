import type { ScreenMoment } from "../../harness/screens.ts";

// The table moments the screen review shoots (`pnpm browser shot --moment sundown-on-the-shire --landscape`; test/harness/screens.ts): one for each new widget of Sundown on the Shire's table (docs/scenarios/fell-summer/sundown-on-the-shire.md, Table), a layout (the same JSON
// `pnpm game scene` takes) and a note that says which printed line or widget it shows. `scripts/browser/scene.test.ts` builds each one in Node and fails when a layout no longer builds. The dials are src/play/readouts/fell-summer/sundown.ts, the chip is src/play/readouts/haradrim/serpent.ts.
// The Wolf deck and its discard pile are the second slot's piles (docs/design-system-table.md, Piles).
const PACKLEADER = "307063";
const MORNING = "307065";
const SUNSET = "307066";
const BLOODFEATHER = "307072";

export const screens: ScreenMoment[] = [
  {
    name: "sunset-chickens",
    note: "307066:A:1 on stage 1B: Sunset holds 2 of its 3 tokens, so the dial warns that the next brings Night, a loss. The Wolf deck and its discard pile stand at the right; Mertle is in the play area and Duchess lies on a hero (307071:A:1); Bloodfeather wears the Engaged chip (307072:A:1).",
    layout: { stage: "307099", seats: 1, staging: [{ code: SUNSET, resources: 2 }, BLOODFEATHER], claimed: [{ code: "307069" }, { code: "307071", by: "dh1" }], piles: { wolfDeck: ["307035", "307036"], wolfDiscard: ["307037"] } },
  },
  {
    name: "packleader",
    note: "307101:B:1 and 307063:A:3 on stage 3B with two players: the Midday dial, the Hunt dial against 10 progress, Packleader in the staging area with the chip for the first player, and the Wolf piles.",
    layout: { stage: "307101", seats: 2, staging: [{ code: MORNING, upgraded: true, resources: 1 }, PACKLEADER], claimed: [{ code: "307067" }], piles: { wolfDeck: ["307035", "307036"] } },
  },
  {
    name: "wolf-reveals",
    note: "307102:B:1 on stage 4B: the Reveals dial says every card revealed from the encounter deck comes from the Wolf deck; the Night dial.",
    layout: { stage: "307102", seats: 1, staging: [{ code: SUNSET, upgraded: true }], claimed: [{ code: "307068" }], piles: { wolfDeck: ["307035", "307036"], wolfDiscard: ["307037"] } },
  },
];
