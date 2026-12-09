// Rules: rr.the-word-choose, rr.first-player (data/rules/entries.json). The words of every choice the player cards of Mustering of the Rohirrim (305144 to 305154; fan-made) can open: each Pick and each branch of a Choose is
// worded by the function the sheet calls and judged as the scenario words test judges it (test/harness/words-judge.ts: the sentence names the number, the side and whose deck; no bare "Choose a player."
// and no fallback sentence). `WORDS_DUMP=motr-player` prints every sentence.
import { afterAll, describe, expect, it } from "vitest";

import type { ReduceContext } from "../../rules/interpret/interpret.ts";
import { scenarioDefinition } from "../../catalog/scenario-data.ts";
import { EFFECTS } from "../../effects/index.ts";
import { blankScenario } from "../../rules/core/state.ts";
import { loadCards } from "../../../scripts/data/load-cards.ts";
import { loadAnyScenario, loadCampaigns } from "../../../scripts/data/load-scenarios.ts";
import { judgeRecords } from "../../../test/harness/words-judge.ts";

import type { ChoiceNames } from "./choice.ts";

const CODES = new Set(Array.from({ length: 11 }, (_, index) => String(305144 + index)));
const cards = new Map(loadCards().map((card) => [card.code, card]));
const names: ChoiceNames = { card: (key) => cards.get(key)?.name ?? key, code: (code) => cards.get(code)?.name ?? code };
const scenario = loadAnyScenario("the-glittering-caves");
const campaign = loadCampaigns().find((one) => one.scenarios.includes("the-glittering-caves")) ?? loadCampaigns()[0]!;
const game = blankScenario({ seatCount: 2, seed: 1, definition: scenarioDefinition(scenario, campaign, EFFECTS) });
const ctx: ReduceContext = { effects: EFFECTS, cards: new Map() };
const records = EFFECTS.filter((effect) => CODES.has(effect.cardCode));
const lines: string[] = [];

afterAll(() => {
  if (process.env.WORDS_DUMP === "motr-player") process.stdout.write(`\nmotr-player\n${[...new Set(lines)].join("\n")}\n`);
});

describe("the words of the Mustering of the Rohirrim player cards", () => {
  const judged = judgeRecords({ game, ctx, names }, records, lines);

  it("names the number, the side and whose deck in every pick", () => {
    expect(judged.picks).toEqual([]);
  });

  it("names every branch of every Choose in a sentence of its own", () => {
    expect(judged.branches).toEqual([]);
  });

  // The sentence the player sees for each pick and branch of the eleven cards (src/play/words/choice.ts, deck.ts, eorl.ts).
  it("words each pick and branch in the sentence that names its result", () => {
    const sentences = new Set(lines);
    for (const expected of [
      "305144:response:1 @0 Pick: Add / Choose a hero to add 1 resource to.",
      "305144:action:1 @0 Pick: Give / Choose a player who is not the first player and was not chosen before to take control of the first player token.",
      "305145:triggered:2 @0 front: Enter play on side A (Lore): lowers staging Threat",
      "305145:triggered:2 @0 back: Enter play on side B (Tactics): no Restricted",
      "305145:response:2 @0 Pick: Assign / Choose a Beorning character you control to take 1 damage.",
      "305147:action:1 @0 Pick: Exhaust / Choose a ready Scout character you control to exhaust.",
      "305147:action:1 @3.move.0 Pick: Attach / Choose a location other than the one this card is attached to, to attach this card to.",
      "305147:action:1 @3 move: Choose a location, then attach this card to that card",
      "305147:action:1 @3 stay: Do nothing",
      "305149:response:1 @1.add.1 Pick: Add / Choose a card discarded by this effect to add to your hand.",
      "305149:response:1 @1 keep: Do nothing",
      "305150:action:1 @0 Pick: Put into play / Choose a Beorning ally in your discard pile to put into play.",
      "305154:action:1 @1 TakeAttachmentFromCollection: Search / Choose an attachment from your collection. If no copy of it was in your deck during setup, it is added to your hand; if one was, nothing is added.",
      "305151:response:1 @0 Pick: Add / Choose a Beorning hero to gain 1 resource for each damage on the ally that left play, at most its hit points.",
    ]) expect(sentences, expected).toContain(expected);
  });
});
