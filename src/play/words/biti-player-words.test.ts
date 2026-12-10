// Rules: rr.the-word-choose, rr.first-player (data/rules/entries.json). The words of every choice the player cards of The Blood in the Isen (306182 to 306191; fan-made) can open: each Pick and each branch of a Choose is
// worded by the function the sheet calls and judged as the scenario words test judges it (test/harness/words-judge.ts: the sentence names the number, the side and whose deck; no bare "Choose a player."
// and no fallback sentence). `WORDS_DUMP=biti-player` prints every sentence.
import { afterAll, describe, expect, it } from "vitest";

import type { ReduceContext } from "../../rules/interpret/interpret.ts";
import { scenarioDefinition } from "../../catalog/scenario-data.ts";
import { EFFECTS } from "../../effects/index.ts";
import { blankScenario } from "../../rules/core/state.ts";
import { loadCards } from "../../../scripts/data/load-cards.ts";
import { loadAnyScenario, loadCampaigns } from "../../../scripts/data/load-scenarios.ts";
import { judgeRecords } from "../../../test/harness/words-judge.ts";

import type { ChoiceNames } from "./choice.ts";

const CODES = new Set(Array.from({ length: 10 }, (_, index) => String(306182 + index)));
const cards = new Map(loadCards().map((card) => [card.code, card]));
const names: ChoiceNames = { card: (key) => cards.get(key)?.name ?? key, code: (code) => cards.get(code)?.name ?? code };
const scenario = loadAnyScenario("the-glittering-caves");
const campaign = loadCampaigns().find((one) => one.scenarios.includes("the-glittering-caves")) ?? loadCampaigns()[0]!;
const game = blankScenario({ seatCount: 2, seed: 1, definition: scenarioDefinition(scenario, campaign, EFFECTS) });
const ctx: ReduceContext = { effects: EFFECTS, cards: new Map() };
const records = EFFECTS.filter((effect) => CODES.has(effect.cardCode));
const lines: string[] = [];

afterAll(() => {
  if (process.env.WORDS_DUMP === "biti-player") process.stdout.write(`\nbiti-player\n${[...new Set(lines)].join("\n")}\n`);
});

describe("the words of the Blood in the Isen player cards", () => {
  const judged = judgeRecords({ game, ctx, names }, records, lines);

  it("names the number, the side and whose deck in every pick", () => {
    expect(judged.picks).toEqual([]);
  });

  it("names every branch of every Choose in a sentence of its own", () => {
    expect(judged.branches).toEqual([]);
  });

  // The sentence the player sees for each pick and branch of the ten cards (src/play/words/choice.ts, eorl.ts).
  it("words each pick and branch in the sentence that names its result", () => {
    const sentences = new Set(lines);
    for (const expected of [
      "306182:setup:1 @0 give: Lose 2 Willpower; up to 2 other Dúnedain heroes gain 2",
      "306182:action:1 @0 Pick: Choose / Choose an enemy with a facedown shadow card to turn that card faceup.",
      "306182:action:1 @2 dealAndDraw: Deal it another shadow card, then draw 1 card",
      "306185:action:1 @0 Pick: Choose / Choose a defending ally that shares a Trait with the hero this card is attached to.",
      "306186:action:1 @0 Pick: Choose / Choose a questing ally that shares a Trait with the hero this card is attached to.",
      "306189:action:1 @0 Pick: Choose / Choose an attacking ally that shares a Trait with the hero this card is attached to.",
      "306186:action:1 @1 readyHeal: Ready it, then heal 1 damage on it",
    ]) expect(sentences, expected).toContain(expected);
  });
});
