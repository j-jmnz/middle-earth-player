import type { ScreenMoment } from "../../harness/screens.ts";

// The table moments the screen review shoots (`pnpm browser shot --moment mustering-of-the-rohirrim --landscape`; test/harness/screens.ts): one for each new widget of Mustering of the Rohirrim's table, a layout (the same JSON `pnpm game scene` takes) and a note that says
// which printed line or widget it shows. `scripts/browser/scene.test.ts` builds each one in Node and fails when a layout no longer builds. A layout holds no open window: the choice sheets (the Mustering side quest, the tie of an engagement, Bitter Betrayal) are read in
// `src/play/words/asks/mustering-of-the-rohirrim.ts` and `src/play/scenarios/mustering-of-the-rohirrim-table.test.ts`.
const STAGE_1 = "305179";
const STAGE_2 = "305180";
const STAGE_3 = "305181";
const ISEN = "305168";
const DEEPING_STREAM = "305169";
const MASSING = ["305155", "305156", "305157", "305158", "305159"];
const ASSASSINS = ["305161", "305162", "305163"];
const SIDE_QUESTS = ["305165", "305166", "305167"];
const HOST = "305165";
const DETERMINATION = "305167";
const SET_ASIDE = [...MASSING, "305160", ...ASSASSINS, "305164", ...SIDE_QUESTS];

export const screens: ScreenMoment[] = [
  {
    name: "setup-massing-0",
    layout: { stage: STAGE_1, phase: "Quest", active: DEEPING_STREAM, staging: [ISEN, "305170"], setAside: SET_ASIDE },
    note: "305168:A:1, 305179:A:1: the table as the Setup leaves it. The top bar's Massing dial reads 0 of 5 and the Foes dial 1 (the Traitor in the staging area); the Mustering (Quests) dial is not there yet, since its side quests come into play at stage 2. Tap each dial for its panel: the Massing cards left (5) and when the next token comes, the 3 Assassins set aside.",
  },
  {
    name: "massing-4-of-5",
    layout: { stage: STAGE_2, phase: "Encounter", staging: [{ code: ISEN, damage: 4 }], setAside: [MASSING[0], MASSING[1], ...ASSASSINS, ...SIDE_QUESTS] },
    note: "305168:A:2: 4 damage tokens on Massing at the Isen and 2 Massing cards left: the Massing dial warms (near) and says 1 more token reveals a Massing card. Tap Massing at the Isen for its preview line.",
  },
  {
    name: "massing-deck-empty",
    layout: { stage: STAGE_2, phase: "Encounter", staging: [{ code: ISEN, damage: 3 }], setAside: [...ASSASSINS, ...SIDE_QUESTS] },
    note: "305168:A:2: no Massing card is left, 3 tokens: the Massing dial burns (critical) and says the players lose the game at 5 tokens.",
  },
  {
    name: "flipped-objectives",
    layout: { stage: STAGE_2, phase: "Planning", staging: [ISEN, { code: DETERMINATION, upgraded: true }], play: [{ code: HOST, upgraded: true }], setAside: [MASSING[2], "305166", ...ASSASSINS] },
    note: "305180:B:2, 305165:B:1, 305167:B:1: Host of Rohan (an objective ally in the first player's area) and Devoted Determination flipped and stayed in play, Folcwine still set aside: the Mustering dial reads 2/3 and its panel lists the three side quests by where each is.",
  },
  {
    name: "foes-folded-two-players",
    layout: { seats: 2, stage: STAGE_2, phase: "Encounter", staging: [ISEN, "305170"], engaged: [{ code: "305171", seat: 1 }], setAside: [...MASSING, ...ASSASSINS, ...SIDE_QUESTS] },
    note: "305180:A:1: two players at stage 2: P1, P2, Massing and Quests. The Foes lists (Traitors, Assassins) are in the Quests panel, since a fifth dial does not fit a 667 pt bar. Stage 1 draws Foes as its own dial.",
  },
  {
    name: "foes-two-players",
    layout: { seats: 2, stage: STAGE_3, phase: "Encounter", staging: [ISEN, "305161"], engaged: [{ code: "305170", seat: 1 }, { code: "305173", seat: 0 }], setAside: [MASSING[0], ...ASSASSINS.slice(1)] },
    note: "305161:A:1, 305170:A:1, 305181:A:1: two players; Curuwyn (an Assassin) is in the staging area, a Traitor is engaged with each player, two Assassins are set aside: the Foes dial reads 3 and its panel lists the Assassins and the Traitors with the player each is engaged with.",
  },
];
