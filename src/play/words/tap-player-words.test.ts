// Rules: rr.the-word-choose, rr.first-player (data/rules/entries.json). The words of every choice the player cards of The Aldburg Plot (301001 to 301011) can open: each Pick and each branch of a Choose is
// worded by the function the sheet calls and judged as the scenario words test judges it (test/harness/words-judge.ts: the sentence names the number, the side and whose deck; no bare "Choose a player."
// and no fallback sentence). `WORDS_DUMP=tap-player` prints every sentence.
import { afterAll, describe, expect, it } from "vitest";

import type { ReduceContext } from "../../rules/interpret/interpret.ts";
import { scenarioDefinition } from "../../catalog/scenario-data.ts";
import { EFFECTS } from "../../effects/index.ts";
import { blankScenario } from "../../rules/core/state.ts";
import { loadCards } from "../../../scripts/data/load-cards.ts";
import { loadAnyScenario, loadCampaigns } from "../../../scripts/data/load-scenarios.ts";
import { walk } from "../../../test/harness/record-walk.ts";
import { judgeBranch, judgePick } from "../../../test/harness/words-judge.ts";

import type { ChoiceNames } from "./choice.ts";

const CODES = new Set(Array.from({ length: 11 }, (_, index) => String(301001 + index)));
const cards = new Map(loadCards().map((card) => [card.code, card]));
const names: ChoiceNames = { card: (key) => cards.get(key)?.name ?? key, code: (code) => cards.get(code)?.name ?? code };
const scenario = loadAnyScenario("the-aldburg-plot");
const campaign = loadCampaigns().find((one) => one.scenarios.includes("the-aldburg-plot")) ?? loadCampaigns()[0]!;
const game = blankScenario({ seatCount: 2, seed: 1, definition: scenarioDefinition(scenario, campaign, EFFECTS) });
const ctx: ReduceContext = { effects: EFFECTS, cards: new Map() };
const records = EFFECTS.filter((effect) => CODES.has(effect.cardCode));
const lines: string[] = [];

afterAll(() => {
  if (process.env.WORDS_DUMP === "tap-player") process.stdout.write(`\ntap-player\n${[...new Set(lines)].join("\n")}\n`);
});

describe("the words of the Aldburg Plot player cards", () => {
  it("names the number, the side and whose deck in every pick", () => {
    const problems: string[] = [];
    for (const effect of records) {
      walk(effect.instructions, (instruction, next, after, path) => {
        const verdict = judgePick({ game, ctx, names }, effect, instruction, next, after, path);
        if (!verdict) return;
        lines.push(verdict.line);
        if (verdict.problem !== null) problems.push(`${verdict.key}: ${verdict.problem}`);
      });
    }
    expect(problems).toEqual([]);
  });

  it("names every branch of every Choose in a sentence of its own", () => {
    const problems: string[] = [];
    for (const effect of records) {
      walk(effect.instructions, (instruction, _next, _after, path) => {
        if (instruction.verb !== "Choose") return;
        for (const option of instruction.options) {
          const verdict = judgeBranch({ game, ctx, names }, effect, instruction, option.id, path);
          lines.push(verdict.line);
          if (verdict.problem !== null) problems.push(`${verdict.key}: ${verdict.problem}`);
        }
      });
    }
    expect(problems).toEqual([]);
  });

  // The sentence the player sees for each pick of the 11 cards that the generic reading leaves vague (src/play/words/eorl.ts, eorlPickSentence).
  it("words each pick and branch of the eleven cards in the sentence that names its result", () => {
    const sentences = new Set(lines);
    for (const expected of [
      "301002:action:1 @0 Pick: Travel / Choose a location in the staging area to travel to as a second active location.",
      "301003:action:1 @0 Pick: Ready / Choose another Hobbit ally you control to ready.",
      "301005:response:1 @0.hand.0 Pick: Put into play / Choose a copy of the ally that left play to put into play.",
      "301005:response:1 @0.discard.0 Pick: Put into play / Choose a copy of the ally that left play to put into play.",
      "301008:action:1 @0 Pick: Reduce / Choose a non-unique enemy to reduce one attribute of to 0 until the end of the phase.",
      "301011:response:1 @1 Pick: Add / Choose a Scout hero you control to add 1 resource to.",
      "301005:response:1 @0 hand: Put the copy from your hand into play",
      "301005:response:1 @0 discard: Put the copy from your discard pile into play",
      "301004:action:1 @1 threat: Lower your threat by 2",
      "301004:action:1 @1 secrecy: The next card you play this phase gains Secrecy 1",
      "301008:action:1 @1 attack: Reduce the chosen card's attack to 0 until the end of the phase",
    ]) expect(sentences, expected).toContain(expected);
  });
});
