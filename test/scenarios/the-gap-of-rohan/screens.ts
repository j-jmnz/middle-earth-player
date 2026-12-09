import type { ScreenMoment } from "../../harness/screens.ts";

// The table moments the screen review shoots (`pnpm browser shot --moment the-gap-of-rohan --landscape`; test/harness/screens.ts): one for each new widget of The Gap of Rohan's table, a layout (the same JSON `pnpm game scene` takes) and a note that says
// which printed line or widget it shows. `scripts/browser/scene.test.ts` builds each one in Node and fails when a layout no longer builds. A layout holds no open window: the choice sheets (the Frostbite pick, the Snowbank that takes progress) are read in `src/play/scenarios/the-gap-of-rohan-table.test.ts`.
const GALMOD = "303084";
const ESCORT = "303085";
const REARGUARD = "303087";
const SNOWBANK = "303088";
const STAGE_1 = "303097";
const STAGE_2 = "303098";
const STAGE_4 = "303100";
// Gálmód lies attached to the Escort as a guarded objective once stage 4A has been revealed.
const GUARDED = [{ code: ESCORT, to: GALMOD, guard: true }] as const;

export const screens: ScreenMoment[] = [
  {
    name: "setup-time-7",
    layout: { stage: STAGE_1, phase: "Quest", staging: [{ code: GALMOD, resources: 7 }, SNOWBANK] },
    note: "303097:A:1, 303084:A:1, 303097:B:1: the table as the Setup leaves it for one player. The top bar's Time dial reads 7 on Gálmód, plain above 3; the stage wears a \"Frostbite 1\" pill; the one Snowbank (1 Per Player) wears \"0/3\".",
  },
  {
    name: "frostbite-stage-2",
    layout: { stage: STAGE_2, phase: "Quest", staging: [{ code: GALMOD, resources: 4 }, { code: SNOWBANK, progress: 2 }, REARGUARD] },
    note: "303098:B:1, 303087:A:1, 303088:A:1: stage 2B reads \"Frostbite 2\" on the stage; a Dunlending Rearguard in the staging area is in the Time dial's note (it takes one more at the end of the encounter phase); a Snowbank with 2 progress wears \"2/3\".",
  },
  {
    name: "escort-attack-two-snowbanks",
    layout: { stage: STAGE_4, progress: 6, phase: "PlayerAttacks", staging: [{ code: GALMOD, resources: 4 }, { code: SNOWBANK, progress: 1 }, SNOWBANK], attached: [...GUARDED] },
    note: "303085:A:2, 303100:B:2: stage 4B holds 6 progress so the Escort can take damage, but two Snowbanks are staged: the gate dial reads 6/6, the Escort's preview says damage goes to the Snowbanks first, and the Attack sheet's note and its armed button say the player who deals the damage splits it point by point. Tap the Escort, then Attack.",
  },
  {
    name: "escort-no-damage-yet",
    layout: { stage: STAGE_4, progress: 2, phase: "PlayerAttacks", staging: [{ code: GALMOD, resources: 4 }], attached: [...GUARDED] },
    note: "303100:B:2: stage 4B holds 2 of the 6 progress: the gate dial warms (2/6) and the Attack on the Escort is armed with \"the Escort takes no damage until stage 4B holds 6 progress\".",
  },
  {
    name: "time-1-rearguard",
    layout: { stage: STAGE_2, phase: "Encounter", staging: [{ code: GALMOD, resources: 1 }, REARGUARD] },
    note: "303084:A:2, 303087:A:1: the last time counter is on Gálmód and a Dunlending Rearguard in the staging area will take it at the end of the encounter phase: the Time dial burns (critical) and its warning says the players lose the game then.",
  },
];
