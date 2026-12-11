import type { ScreenMoment } from "../../harness/screens.ts";

// The table moments the screen review shoots (`pnpm browser shot --moment blood-in-the-isen --landscape`; test/harness/screens.ts): one for each new widget of Blood in the Isen's table, a layout (the same JSON `pnpm game scene` takes) and a note that says
// which printed line or widget it shows. `scripts/browser/scene.test.ts` builds each one in Node and fails when a layout no longer builds. The choice sheets (the tax, the either-or of Dunland Axe-hand, the order under Chaos and Confusion) open on a played game, so
// no layout holds them: the sheet tests (src/play/choice/isen-sheets.test.ts) read them.
const FORDS = "306193";
const GRIMREDE = "306194";
const BANK = "306195";
const EALDWULF = "306192";
const hasty = (resources: number) => ({ code: FORDS, resources, upgraded: true as const });

export const screens: ScreenMoment[] = [
  { name: "fords-near-cap", layout: { seats: 2, stage: "306207", side: "A", staging: [{ code: FORDS, resources: 9 }, BANK, GRIMREDE], play: ["ally", "ally"] }, note: "306193:A:1, 306195:A:2, 306194:A:2: stage 1B with Narrow Crossing at 9 of its cap of 10 (West Bank in play). The Narrow dial in the top bar warms and its panel lists each player's printed cost against the tokens; Grimrede's dial says \"Tax\"; each seat's threat wears \"Cut 1 left\"." },
  { name: "fords-at-cap-2b", layout: { seats: 2, stage: "306208", side: "B", progress: 4, staging: [{ code: FORDS, resources: 15 }], engaged: [{ code: GRIMREDE, seat: 0 }] }, note: "306208:B:1, 306208:B:2, 306208:B:3: stage 2B with Narrow Crossing at its cap of 15, Grimrede engaged with the first player. The Narrow dial warns at the cap; Grimrede's dial counts the 6 quest points left of 10 and its panel says he is engaged with Player 1." },
  { name: "hasty-pursuit", layout: { seats: 2, stage: "306209", side: "B", progress: 3, staging: [hasty(4), { code: EALDWULF, resources: 2, damage: 3 }], play: ["ally"] }, note: "306193:B:1, 306193:B:2, 306192:A:2, 306192:A:3: stage 3B with Hasty Pursuit up (4 tokens, no cap) and Ealdwulf holding 2 tokens (hit points 12, 3 damage). The Hasty dial and Ealdwulf's dial \"2 · 12\"; each panel says where the next token goes." },
  { name: "hasty-pursuit-empty", layout: { stage: "306209", side: "B", staging: [hasty(0), { code: EALDWULF, resources: 5 }] }, note: "306193:B:2 with no token left on Hasty Pursuit: the dial warns that each player raises their threat by their whole printed cost in play." },
];
