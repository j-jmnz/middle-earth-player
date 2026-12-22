import type { ScreenMoment } from "../../harness/screens.ts";

// The table moments the screen review shoots (`pnpm browser shot --moment strange-news-in-bree --landscape`; test/harness/screens.ts): one for each new widget of Strange News in Bree's table, a layout (the same JSON `pnpm game scene` takes) and a note that says
// which printed line or widget it shows. `scripts/browser/scene.test.ts` builds each one in Node and fails when a layout no longer builds.
const thieves = (code: string) => ({ code, to: "308017", up: true as const });

export const screens: ScreenMoment[] = [
  { name: "town-near-flip", layout: { stage: "308035", staging: [{ code: "308023", progress: 2 }, "308022", "308017"], under: [thieves("01014")], victory: ["308014"] }, note: "308023:A:2, 308017:A:1, 308035:B:2: the Town dial reads 2 of 10 on the Bree side and says near, the Schemes dial reads 1 of 3, and Thieves in the Night wears the pill \"1 held\". A tap on it names the card." },
  { name: "town-wolf-cult-locked", layout: { seats: 2, stage: "308036", staging: [{ code: "308023", progress: 6, upgraded: true }, "308022", "308020", "308019"], play: ["01013"] }, note: "308023:B:3, 308020:A:1, two-handed: the Town dial reads 6 of 10 and \"Wolf-cult\"; its panel says it cannot be flipped while Tribute to Gaur is in play. No Schemes dial on stage 3." },
];
