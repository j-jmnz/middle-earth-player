import type { ScreenMoment } from "../../harness/screens.ts";

// The table moments the screen review shoots (`pnpm browser shot --moment the-siege-of-erebor --landscape`; test/harness/screens.ts): one for each new widget of The Siege of Erebor's table, a layout (the same JSON `pnpm game scene` takes) and a note that says
// which printed line or widget it shows. `scripts/browser/scene.test.ts` builds each one in Node and fails when a layout no longer builds.
// The stage choice that opens each round and the move sheets of Iron Hills Reinforcements, Rhûn Vanguard, Balchoth Avenger and Flanked! are open windows of a played game, which a layout cannot build: the review shoots them from the fixture
// (`pnpm browser shot --fixture erebor-lost --at 3 --landscape --tap dock-more` is the stage choice of round 1 with its sentence open; `--at 3` without the tap shows the rows).
const STAGES = ["502002", "502003", "502004", "502005"];
const BESIEGER = "502011";
const DALE_BESIEGER = "502010";
const REARGUARD = "502014";
const ARCHER = "502016";
const WAINRIDERS = "502013";

export const screens: ScreenMoment[] = [
  {
    name: "stages-panel",
    layout: {
      stages: STAGES,
      stage: "502002",
      seats: 2,
      siege: { at: [1, 3], damage: { 0: 2, 1: 5, 3: 7 }, staging: { 0: [BESIEGER], 1: [DALE_BESIEGER, REARGUARD], 3: [ARCHER, REARGUARD] }, active: { 2: "502023" }, north: 3, assault: "A" },
    },
    note: "502001:A:1, 502001:B:1: four main quests in a line, Erebor (5) in the west to The Eastern Defenses (2) in the east. Player 1 is at Dale and Player 2 at The Eastern Defenses; the Stages dial reads 4, and a tap opens the panel with a tile for each stage (the players there, the damage on the main quest and the threat in its staging area) and a line for each stage's active location and cards. Player 1 sees only Dale's staging area on the table.",
  },
  {
    name: "stage-near-limit",
    layout: { stages: STAGES, stage: "502002", seats: 2, siege: { at: [1, 3], damage: { 1: 9, 3: 4 }, staging: { 0: [WAINRIDERS, BESIEGER], 1: [DALE_BESIEGER, REARGUARD] }, north: 8, assault: "A" } },
    note: "502007:A:2: Dale holds 9 of the 10 damage that abandons it (8 plus 1 for each of 2 players): its damage mark is boxed and the Stages dial warns. Hold the North holds 8 tokens with 4 enemies in play against 4 stages: the North dial is plain with the warning's edge. `--tap erebor-stages` opens the panel; its foot has Show the card for Eastern Assault.",
  },
  {
    name: "stage-gone",
    layout: {
      stages: STAGES,
      stage: "502002",
      siege: { at: [0, 0], damage: { 0: 4, 1: 3 }, staging: { 0: [WAINRIDERS, BESIEGER], 1: [REARGUARD] }, gone: [2, 3], north: 5, assault: "B" },
    },
    note: "502007:A:2, 502007:B:2 and alep.abandoning-a-main-quest: The Riverlands and The Eastern Defenses were abandoned and left the line; the Stages dial reads 2 and the panel shows Erebor and Dale, with stage numbers 5 and 4 unchanged. Eastern Assault shows its Easy side (limit 10 plus 1 per player).",
  },
  {
    name: "north-dial",
    layout: { stages: STAGES, stage: "502002", siege: { at: [0, 0], damage: { 0: 1 }, staging: { 0: [WAINRIDERS], 1: [REARGUARD, BESIEGER, ARCHER] }, north: 7 } },
    note: "502006:A:1, 502006:A:2: Hold the North holds 7 of the 8 progress tokens that win the game; the North dial reads 7 of 8 with no warning yet. Its words (the dial's note) say that the players win with 8 tokens and fewer enemies than stages; 4 enemies are in play against the 4 stages.",
  },
  {
    name: "north-won-ready",
    layout: { stages: STAGES, stage: "502002", siege: { at: [0, 0], staging: { 0: [WAINRIDERS] }, gone: [1, 2, 3], north: 8 } },
    note: "502006:A:2: 8 progress tokens on Hold the North with one stage left and one enemy in play: not fewer enemies than stages, so the North dial reads 8 with its near-the-limit warning: Hold the North holds 8 tokens, but 1 enemy in play is not fewer than the 1 stage.",
  },
];
