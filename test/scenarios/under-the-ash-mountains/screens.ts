import type { ScreenMoment } from "../../harness/screens.ts";

// The table moments the screen review shoots (`pnpm browser shot --moment under-the-ash-mountains --landscape`; test/harness/screens.ts): one for each new widget of Under the Ash Mountains' table (docs/scenarios/vengeance-of-mordor/under-the-ash-mountains.md, Table), a layout
// (the same JSON `pnpm game scene` takes) and a note that says which printed line or widget it shows. `scripts/browser/scene.test.ts` builds each one in Node and fails when a layout no longer builds. The dials and marks are src/play/readouts/mordor/ash-mountains.ts.
const DECK = (count: number): string[] => Array.from({ length: count }, () => "filler");

export const screens: ScreenMoment[] = [
  {
    name: "deck-clock",
    note: "22106:B:2: two-handed on stage 1B with a full deck each. The \"Discard\" dial says X (3: the main quest card and 1 side quest are in play, plus 1) and its note lists each deck; each seat mark counts its deck (\"P1 · 31\"); no warning.",
    layout: { stage: "22106", side: "B", phase: "Quest", seats: 2, deckOf: DECK(31), staging: ["22092"] },
  },
  {
    name: "deck-empties",
    note: "22106:B:2, 22107:B:2: two-handed, Player 2's deck holds 2 cards and X is 3. The \"Discard\" dial warns critical and names Player 2's deck; the seat mark \"P2 · 2\" is critical and Player 1's is not.",
    layout: { stage: "22106", side: "B", phase: "Quest", seats: 2, deckOf: [...Array.from({ length: 30 }, () => ({ code: "filler", seat: 0 })), ...Array.from({ length: 2 }, () => ({ code: "filler", seat: 1 }))], staging: ["22092"] },
  },
  {
    name: "tunnels-and-patrol",
    note: "22092:A:3, 22099:A:2: solo, The Tunnels of Torech Gorgor holds 2 resources against the 3 that let progress in (\"Tunnels\", a goal dial) and 3 of the 5 progress the Patrol allows on the main quest this round are placed (\"Cap\"). The seat mark says \"Deck\" and the count.",
    layout: { stage: "22107", side: "B", phase: "Quest", seats: 1, deckOf: DECK(20), progressPlaced: 3, staging: [{ code: "22092", resources: 2 }, "22099"] },
  },
  {
    name: "deeps-count",
    note: "22101:A:1: two-handed, 3 cards lie facedown under Hideous Deeps (2 of Player 1's deck, 1 of Player 2's). The \"Deeps\" dial counts them and its note says whose; the Player 1 seat mark note says 2 of its cards lie there.",
    layout: { stage: "22106", side: "B", phase: "Quest", seats: 2, deckOf: DECK(25), staging: ["22101"], under: [{ code: "filler", to: "22101", owner: 0 }, { code: "filler", to: "22101", owner: 0 }, { code: "filler", to: "22101", owner: 1 }] },
  },
];
