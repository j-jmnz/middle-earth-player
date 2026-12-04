import type { Effect } from "../../catalog/boundary.ts";
import { codesWhere } from "../../catalog/effect-index.ts";

import type { ReduceContext } from "../interpret/interpret.ts";
import type { ScenarioState } from "./state.ts";

// A record's JSON text, and its instructions', per record. A record is never changed, and every list a test builds (the shared list
// less one line's records) holds the same record objects, so a needle read on a new list stringifies nothing again.
const RECORD_TEXT = new WeakMap<Effect, string>();
const INSTRUCTIONS_TEXT = new WeakMap<Effect, string>();

function textOf(memo: WeakMap<Effect, string>, effect: Effect, write: (effect: Effect) => unknown): string {
  let text = memo.get(effect);
  if (text === undefined) {
    text = JSON.stringify(write(effect));
    memo.set(effect, text);
  }
  return text;
}

// Whether a record reads a needle, per needle and record: the needles are the engine's own literals, so a new list asks each record
// once per needle, not once per list.
const MENTIONS = new Map<string, WeakMap<Effect, boolean>>();

function mentions(effect: Effect, key: string, test: (effect: Effect) => boolean): boolean {
  let byEffect = MENTIONS.get(key);
  if (!byEffect) {
    byEffect = new WeakMap();
    MENTIONS.set(key, byEffect);
  }
  let found = byEffect.get(effect);
  if (found === undefined) {
    found = test(effect);
    byEffect.set(effect, found);
  }
  return found;
}

// The codes of the cards in a game, per cards record. A record is never changed once the reducer returns it (docs/architecture.md,
// State), and many states share one (a mode or a window change keeps it), so the set is built once for all of them.
const PRESENT = new WeakMap<ScenarioState["cards"], ReadonlySet<string>>();

function presentCodes(state: ScenarioState): ReadonlySet<string> {
  let codes = PRESENT.get(state.cards);
  if (!codes) {
    codes = new Set(Object.values(state.cards).map((card) => card.code));
    PRESENT.set(state.cards, codes);
  }
  return codes;
}

// Whether a card of one of these codes is in the game, walking the smaller of the two sets. The answer is kept for the cards record and the set:
// both are never changed once built, a set is the one `codesWhere` keeps for a list and a question, and many states share one cards record.
const ANY_PRESENT = new WeakMap<ScenarioState["cards"], WeakMap<ReadonlySet<string>, boolean>>();

function anyPresent(state: ScenarioState, found: ReadonlySet<string>): boolean {
  if (found.size === 0) return false;
  let bySet = ANY_PRESENT.get(state.cards);
  if (!bySet) {
    bySet = new WeakMap();
    ANY_PRESENT.set(state.cards, bySet);
  }
  const known = bySet.get(found);
  if (known !== undefined) return known;
  const present = presentCodes(state);
  const [few, many] = found.size <= present.size ? [found, present] : [present, found];
  let any = false;
  for (const code of few) {
    if (!many.has(code)) continue;
    any = true;
    break;
  }
  bySet.set(found, any);
  return any;
}

// The question a needle asks of `codesWhere`: its key and test are built once per needle (the needles are the engine's own literals), so a read
// on a list that already holds the answer builds no string and no closure. A needle is looked up by itself, with no joined key.
type Question = { key: string; matches: (effect: Effect) => boolean };
const TEXT_QUESTIONS = new Map<string, Question>();
const TRIGGER_QUESTIONS = new Map<string, Map<string, Question>>();
const NODE_QUESTIONS = new Map<string, Question>();

// Whether a card in the game has a record that reads this piece of vocabulary. What the engine remembers only for such a card
// (resources spent this round, who paid for a card, a successful quest) is kept only in a game that has one, so every other
// game's state stays as it was.
export function gameReads(state: ScenarioState, ctx: ReduceContext, needle: string): boolean {
  let question = TEXT_QUESTIONS.get(needle);
  if (!question) {
    question = { key: `reads:${needle}`, matches: (effect) => mentions(effect, needle, (record) => textOf(RECORD_TEXT, record, (it) => it).includes(needle)) };
    TEXT_QUESTIONS.set(needle, question);
  }
  return anyPresent(state, codesWhere(ctx.effects, question.key, question.matches));
}

/**
 * Whether a card in the game has a record that answers this trigger and reads this piece of vocabulary in its instructions
 * (a failed quest answered with an X amount, "place X progress here"): what the engine stamps on that event only for such a card.
 */
export function gameReadsOnTrigger(state: ScenarioState, ctx: ReduceContext, trigger: string, needle: string): boolean {
  let byNeedle = TRIGGER_QUESTIONS.get(trigger);
  if (!byNeedle) {
    byNeedle = new Map();
    TRIGGER_QUESTIONS.set(trigger, byNeedle);
  }
  let question = byNeedle.get(needle);
  if (!question) {
    const key = `${trigger}\u0000${needle}`;
    question = { key: `reads:${key}`, matches: (effect) => "trigger" in effect && effect.trigger === trigger && mentions(effect, key, (record) => textOf(INSTRUCTIONS_TEXT, record, (it) => it.instructions).includes(needle)) };
    byNeedle.set(needle, question);
  }
  return anyPresent(state, codesWhere(ctx.effects, question.key, question.matches));
}

/**
 * Whether a card in the game has a record whose instructions or conditions hold a node the test accepts (a parsed check, for a read that no
 * text needle names stably: `key` names the test and is the engine's own literal).
 */
export function gameReadsNode(state: ScenarioState, ctx: ReduceContext, key: string, test: (node: Readonly<Record<string, unknown>>) => boolean): boolean {
  let question = NODE_QUESTIONS.get(key);
  if (!question) {
    const memo = `node\u0000${key}`;
    question = { key: `reads:${memo}`, matches: (effect) => mentions(effect, memo, (record) => holdsNode(record, test)) };
    NODE_QUESTIONS.set(key, question);
  }
  return anyPresent(state, codesWhere(ctx.effects, question.key, question.matches));
}

function holdsNode(value: unknown, test: (node: Readonly<Record<string, unknown>>) => boolean): boolean {
  if (Array.isArray(value)) return value.some((item) => holdsNode(item, test));
  if (value == null || typeof value !== "object") return false;
  const node = value as Readonly<Record<string, unknown>>;
  return test(node) || Object.values(node).some((item) => holdsNode(item, test));
}
