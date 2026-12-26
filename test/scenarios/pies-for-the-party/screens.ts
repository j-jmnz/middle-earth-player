import type { ScreenMoment } from "../../harness/screens.ts";

// The table moments the screen review shoots (`pnpm browser shot --moment pies-for-the-party --landscape`; test/harness/screens.ts): one for each new piece of Pies for the Party's table (docs/scenarios/fell-summer/pies-for-the-party.md, Table).
export const screens: ScreenMoment[] = [
  { name: "food-and-time", layout: { seats: 2, stage: "307097", timeCounters: 1, staging: ["307050", "307057"], play: [{ code: "307053", resources: 2, seat: 0 }, { code: "307055", resources: 1, seat: 1 }] }, note: "307097:B:1 and the Food objectives: each seat's Food dial (P1 near, P2 critical), the Time dial at 1 and each Food card with its tokens in its play area" },
  { name: "rascals-attack", layout: { phase: "Combat", timeCounters: 5, engaged: ["307051"], play: [{ code: "307053", resources: 1, seat: 0 }] }, note: "307051:A:2: the defense sheet says 1 Food token in place of the damage, and each row arms on the last token" },
  { name: "hungry-attack", layout: { phase: "PlayerAttacks", engaged: ["307059"], play: [{ code: "307053", resources: 3, seat: 0 }] }, note: "307059:A:1: the attackers sheet says printed hit points count, its rows show them and the dock counts under that icon" },
  { name: "party-tree", layout: { stage: "307098", active: "307049", staging: ["307058"], engaged: ["307059"], play: [{ code: "307052", resources: 5, seat: 0 }] }, note: "307098:B:1: The Party Tree as the active location (it cannot leave play) and the Food dial in stage 2" },
];
