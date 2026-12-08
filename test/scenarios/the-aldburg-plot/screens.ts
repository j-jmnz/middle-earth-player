import type { ScreenMoment } from "../../harness/screens.ts";

// The table moments the screen review shoots (`pnpm browser shot --moment the-aldburg-plot --landscape`; test/harness/screens.ts): one for each new widget of The Aldburg Plot's table, a layout (the same JSON `pnpm game scene` takes) and a note that says
// which printed line or widget it shows. `scripts/browser/scene.test.ts` builds each one in Node and fails when a layout no longer builds.
const STAGE_1 = "301035";
const STAGE_2 = "301036";
const STAGE_3 = "301037";

export const screens: ScreenMoment[] = [
  {
    name: "clues-two-handed",
    layout: {
      seats: 2,
      stage: STAGE_2,
      phase: "Quest",
      staging: [{ code: "301022", upgraded: true }],
      claimed: [
        { code: "301018", by: "dh1", clue: true },
        { code: "301019", by: "dh3", clue: true },
        { code: "301020", by: "dh1", clue: true },
      ],
    },
    note: '301036:B:1, 301018:B:1: stage 2B, two-handed, with 3 Clue objectives held (2 on Player 1\'s hero, 1 on Player 2\'s) and a fourth in the staging area. The "Clues" dial reads 3 of 8 (a goal ring, never warm); its panel names each Clue by its side B title, the hero and player that hold it, and says the one in the staging area counts for nothing. Each held Clue is drawn under its hero.',
  },
  {
    name: "clues-stage-3",
    layout: { stage: STAGE_3, phase: "Quest", staging: ["301030"], claimed: [{ code: "301024", by: "dh1", clue: true }, { code: "301025", by: "dh2", clue: true }] },
    note: '301037:B:1, 301037:B:3: stage 3B with 2 Clue objectives held: the "Clues" dial reads 2 of 8 and its note gives the quest points left (5 fewer for each) and that the stage can be defeated only at the end of the round. Well-lit Hall is in the staging area.',
  },
  {
    name: "ossian-cap",
    layout: { stage: STAGE_1, phase: "Combat", engaged: [{ code: "301021", seat: 0 }], claimed: [{ code: "301018", by: "dh1", clue: true }, { code: "301019", by: "dh2", clue: true }] },
    note: '301021:A:1: Ossian engaged with 2 Clue objectives held. The "Ossian" dial reads 0 of 2, the damage he took this round against his cap (1 for each Clue objective); with no Clue held the dial says None.',
  },
  {
    name: "misty-street-held-ally",
    layout: { stage: STAGE_1, phase: "Quest", staging: ["301029"], under: [{ code: "300009", to: "301029", owner: 0 }] },
    note: "301029:A:1, 301029:A:2: an ally lies facedown under Misty Street. The location wears the pill \"1 held\"; the ally's preview says it is out of play and returns to its owner's control, faceup and ready, when Misty Street leaves play.",
  },
];
