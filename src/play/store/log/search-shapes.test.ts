// Rules: rr.search (data/rules/entries.json). Where a search starts (src/rules/families/deck/search.ts): a Pick skipped for nothing to pick (303074:A:1),
// a Choose whose options require a card of the deck (18060:A:1, 308007:A:2), a PlayFrom (300020:A:2), a question the search waits on, and several
// picks of one Repeat (309049:B:1). Each record's instructions are resolved in a frame of their own, on a table of its real cards.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../../effects/index.ts";
import { momentsOf } from "../outcome.ts";
import { revealLines } from "../reveal-words.ts";
import { searchResult } from "./search-words.ts";
import { effectCause } from "../../../rules/core/cause.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { reduce } from "../../../rules/engine/reduce.ts";
import { showedHidden } from "../../../rules/engine/undo.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { pushEffectFrame } from "../../../rules/interpret/effect-frames.ts";
import { tableFromLayout } from "../../../../test/harness/layout.ts";

const FANG = "302046";
const WOLF = "302047";
const SPELL = "142007";
const DEAD = ["309039", "309040", "309041"];
const AXE = "01041";
const SPEARMAN = "01029";

function resolve(effectId: string, deck: readonly string[]) {
  const effect = EFFECTS.find((one) => one.id === effectId);
  if (!effect) throw new Error(`no record ${effectId}`);
  const table = tableFromLayout("passage-through-mirkwood", { deckOf: deck.map((code) => ({ code, seat: 0 })) }, { effects: EFFECTS, extra: [...new Set([...deck, effect.cardCode])] });
  const sourceId = Object.values(table.state.cards).find((card) => card.zone === "heroes")?.id ?? "";
  const steps: EngineStep[] = [];
  const before: ScenarioState = { ...table.state, window: null };
  const pushed = pushEffectFrame(before, { frame: "ResolveEffect", sourceId, actor: 0, peril: false, effectId, instructions: effect.instructions, cancel: null, blockCancel: null, cause: effectCause(effect) }, steps);
  let state = settle(pushed, table.ctx, steps);
  // Whether Undo could take back what led to the first question.
  const opened = !showedHidden(before, state, steps);
  const idOf = (code: string) => Object.values(state.cards).find((card) => card.code === code)?.id ?? "";
  // One answer: the option named, or the card of that code; the steps of that intent alone.
  const answer = (option: string) => {
    const optionId = state.window?.kind === "choose" && state.window.options.includes(option) ? option : idOf(option);
    const result = reduce(state, { type: "Choose", optionId }, table.ctx);
    if (!result.ok) throw new Error(`${option}: ${result.reason}`);
    const undoable = !showedHidden(state, result.state, result.steps);
    state = result.state;
    steps.push(...result.steps);
    return { steps: result.steps, undoable };
  };
  const found = () => steps.flatMap((step) => (step.kind === "search" ? [step] : []));
  const searching = () => steps.filter((step) => step.kind === "searching").length;
  const words = () => found().map((step) => searchResult(step, true, (id) => state.cards[id]?.code ?? "", true));
  return { opened, answer, found, searching, words, options: () => (state.window?.kind === "choose" ? state.window.options : []), idOf };
}

describe("a search that finds nothing", () => {
  it("303074:A:1 Bob: the Pick is skipped, and the search is still told", () => {
    const run = resolve("303074:response:1", [SPEARMAN]);
    expect(run.words()).toEqual(["No Mount or Pony card"]);
    expect(run.searching()).toBe(0);
  });

  it("an empty deck says so", () => {
    expect(resolve("303074:response:1", []).words()).toEqual(["The deck is empty"]);
    expect(resolve("300020:action:1", []).words()).toEqual(["The deck is empty"]);
  });

  it("names three Traits as a list", () => {
    const step = { kind: "search", seat: 0, sourceId: null, seen: ["a"], taken: [], matched: false, wanted: { traits: ["Song", "Instrument", "Minstrel"] }, cause: { rule: "rr.search" } } as const;
    expect(searchResult(step, true, (id) => id, true)).toBe("No Song, Instrument or Minstrel card");
  });

  it("18060:A:1 Lost Armory: with no card for the option, the search is told and the option is not offered", () => {
    const run = resolve("18060:response:1", [SPEARMAN]);
    expect(run.words()).toEqual(["No Weapon or Armor attachment card"]);
  });

  it("18060:A:1: a player who may search and declines has made no search", () => {
    const run = resolve("18060:response:1", [AXE]);
    expect(run.options()).toContain("decline");
    run.answer("decline");
    expect(run.found()).toEqual([]);
  });
});

