// Rules: rr.the-word-choose, rr.first-player (data/rules/entries.json). The words of every choice the player cards of The Gap of Rohan (303071 to 303083; fan-made) can open: each Pick and each branch of a Choose is
// worded by the function the sheet calls and judged as the scenario words test judges it (test/harness/words-judge.ts: the sentence names the number, the side and whose deck; no bare "Choose a player."
// and no fallback sentence). `WORDS_DUMP=tgor-player` prints every sentence.
import { afterAll, describe, expect, it } from "vitest";

import type { Instruction } from "../../catalog/boundary.ts";
import type { ReduceContext } from "../../rules/interpret/interpret.ts";
import { scenarioDefinition } from "../../catalog/scenario-data.ts";
import { EFFECTS } from "../../effects/index.ts";
import { blankScenario, type ScenarioState } from "../../rules/core/state.ts";
import { loadCards } from "../../../scripts/data/load-cards.ts";
import { loadAnyScenario, loadCampaigns } from "../../../scripts/data/load-scenarios.ts";
import { judgeRecords } from "../../../test/harness/words-judge.ts";

import type { ChoiceNames } from "./choice.ts";
import { branchWords } from "./choice.ts";

const CODES = new Set(Array.from({ length: 13 }, (_, index) => String(303071 + index)));
const cards = new Map(loadCards().map((card) => [card.code, card]));
const names: ChoiceNames = { card: (key) => cards.get(key)?.name ?? key, code: (code) => cards.get(code)?.name ?? code };
const scenario = loadAnyScenario("the-gap-of-rohan");
const campaign = loadCampaigns().find((one) => one.scenarios.includes("the-gap-of-rohan")) ?? loadCampaigns()[0]!;
const game = blankScenario({ seatCount: 2, seed: 1, definition: scenarioDefinition(scenario, campaign, EFFECTS) });
const ctx: ReduceContext = { effects: EFFECTS, cards: new Map() };
type ChooseRecord = Extract<Instruction, { verb: "Choose" }>;
// The first Choose of a record's instructions, at any depth.
function findChoose(instructions: readonly Instruction[]): ChooseRecord | undefined {
  for (const instruction of instructions) {
    if (instruction.verb === "Choose") return instruction;
    const inner = "instructions" in instruction && Array.isArray(instruction.instructions) ? findChoose(instruction.instructions as Instruction[]) : undefined;
    if (inner) return inner;
  }
  return undefined;
}
const records = EFFECTS.filter((effect) => CODES.has(effect.cardCode));
const lines: string[] = [];

afterAll(() => {
  if (process.env.WORDS_DUMP === "tgor-player") process.stdout.write(`\ntgor-player\n${[...new Set(lines)].join("\n")}\n`);
});

describe("the words of the The Gap of Rohan player cards", () => {
  const judged = judgeRecords({ game, ctx, names }, records, lines);

  it("names the number, the side and whose deck in every pick", () => {
    expect(judged.picks).toEqual([]);
  });

  it("names every branch of every Choose in a sentence of its own", () => {
    expect(judged.branches).toEqual([]);
  });

  // The sentence the player sees for each pick and branch of the thirteen cards (src/play/words/choice.ts, pickWords; src/play/words/bree.ts).
  it("words each pick and branch in the sentence that names its result", () => {
    const sentences = new Set(lines);
    for (const expected of [
      "303072:action:1 @1 Pick: Ready / Choose a Bree character to ready.",
      "303074:response:1 @0 Pick: Take / Choose a Mount or Pony card from your deck to add to your hand.",
      "303076:action:1 @1 Pick: Put / Choose an Item attachment from your discard pile to put on top of your deck.",
      "303081:response:1 @1.0 spend: Pay 1 resource from the damaged hero to lower your threat by 3",
      "303081:response:1 @1.0 decline: Do nothing",
    ]) expect(sentences, expected).toContain(expected);
  });

  // The hero the attack damaged is the other card of the effect that runs after the attack: its row names it.
  it("names the hero that pays in A Stout Heart's row", () => {
    const stout = EFFECTS.find((effect) => effect.id === "303081:response:1");
    const choose = findChoose(stout?.instructions ?? []);
    const table = { ...game, cards: { h1: { id: "h1" } }, stack: [{ id: "f0", frame: "effect", step: 0, data: { kind: "effect", other: "h1", picked: [], queue: [] } }] } as unknown as ScenarioState;
    expect(branchWords(choose as never, "spend", table, { card: (id) => (id === "h1" ? "Harry Goatleaf" : id), code: (code) => code }, null)).toBe("Pay 1 resource from Harry Goatleaf to lower your threat by 3");
  });

  // The generic Pick words (choice.ts) the cards of other boxes share with The Gap of Rohan: each is checked on the sentence it words (a filter that names a trait, a kind or a pile).
  it("words the shared picks of the older cards in the sentence that names their filter", () => {
    const sentences: string[] = [];
    judgeRecords({ game, ctx, names }, EFFECTS.filter((effect) => ["03011", "05008", "08146", "10030", "10146", "12036", "17001", "22141", "06141", "17010", "302045"].includes(effect.cardCode)), sentences);
    const said = (id: string) => sentences.filter((line) => line.startsWith(`${id} @`)).join("\n");
    expect(said("03011:action:1")).toContain("Choose a Dwarf character to ready.");
    expect(said("05008:action:1")).toContain("Choose a Gondor character to ready.");
    expect(said("08146:action:1")).toContain("Choose an Ent character to ready.");
    expect(said("10030:triggered:1")).toContain("Choose a Dúnedain character to ready.");
    expect(said("10146:action:1")).toContain("Choose a Noldor character to ready.");
    expect(said("12036:action:1")).toContain("Choose a questing Hobbit character to ready.");
    expect(said("17001:action:1")).toContain("Choose a Harad character to ready.");
    expect(said("22141:action:1")).toContain("Choose a Woodman character to ready.");
    // A card that shuffles instead of putting on top keeps its own words; the Creature ally Roving Herbmaster takes keeps the eorl words.
    expect(said("06141:response:1")).not.toContain("on top of your deck");
    expect(said("17010:action:1")).not.toContain("on top of your deck");
    expect(said("302045:response:1")).toContain("Choose a Creature ally from your deck to add to your hand.");
  });
});
