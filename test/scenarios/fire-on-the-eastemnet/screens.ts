import type { ScreenMoment } from "../../harness/screens.ts";

import { CAPTURED, OBJECTIVES, WILD, held } from "./steeds-kit.ts";

// The table moments the screen review shoots (`pnpm browser shot --moment fire-on-the-eastemnet --landscape`; test/harness/screens.ts): one for each new widget of Fire on the Eastemnet's table, a layout (the same JSON `pnpm game scene` takes) and a note that says
// which printed line or widget it shows. `scripts/browser/scene.test.ts` builds each one in Node and fails when a layout no longer builds. A layout holds no open window: the choice sheets (capture order, either-or) are read in `src/play/scenarios/fire-on-the-eastemnet-table.test.ts`.
const STAGE_1 = "302068";
const STAGE_2 = "302069";
const STAGE_3 = "302070";
const STABLES = "302062";
const PASTURE = "302061";

export const screens: ScreenMoment[] = [
  {
    name: "setup-wild-steeds",
    layout: {
      stage: STAGE_1,
      phase: "Quest",
      staging: [...OBJECTIVES, PASTURE, "302057", "302058"],
      active: STABLES,
      modified: [held(WILD, 4), held(STAGE_1, 2, true), held(STABLES, 4, true), held("302057", 1), held("302058", 1)],
    },
    note: '302068:A:1, 302052:A:1, 302062:A:1: the table as the Setup leaves it for one player. The "Steeds" dial reads 4/0 (Wild Steeds against Captured Steeds); Wild Steeds wears "4 steeds", the stage "2 steeds", Pillaged Stables (the active location) "4 steeds", and each of the two enemies searched into the staging area "1 steed", the one it took as it entered play.',
  },
  {
    name: "enemies-hold-steeds",
    layout: {
      stage: STAGE_2,
      phase: "Combat",
      staging: [...OBJECTIVES, "302063"],
      engaged: ["302057", "f3"],
      active: STABLES,
      modified: [held(WILD, 2), held(CAPTURED, 3), held(STAGE_2, 2, true), held("302057", 2), held("f3", 1), held("302063", 1, true), held(STABLES, 3, true)],
    },
    note: '302052:A:2, 302053:A:1, 302057:A:1: two engaged enemies hold steeds ("2 steeds", "1 steed"), so do the stage, Hidden Orc Camp in the staging area and the active location. Wild Steeds holds 2 against Captured Steeds 3: the "Steeds" dial reads 2/3 and warms, its panel saying the players lose at the end of the round with none on Wild Steeds. A tap on an enemy says where its steeds go when it leaves.',
  },
  {
    name: "scarce-steeds-capture",
    layout: {
      stage: STAGE_2,
      phase: "Combat",
      staging: [...OBJECTIVES, "302057", "302058", "302060"],
      engaged: ["302056"],
      modified: [held(WILD, 1), held(CAPTURED, 4), held("302057", 2), held("302058", 1), held("302056", 1)],
    },
    note: "alep.capturing-steeds, 302054:A:3, 302066:A:1, 302070:B:2: one steed on Wild Steeds and three enemies that capture their steeds. The first player chooses which enemy goes first (the choice sheet is read in the table test, not shot). The dial reads 1/4, near the loss, and each enemy shows the steeds it would move to Captured Steeds.",
  },
  {
    name: "stage-3-verdict",
    layout: {
      stage: STAGE_3,
      phase: "Quest",
      progress: 9,
      staging: [...OBJECTIVES, "302054", "302057"],
      victory: ["302055"],
      modified: [held(WILD, 6), held(CAPTURED, 4), held("302057", 1)],
    },
    note: '302070:B:1, 302070:B:3, 302055:A:2: stage 3B with Morgahk held in the staging area. The "Steeds" dial reads 6/4 and says the players win when Morgahk is destroyed (Wild Steeds holds more); the "Gate" dial reads 9 of 15 progress tokens and says he cannot be engaged yet. Shores of Anduin lies in the victory display; its preview says the current quest gains its Response.',
  },
];