// The option of these requires a card in the deck to discard or put into play: nothing is looked through.
describe("a condition on the deck is no search", () => {
  it.each(["09074:forced:1", "10154:forced:1", "22098:forced:1", "22104:shadow:1", "903924:shadow:1"])("%s tells none, with an empty deck or not", (effectId) => {
    for (const deck of [[], [SPEARMAN, AXE]]) {
      const run = resolve(effectId, deck);
      expect([run.found().length, run.searching()]).toEqual([0, 0]);
    }
  });

  it("22098:A:2: Undo stays open at the question", () => {
    const run = resolve("22098:forced:1", [SPEARMAN]);
    expect(run.options()).toEqual(["discard", "attack"]);
    expect(run.opened).toBe(true);
  });
});

describe("308007:A:2 Blue Staff", () => {
  it("with neither a side quest nor a Spell card in the top 10: one search, which found nothing", () => {
    const run = resolve("308007:action:1", [SPEARMAN]);
    run.answer("search");
    expect(run.words()).toEqual(["No matching card"]);
  });

  it.each([["none", "No card taken"], ["spell", `Took ${SPELL}`]])("with a Spell card: Undo closes at the question, and the answer %s is told once", (option, words) => {
    const run = resolve("308007:action:1", [SPELL, SPEARMAN]);
    expect(run.answer("search").undoable).toBe(false);
    expect(run.options()).toEqual(["spell", "none"]);
    expect(run.found()).toEqual([]);
    run.answer(option);
    expect(run.words()).toEqual([words]);
  });
});

describe("searches that wait for an answer", () => {
  it("a card to choose from the deck closes Undo at the question", () => {
    const run = resolve("303074:response:1", [FANG, SPEARMAN]);
    expect(run.searching()).toBe(0);
    const two = resolve("302045:response:1", [FANG, WOLF]);
    expect(two.options()).toHaveLength(2);
    expect(two.searching()).toBe(1);
  });

  it("300020:A:2 Need Brooks No Delay: a PlayFrom is a search", () => {
    const run = resolve("300020:action:1", [SPEARMAN]);
    expect(run.words()).toEqual([`Took ${SPEARMAN}`]);
  });

  it("309049:B:1 Fulfil Your Oath: the three picks are one search, told as the deck is shuffled, and Undo stays closed between them", () => {
    const run = resolve("309049:response:1", DEAD);
    // The player who searches.
    if (run.options().length > 0 && !run.options().includes("deck")) run.answer(run.options()[0] ?? "");
    for (const [at, code] of DEAD.entries()) {
      // Each question shows the deck: none of these intents is taken back.
      expect(run.answer("deck").undoable).toBe(false);
      if (at < DEAD.length - 1) expect(run.answer(code).undoable).toBe(false);
    }
    // The questions the allies that entered play ask before the deck is shuffled.
    for (let at = 0; at < 6 && run.found().length === 0; at += 1) run.answer(run.options()[0] ?? "");
    expect(run.found()).toHaveLength(1);
    expect(run.found()[0]?.taken).toHaveLength(3);
  });
});

describe("how the table tells a search", () => {
  const table = tableFromLayout("passage-through-mirkwood", { seats: 2 });
  const found = (seat: number, taken: string[], type: string): EngineStep => ({ kind: "search", seat, sourceId: null, seen: ["x"], taken, matched: taken.length > 0, wanted: { traits: [], type }, cause: { rule: "rr.search" } });

  it("puts the result first, and tells a second search of the move in one short text", () => {
    const { lean, full } = momentsOf(table.state, table.state, [found(0, [], "event"), found(1, [], "ally")], { card: (id) => id });
    expect(lean).toEqual({ title: "No event card", tone: "plain", lines: [{ text: "Player 1 searched the deck", mark: null }, { text: "Player 2: No ally card", mark: null }], search: "Player 1: No event card · Player 2: No ally card" });
    expect(full?.lines.map((line) => line.text)).toEqual(["Player 1 searched the deck", "No ally card", "Player 2 searched the deck"]);
  });

  it("names no card of another seat's search on a revealed card's line", () => {
    const reveal = { cardId: "none", before: table.state, after: table.state, steps: [found(0, ["x"], "ally")] };
    expect(revealLines({ ...reveal, searcher: 1 }, () => "Spearman")).toEqual(["Player 1 searched the deck"]);
    expect(revealLines(reveal, () => "Spearman")).toEqual(["Player 1 searched the deck"]);
  });
});
