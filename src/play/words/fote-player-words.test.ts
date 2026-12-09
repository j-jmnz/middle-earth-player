// Rules: rr.the-word-choose, rr.first-player (data/rules/entries.json). The words of every choice the player cards of Fire on the Eastemnet (302038 to 302051; fan-made) can open: each Pick and each branch of a Choose is
// worded by the function the sheet calls and judged as the scenario words test judges it (test/harness/words-judge.ts: the sentence names the number, the side and whose deck; no bare "Choose a player."
// and no fallback sentence). `WORDS_DUMP=fote-player` prints every sentence.
import { afterAll, describe, expect, it } from "vitest";

import type { Instruction } from "../../catalog/boundary.ts";
import type { ReduceContext } from "../../rules/interpret/interpret.ts";
import { scenarioDefinition } from "../../catalog/scenario-data.ts";
import { EFFECTS } from "../../effects/index.ts";
import { blankScenario } from "../../rules/core/state.ts";
import { spawn } from "../../rules/core/zones.ts";
import { loadCards } from "../../../scripts/data/load-cards.ts";
import { loadAnyScenario, loadCampaigns } from "../../../scripts/data/load-scenarios.ts";
import { judgeRecords } from "../../../test/harness/words-judge.ts";

import type { ChoiceNames } from "./choice.ts";
import { eorlBranchWords } from "./eorl.ts";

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
  const judged = judgeRecords({ game, ctx, names }, records, lines);

  it("names the number, the side and whose deck in every pick", () => {
    expect(judged.picks).toEqual([]);
  });

  it("names every branch of every Choose in a sentence of its own", () => {
    expect(judged.branches).toEqual([]);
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
      "302039:action:1 @0 PlayFromHand: Play / Choose an Eagle ally to play from your hand.",
      "302039:action:1 @1.damage.1 Pick: Assign / Choose an enemy in the staging area to take 1 damage.",
      "302039:action:1 @1 commit: Exhaust the chosen card, then commit it to the quest",
      "302042:response:1 @0 Pick: Ready / Choose an ally you control to ready.",
      "302043:action:1 @0 Pick: Place / Choose a location to place 1 progress on and give it the Forest trait until the end of the round.",
      "302044:response:1 @2 keep: Keep control of Roving Herbmaster",
      "302039:action:1 @1 decline: Keep the ally ready",
      "302050:action:1 @1 discard: Discard it, then add 1 resource to the attached hero's pool",
    ]) expect(sentences, expected).toContain(expected);
  });

  // The give-control sentence of eorlPickSentence names the card the verb gives: the other cards that pick a player for ChangeControl keep their own words.
  it("words the pick of a player for another card's ChangeControl for the card it gives", () => {
    const sentences: string[] = [];
    const other = EFFECTS.filter((effect) => ["04033", "08006", "132010"].includes(effect.cardCode));
    judgeRecords({ game, ctx, names }, other, sentences);
    const pick = (id: string) => sentences.find((line) => line.startsWith(`${id} @`) && line.includes("Pick") && /player/i.test(line) && !line.includes("hero you"));
    // 04033 and 08006 give their own card; 132010 gives the hero its first pick chose.
    expect(pick("04033:action:1")).toContain("Choose another player to give control of this card to.");
    expect(pick("08006:action:1")).toContain("Choose another player to give control of this card to.");
    expect(sentences.filter((line) => line.startsWith("132010:action:1 @1")).join("\n")).not.toContain("give control of this card");
  });

  // Guided by Fate (302051:A:2) opens its own Choose when a set-aside card would be shuffled in: the two answers are worded here, not by a record, and name the card.
  it("words the two answers of Guided by Fate's shuffle", () => {
    const shuffle = { verb: "ShuffleSetAsideIntoEncounterDeck", code: "302038" } as const;
    const choose: Extract<Instruction, { verb: "Choose" }> = { verb: "Choose", who: "actor", options: [{ id: "top", instructions: [{ ...shuffle, into: "top" }] }, { id: "deck", instructions: [{ ...shuffle, into: "deck" }] }] };
    // The number is the one the card in play gives (its record's), as the table holds it while the question is asked.
    const fate = spawn(game, "302051", { zone: "play", seat: 0 });
    const asking = { ...fate.state, modifiers: [...fate.state.modifiers, { instanceId: fate.id, sourceId: fate.id, stat: "shufflesIntoTop" as const, amount: 5, until: "whileSourceInPlay" as const }], window: { kind: "choose" as const, seat: 0, options: ["top", "deck"] } };
    expect(eorlBranchWords(choose, "top", asking as never, names.card, names.code)).toBe("Shuffle Alagos into the top 5 cards of the encounter deck (Guided by Fate)");
    expect(eorlBranchWords(choose, "deck", asking as never, names.card, names.code)).toBe("Shuffle Alagos into the whole encounter deck");
  });
});
