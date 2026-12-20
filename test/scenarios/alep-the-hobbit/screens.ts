import type { ScreenMoment } from "../../harness/screens.ts";

// The table moments the screen review shoots (`pnpm browser shot --moment alep-the-hobbit --landscape`; test/harness/screens.ts): one for each new widget of The Hobbit's table, a layout (the same JSON `pnpm game scene` takes) and a note that says
// which printed line or widget it shows. `scripts/browser/scene.test.ts` builds each one in Node and fails when a layout no longer builds.
// The Riddles in the Dark spelling window and the barrel handout (503005:A:1) are open windows of a played game, which a layout cannot build: they are checked by tests only (the words tests and the table test).
const BOONS = ["503008", "503009", "503011", "503016"];
const RIDDLES = ["503035", "503036", "503037", "503038"];

export const screens: ScreenMoment[] = [
  {
    name: "boons-area",
    layout: { stage: "503003", staging: ["503043", "503044"], hobbit: { boons: BOONS } },
    note: "503001:A:1, 503001:B:1: the boons the players earned lie in the Boons area at the end of the staging row, faceup, and the Boons dial reads 4 against the 10 that unlock Master Burglar; a tap lists them, an exhausted one marked.",
  },
  {
    name: "piles-dial",
    layout: { stage: "503003", staging: ["503043"], hobbit: { boons: BOONS.slice(0, 1), piles: { 3: ["503042"], 4: ["503050", "503052", "503051"], 5: ["503057"], 6: ["503068", "503064"] } } },
    note: "503001:A:1, 503024:A:1: the Piles dial counts the cards left in the stage piles and its note names the pile the players take next; a tap lists the cards left of each stage.",
  },
  {
    name: "riddles-open",
    layout: { stage: "503003", staging: ["503043"], hobbit: { riddleDeck: RIDDLES, won: ["503034"], riddle: { title: "Wind", letters: "wi" } } },
    note: "503003:A:1, 503003:A:2, 503041:A:1: the Riddle Deck is the second pile of the table, the Riddle card won lies in the victory display, and the Riddles dial reads 1 against the 5 that earn He that Walks Unseen and names the riddle in progress with the letters it still lacks.",
  },
  {
    name: "riddles-near-loss",
    layout: { stage: "503003", staging: ["503043"], phase: "Planning", hobbit: { riddleDeck: RIDDLES, won: [] } },
    note: "503003:A:2: the planning phase with the Riddle Deck out and no Riddle card won (fewer than 3 loses at its end): the Riddles dial, first in the top bar, is critical and says ending planning now loses the game.",
  },
  {
    name: "poison-and-barrels",
    layout: { stage: "503004", staging: ["503050"], hobbit: { boons: BOONS.slice(0, 2), poison: 2, barrels: 1 } },
    note: "503004:A:1, 503005:A:1: the first hero holds 2 poison tokens and a barrel, shown in the pill on his card with the hit points he loses.",
  },
  {
    name: "master-burglar",
    layout: { stage: "503003", heroes: ["503007"], attached: [{ code: "503071", to: "503007" }], staging: ["503043"], hobbit: { boons: BOONS.slice(0, 1) } },
    note: "503071:A:1, 503070:A:1: Master Burglar attached to Bilbo Baggins at the Setup, as the briefing leaves it; Bilbo stands beside the stand-in heroes with his Baggins sphere.",
  },
];
