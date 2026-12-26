import type { ScreenMoment } from "../../harness/screens.ts";

// The table moments the screen review shoots (`pnpm browser shot --moment secrets-of-the-old-forest --landscape`; test/harness/screens.ts): a location that is also an enemy, Grey Lady Poplar's dial and text and Old Man Willow's held ally (docs/scenarios/fell-summer/secrets-of-the-old-forest.md, Table).
export const screens: ScreenMoment[] = [
  {
    name: "enemy-locations",
    note: "The Living Woods (307081:A:1) and Old Man Willow (307083:A:1): a staged location and Willow with a held ally, an engaged location with progress, the active location, and the Poplar dial at 1 of 2.",
    layout: { phase: "PlayerAttacks", staging: ["307081", { code: "307083", progress: 3 }, "307084"], engaged: [{ code: "307085", progress: 2 }], active: { code: "307086", progress: 1 }, setAside: ["307080"], under: [{ code: "ally", to: "307083", owner: 0 }], attached: [{ code: "307087", to: "307080", encounter: true }], play: ["ally"] },
  },
  {
    name: "heart",
    note: "Stage 3 (307105:B:1): Grey Lady Poplar is the active location, engaged with the player, with two attached Forest cards (307080:A:2).",
    layout: { stage: "307105", phase: "PlayerAttacks", staging: ["307081", "307084"], active: { code: "307080", progress: 6 }, attached: [{ code: "307087", to: "307080", encounter: true }, { code: "307088", to: "307080", encounter: true }] },
  },
];
