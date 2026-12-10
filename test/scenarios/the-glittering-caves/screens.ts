import type { ScreenMoment } from "../../harness/screens.ts";

// The table moments the screen review shoots (`pnpm browser shot --moment the-glittering-caves --landscape`; test/harness/screens.ts): one for each new widget of The Glittering Caves's table, a layout (the same JSON `pnpm game scene` takes) and a note that says
// which printed line or widget it shows. `scripts/browser/scene.test.ts` builds each one in Node and fails when a layout no longer builds. A layout holds no open window: the choice sheets (the swap, the destination, the progress split) are read in
// `src/play/scenarios/the-glittering-caves-table.test.ts` and `src/play/words/scenarios/glittering-caves/ask.test.ts`. Tap the Caves dial (`caves-map`) to open the Caves Map.
const HELM = "304112";
const STAGE_1 = "304142";
const STAGE_2 = "304143";
// The caves in the order the layout lays them: Fork, Dead End, Tunnel, Jewelled Cavern / Vast Cave, Crossroads, Dark Pit, Locked Door / Secret Passage, Guarded Hall, Stairwell, Cave Opening.
const FORK = "304130";
const TUNNEL = "304132";
const VAST = "304134";
const CROSSROADS = "304135";
const DARK_PIT = "304136";
const SECRET = "304138";
const STAIRWELL = "304140";
const OPENING = "304141";

export const screens: ScreenMoment[] = [
  {
    name: "map-start",
    layout: { stage: STAGE_1, phase: "Travel", staging: [HELM], caves: { at: [FORK], helm: OPENING, clues: { [TUNNEL]: "304119", [STAIRWELL]: "304125" } } },
    note: "304142:A:1: the map as the Setup leaves it for one player. The Caves dial reads 12; tap it for the 4 by 3 Caves Map: the player's token (a filled disc) on Fork, Helm's token (Helm, Stalking) on Cave Opening, a clue (?) under two caves, the connected borders as heavy bars.",
  },
  {
    name: "map-mid-game",
    layout: {
      stage: STAGE_1,
      phase: "Travel",
      seats: 2,
      staging: [HELM],
      caves: { at: [CROSSROADS, SECRET], helm: DARK_PIT, movedThisRound: [1], progress: { [CROSSROADS]: 2, [VAST]: 5 }, damage: [FORK, TUNNEL], clues: { [VAST]: "304122", [OPENING]: "304126" } },
    },
    note: "304142:B:1, 304118:A:2: two players on Crossroads and Secret Passage, Player 2 has moved (an outline disc and the Moved mark on the seat's chip), Helm on Dark Pit, progress (▲) on two caves, two searched caves (✕, dashed), clues under two caves. The Caves dial reads 10 and the panel's lists name each player's connected caves and Helm's distance.",
  },
  {
    name: "map-two-undamaged",
    layout: {
      stage: STAGE_1,
      phase: "Travel",
      staging: [HELM],
      caves: { at: [OPENING], helm: DARK_PIT, damage: ["304130", "304131", "304132", "304133", "304134", "304135", "304137", "304138", "304139", "304140"], clues: { [OPENING]: "304126" } },
    },
    note: "304142:B:3: 2 undamaged caves are left (Dark Pit and Cave Opening): the Caves dial warms and says one more search starts stage 2.",
  },
  {
    name: "map-horn-stage-2",
    layout: {
      stage: STAGE_2,
      phase: "Travel",
      seats: 2,
      staging: [HELM],
      caves: { at: [CROSSROADS, CROSSROADS], helm: CROSSROADS, horn: DARK_PIT, damage: ["304130", "304131", "304132", "304133", "304134", "304135", "304137", "304138", "304139", "304140", "304141"] },
    },
    note: "304143:A:1, 304143:B:1: stage 2 with the Horn under the one undamaged cave (Dark Pit): the Horn mark on its tile and the Horn line in the panel, which says all players must be there before it is searched.",
  },
];
