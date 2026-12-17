import type { ScreenMoment } from "../../harness/screens.ts";

// The table moments the screen review shoots (`pnpm browser shot --moment the-scouring-of-the-shire --landscape`; test/harness/screens.ts): one for each new widget of The Scouring of the Shire's table, a layout (the same JSON `pnpm game scene` takes) and a note that says
// which printed line or widget it shows. `scripts/browser/scene.test.ts` builds each one in Node and fails when a layout no longer builds.
// The pill "1 captured" of The Lockholes (500027:A:2) has no moment: a layout cannot place a captured ally, so the pill is checked by src/play/scenarios/the-scouring-of-the-shire-table.test.ts.
const SARUMAN = "500007";
const ROUSED_HOBBITS = "500016";
const FEATHER_CAPPED_SHIRRIFF = "500023";

export const screens: ScreenMoment[] = [
  { name: "sharkey-deck", layout: { stage: "500001", piles: { sharkeyDeck: ["500010", "500011", "500012", "500013", "500014"] }, setAside: [SARUMAN] }, note: "500001:A:1: the Sharkey deck of 5 cards is a second pile beside the encounter deck, with no discard pile (a revealed Sharkey card goes to its bottom). Saruman lies set aside, so the top bar's \"Saruman\" dial reads 0." },
  { name: "saruman-in-play", layout: { stage: "500004", staging: [{ code: SARUMAN, resources: 4 }], piles: { sharkeyDeck: ["500010", "500011", "500012", "500013", "500014"] } }, note: "500007:A:2: Saruman in the staging area holds 4 resource tokens; the \"Saruman\" dial reads 4 and its words say he is in play. A tap on it shows Saruman." },
  { name: "very-last-stroke-cap", layout: { stage: "500005", progress: 3, staging: [{ code: SARUMAN, resources: 3 }, "500015"] }, note: "500005:B:1: The Very Last Stroke with 3 progress against the 3 tokens on Saruman: the dial reads \"Cap\" 3 of 3 and warns near the cap, as no more progress can be placed." },
  { name: "very-last-stroke-open", layout: { stage: "500005", progress: 1, seats: 2, staging: [{ code: SARUMAN, resources: 5 }, "500015"] }, note: "Two-handed on the same stage: 1 progress against 5 tokens; the \"Cap\" dial reads 1 of 5 with no warning." },
  { name: "roused-hobbits", layout: { engaged: [FEATHER_CAPPED_SHIRRIFF], attached: [{ code: ROUSED_HOBBITS, to: FEATHER_CAPPED_SHIRRIFF, encounter: true, side: "B" }] }, note: "500016:B:1: Roused Hobbits on side B attached to a Feather-capped Shirriff the player controls: it is an ally (Willpower equal to its Threat), and the attachment strip names Roused Hobbits." },
];
