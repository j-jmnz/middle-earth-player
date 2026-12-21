import type { ScreenMoment } from "../../harness/screens.ts";

// The table moments the screen review shoots (`pnpm browser shot --moment the-mirror-of-galadriel --landscape`; test/harness/screens.ts): one for each new widget of The Mirror of Galadriel's table, a layout (the same JSON `pnpm game scene` takes) and a note that says
// which printed line or widget it shows. `scripts/browser/scene.test.ts` builds each one in Node and fails when a layout no longer builds.
// The module choice at Setup, the Retreat that follows a travel and the choices of a card are open windows of a played game, which a layout cannot build: they are checked by tests only (the words tests and the table test).
const WAVE_1 = ["505021", "505021", "505021"];
const WAVE_2 = ["505032", "505033"];

export const screens: ScreenMoment[] = [
  {
    name: "waves-and-active-locations",
    layout: { stage: "505007", seats: 2, active: "505045", staging: ["505022", "505049"], timeCounters: 1, piles: { wave1Deck: WAVE_1, wave2Deck: WAVE_2, villainDeck: ["505058", "505059"] }, mirror: { current: "wave1", second: "505046" } },
    note: "505019:A:1, 505019:A:2, 505007:B:1: each player has an active location (Walls of Rammas for Player 1, The Great Gate for Player 2), stage 2 holds a time counter, and the Waves dial reads the 3 cards left in the Wave 1 deck Siege of Middle-earth reveals from, the Wave 2 and Villain decks beside it.",
  },
  {
    name: "boons-and-ring-lord",
    layout: { stage: "505007", seats: 2, staging: ["505057", "505022"], claimed: [{ code: "505044", by: "dh1" }], play: [{ code: "01013", seat: 0 }], mirror: { log: [["505011", "505011", "505010"], ["505009"]] } },
    note: "505005:B:1, 505044:A:2, 505057:A:1: the Boons dial reads B for the players (3 and 1) and lists each Mirror log; the Ring dial names the hero that bears The One Ring and the Villain; the Ring-lord and a Deserter (Guard of the Citadel, 1 printed Willpower, under Sauron) wear their pill.",
  },
  {
    name: "gandalf-deck-tops",
    layout: { stage: "505008", staging: ["506087"], deckOf: ["505011", "505010"], mirror: { topFaceup: true } },
    note: "506087:B:2: with Gandalf on his Villain side every deck's top card lies faceup, here Drop of Miruvor on the first player's deck.",
  },
];
