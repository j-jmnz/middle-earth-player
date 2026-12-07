import type { ScreenMoment } from "../../harness/screens.ts";

// The table moments the screen review shoots (`pnpm browser shot --moment ambush-at-erelas --landscape`; test/harness/screens.ts): one for each new widget of Ambush at Erelas's table, a layout (the same JSON `pnpm game scene` takes) and a note that says
// which printed line or widget it shows. `scripts/browser/scene.test.ts` builds each one in Node and fails when a layout no longer builds.
const GOODS = "300048";
const SWORDSMAN = "300049";
const loot = (to: string, code: string, owner?: number) => ({ code, to, loot: true as const, ...(owner != null ? { owner } : {}) });

export const screens: ScreenMoment[] = [
  { name: "loot-pile-staging", layout: { staging: [GOODS, SWORDSMAN], under: [loot(GOODS, "c1"), loot(GOODS, "c2"), loot(GOODS, "c1"), loot(SWORDSMAN, "c2")] }, note: "300048:A:1 and the Loot piles rule: Plundered Goods with 3 cards in its loot pile and Pillaging Swordsman with 1, in the staging area. Each host wears the pill \"3 loot\" or \"1 loot\"; the cards are one counted peek under it. A long press lists the pile with each card's owner." },
  { name: "loot-pile-engaged", layout: { staging: [GOODS], engaged: ["f3"], under: [loot("f3", "c1"), loot("f3", "c2")] }, note: "An engaged enemy's loot pile (300049:A:2, 300053:A:1): the cards peek out under it as attachments do, with the pill \"2 loot\"; a pile in the staging area and one engaged read the same." },
  { name: "loot-pile-two-handed", layout: { seats: 2, staging: [GOODS], engaged: ["f3"], under: [loot(GOODS, "c1", 0), loot(GOODS, "c2", 1), loot("f3", "c1", 1)] }, note: "Two-handed: the piles hold the cards of both players. The preview of a host or of a pile card says \"In <host>'s loot pile · Player 2's card\" for each; the pick of a pile card (300086:B:2, 300087:B:2) names the owner on each row." },
  { name: "stage-tokens", layout: { stage: "300086", timeCounters: 2, staging: [GOODS] }, note: "300086:B:3: stage 1B with 2 resource tokens: the \"Tokens\" goal dial in the top bar reads 2 of 3 (1 + 2 for each player), solo. A goal never warms; a tap opens the stage." },
  { name: "stage-tokens-two-handed", layout: { seats: 2, stage: "300086", timeCounters: 4 }, note: "Two-handed the dial reads 4 of 5: 1 + 2 for each of the 2 players." },
];
