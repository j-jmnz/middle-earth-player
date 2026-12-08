// Rules: rr.the-word-choose, rr.first-player (data/rules/entries.json). The words of every choice the player cards of Fire on the Eastemnet (302038 to 302051; fan-made) can open: each Pick and each branch of a Choose is
// worded by the function the sheet calls and judged as the scenario words test judges it (test/harness/words-judge.ts: the sentence names the number, the side and whose deck; no bare "Choose a player."
// and no fallback sentence). `WORDS_DUMP=fote-player` prints every sentence.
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

const CODES = new Set(Array.from({ length: 14 }, (_, index) => String(302038 + index)));
const cards = new Map(loadCards().map((card) => [card.code, card]));
const names: ChoiceNames = { card: (key) => cards.get(key)?.name ?? key, code: (code) => cards.get(code)?.name ?? code };
const scenario = loadAnyScenario("fire-on-the-eastemnet");
const campaign = loadCampaigns().find((one) => one.scenarios.includes("fire-on-the-eastemnet")) ?? loadCampaigns()[0]!;
const game = blankScenario({ seatCount: 2, seed: 1, definition: scenarioDefinition(scenario, campaign, EFFECTS) });
const ctx: ReduceContext = { effects: EFFECTS, cards: new Map() };
const records = EFFECTS.filter((effect) => CODES.has(effect.cardCode));
const lines: string[] = [];

afterAll(() => {
  if (process.env.WORDS_DUMP === "fote-player") process.stdout.write(`\nfote-player\n${[...new Set(lines)].join("\n")}\n`);
});

describe("the words of the Fire on the Eastemnet player cards", () => {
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

  // The sentence the player sees for each pick and branch of the fourteen cards (src/play/words/eorl.ts, eorlPickSentence).
  it("words each pick and branch in the sentence that names its result", () => {
    const sentences = new Set(lines);
    for (const expected of [
      "302038:response:1 @0 Pick: Add / Choose a hero of the player whose ally entered play to add 1 resource to.",
      "302040:response:1 @0 Pick: Boost / Choose an Eagle or Noble hero you control to give 1 willpower until the end of the round.",
      "302040:response:2 @0 Pick: Give / Choose another player to give control of this card to.",
      "302044:response:1 @0 Pick: Heal / Choose a character you control to heal 1 damage from.",
      "302045:response:1 @0 Pick: Take / Choose a Creature ally from your deck to add to your hand.",
      "302049:action:1 @0.0 Pick: Return / Choose an Eagle ally you own to return to your hand, then put into play.",
      "302050:action:1 @0 Pick: Choose / Choose an Eagle ally you own to discard, or to give to another player.",
      "302050:action:1 @1.give.0 Pick: Give / Choose a player other than its controller to give control of the ally to.",
      "302039:action:1 @1 commit: Exhaust the chosen card, then commit it to the quest",
      "302044:response:1 @2 keep: Do nothing",
      "302050:action:1 @1 discard: Discard it, then add 1 resource to the attached hero's pool",
    ]) expect(sentences, expected).toContain(expected);
  });
});
