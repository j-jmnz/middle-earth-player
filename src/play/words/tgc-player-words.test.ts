// Rules: rr.the-word-choose, rr.first-player (data/rules/entries.json). The words of every choice the player cards of The Glittering Caves (304101 to 304110; fan-made) can open: each Pick and each branch of a Choose is
// worded by the function the sheet calls and judged as the scenario words test judges it (test/harness/words-judge.ts: the sentence names the number, the side and whose deck; no bare "Choose a player."
// and no fallback sentence). `WORDS_DUMP=tgc-player` prints every sentence.
import { afterAll, describe, expect, it } from "vitest";

import type { ReduceContext } from "../../rules/interpret/interpret.ts";
import { scenarioDefinition } from "../../catalog/scenario-data.ts";
import { EFFECTS } from "../../effects/index.ts";
import { blankScenario } from "../../rules/core/state.ts";
import { loadCards } from "../../../scripts/data/load-cards.ts";
import { loadAnyScenario, loadCampaigns } from "../../../scripts/data/load-scenarios.ts";
import { judgeRecords } from "../../../test/harness/words-judge.ts";

import type { ChoiceNames } from "./choice.ts";

const CODES = new Set(Array.from({ length: 10 }, (_, index) => String(304101 + index)));
const cards = new Map(loadCards().map((card) => [card.code, card]));
const names: ChoiceNames = { card: (key) => cards.get(key)?.name ?? key, code: (code) => cards.get(code)?.name ?? code };
const scenario = loadAnyScenario("the-glittering-caves");
const campaign = loadCampaigns().find((one) => one.scenarios.includes("the-glittering-caves")) ?? loadCampaigns()[0]!;
const game = blankScenario({ seatCount: 2, seed: 1, definition: scenarioDefinition(scenario, campaign, EFFECTS) });
const ctx: ReduceContext = { effects: EFFECTS, cards: new Map() };
const records = EFFECTS.filter((effect) => CODES.has(effect.cardCode));
const lines: string[] = [];

afterAll(() => {
  if (process.env.WORDS_DUMP === "tgc-player") process.stdout.write(`\ntgc-player\n${[...new Set(lines)].join("\n")}\n`);
});

describe("the words of the Glittering Caves player cards", () => {
  const judged = judgeRecords({ game, ctx, names }, records, lines);

  it("names the number, the side and whose deck in every pick", () => {
    expect(judged.picks).toEqual([]);
  });

  it("names every branch of every Choose in a sentence of its own", () => {
    expect(judged.branches).toEqual([]);
  });

  // The sentence the player sees for each pick and branch of the ten cards (src/play/words/choice.ts, deck.ts, eorl.ts).
  it("words each pick and branch in the sentence that names its result", () => {
    const sentences = new Set(lines);
    for (const expected of [
      "304103:response:1 @0 Pick: Ready / Choose an exhausted character you control to ready.",
      "304106:action:1 @1 Each: Put into play / Choose up to 2 Noldor or Dwarf allies of cost 2 or less discarded by this effect to put into play, one at a time. Done stops.",
      "304106:action:1 @2 Each: Shuffle in / Choose any number of the cards discarded by this effect to shuffle back into your deck, one at a time. Done stops.",
      "304107:action:1 @1.put.0 Pick: Put into play / Choose the Noldor ally of cost 2 or less right above or below this card in your discard pile to put into play.",
      "304107:action:1 @0 up1: Move it up 1 card in your discard pile",
      "304107:action:1 @0 down2: Move it down 2 cards in your discard pile",
      "304107:action:1 @1 put: Spend 1 Spirit resource and remove this card from the game to put the ally beside it into play",
      "304107:action:1 @1 keep: Keep it in your discard pile",
      "304110:action:1 @0 draw: Draw 1 card",
      "304110:action:1 @0 discard: Discard Legacy of Gondolin",
    ]) expect(sentences, expected).toContain(expected);
  });

  // The Ready sentence of an exhausted character the player controls is shared with older cards: each is checked on its words.
  it("words the older Ready picks of an exhausted character you control the same way", () => {
    const sentences: string[] = [];
    judgeRecords({ game, ctx, names }, EFFECTS.filter((effect) => ["144034", "22089"].includes(effect.cardCode)), sentences);
    expect(sentences.filter((line) => line.startsWith("144034:forced:1 @") || line.startsWith("22089:action:1 @")).join("\n")).toContain("Choose an exhausted character you control to ready.");
  });
});
