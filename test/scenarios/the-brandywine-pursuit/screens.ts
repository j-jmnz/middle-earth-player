import type { ScreenMoment } from "../../harness/screens.ts";

// The table moments the screen review shoots (`pnpm browser shot --moment the-brandywine-pursuit --landscape`; test/harness/screens.ts): one for each new widget of The Brandywine Pursuit's table (docs/scenarios/fell-summer/the-brandywine-pursuit.md, Table), a layout (the same
// JSON `pnpm game scene` takes) and a note that says which printed line or widget it shows. `scripts/browser/scene.test.ts` builds each one in Node and fails when a layout no longer builds. The dials and marks are src/play/readouts/fell-summer/brandywine.ts.
const RAFT = "310085";
const DROWNING = "310086~back";

export const screens: ScreenMoment[] = [
  {
    name: "rafts-near-zero",
    note: "310085:A:1 and A:3 with two players: each seat's Raft mark on its threat dial (cards carried against tokens) warns, Player 2's with the end of round ahead (Torch Wielder 310099:A:1); the River dial counts 2 of 6 (310109:B:3); the River deck and its discard pile.",
    layout: { stage: "310109", seats: 2, victory: ["310089", "310090"], engaged: [{ code: "310099", seat: 1 }], play: [{ code: RAFT, resources: 4 }, { code: RAFT, resources: 2, seat: 1 }, { code: "310086" }], piles: { riverDeck: ["310091", "310092"], riverDiscard: ["310093"] } },
  },
  {
    name: "drogo-drowns",
    note: "310086:A:2 and B:2 with Drogo at 1 damage on his Drowning side: the dial is critical. Passing on to the window before the round ends shows the dock saying he drowns, with its Pass armed; a ready hero can take him back.",
    layout: { stage: "310108", seats: 1, phase: "PlayerAttacks", staging: [{ code: DROWNING, damage: 1, upgraded: true }], play: [{ code: RAFT, resources: 9 }], piles: { riverDeck: ["310091"] } },
  },
  {
    name: "sarn-ford",
    note: "310110:B:1 to B:3: the Enemies dial (no enemy left wins) says the skipped phases and that a removal of Raft tokens is damage.",
    layout: { stage: "310110", seats: 1, phase: "Combat", active: "310087", engaged: ["310097", "310098", "310099"] },
  },
];
