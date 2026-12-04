import { isStatCondition, type Effect, type Instruction } from "../../catalog/boundary.ts";

import { codesWhere } from "../../catalog/effect-index.ts";
import { holds } from "./conditions.ts";
import { textBlank } from "../families/attachments/hold.ts";
import { sideOf } from "../families/breaking/areas.ts";
import { effectsOfCard } from "../families/misc/text.ts";
import type { ReduceContext } from "./interpret.ts";
import type { CardInstance, ScenarioState } from "../core/state.ts";
import { inPlay } from "../core/state.ts";

export type ConstantInstruction = { source: CardInstance; effect: Effect; instruction: Instruction };

// An effect whose condition is "while this card is in the victory display" works from there (141046:A:2): an ability that
// refers to an out-of-play area is active in it (rr.in-play-and-out-of-play).
function fromVictory(effect: Effect): boolean {
  return effect.condition?.kind === "sourceIn" && effect.condition.zone === "victory";
}

// A value that depends only on a state and the context it is read with, kept for as long as that state lives. A state is
// never changed once the reducer returns it (docs/architecture.md, State), so the same state always gives the same value.
export type StateMemo<T> = WeakMap<ScenarioState, WeakMap<ReduceContext, T>>;

export function memoOf<T>(memo: StateMemo<T>, state: ScenarioState, ctx: ReduceContext, build: () => T): T {
  let byCtx = memo.get(state);
  if (!byCtx) {
    byCtx = new WeakMap();
    memo.set(state, byCtx);
  }
  if (byCtx.has(ctx)) return byCtx.get(ctx) as T;
  const built = build();
  byCtx.set(ctx, built);
  return built;
}

// The codes of the cards with a record of this verb (a keyword marker such as Deep, Loot or ControlWhenFree), found by card code, of one timing or of any when `timing` is left out. Which cards print one depends on the effect list only, which is never changed
// after the reducer is handed it, so the index is kept for the list (a state-keyed `memoOf` would rebuild it for every state the settle sweeps read it on).
export function verbCodes(ctx: Pick<ReduceContext, "effects">, verb: Instruction["verb"], timing?: Effect["timing"]): ReadonlySet<string> {
  const question = verbQuestion(verb, timing);
  return codesWhere(ctx.effects, question.key, question.matches);
}

// The key and test of one verb and timing, built once: a read on a list that already holds the answer builds no string and no closure.
type VerbQuestion = { key: string; matches: (effect: Effect) => boolean };
const VERB_QUESTIONS = new Map<string, Map<string, VerbQuestion>>();

function verbQuestion(verb: Instruction["verb"], timing: Effect["timing"] | undefined): VerbQuestion {
  let byTiming = VERB_QUESTIONS.get(verb);
  if (!byTiming) {
    byTiming = new Map();
    VERB_QUESTIONS.set(verb, byTiming);
  }
  const at = timing ?? "*";
  let question = byTiming.get(at);
  if (!question) {
    question = { key: `verb:${at}:${verb}`, matches: (effect) => (timing == null || effect.timing === timing) && effect.instructions.some((instruction) => instruction.verb === verb) };
    byTiming.set(at, question);
  }
  return question;
}

// The codes of the cards with a constant record of this verb.
export function constantVerbCodes(ctx: Pick<ReduceContext, "effects">, verb: Instruction["verb"]): ReadonlySet<string> {
  return verbCodes(ctx, verb, "constant");
}

const CONSTANTS: StateMemo<readonly ConstantInstruction[]> = new WeakMap();

// Every instruction of a constant effect whose card is in play and whose effect and instruction
// conditions hold, oldest card in play first. A stat condition (read when the stat is read) is left on the instruction. Restrictions and modifier records both read this.
// The list is built once for each state: `settle` and every legality check ask the same question of the same state many times.
export function constantInstructions(state: ScenarioState, ctx: ReduceContext): readonly ConstantInstruction[] {
  return memoOf(CONSTANTS, state, ctx, () => scanConstants(state, ctx));
}

// The cards in play or in the victory display, oldest card in play first, per cards record. The list reads only each card's zone, its entry into play and
// its id, all of the record, and many states share one record (a modifier, the stack or a window changes without touching a card), so it is sorted once.
const SOURCES = new WeakMap<ScenarioState["cards"], readonly CardInstance[]>();

function sourcesOf(state: ScenarioState): readonly CardInstance[] {
  let sources = SOURCES.get(state.cards);
  if (!sources) {
    sources = Object.values(state.cards)
      .filter((instance) => inPlay(instance.zone) || instance.zone === "victory")
      .sort((left, right) => left.enteredPlay - right.enteredPlay || left.id.localeCompare(right.id, undefined, { numeric: true }));
    SOURCES.set(state.cards, sources);
  }
  return sources;
}

function scanConstants(state: ScenarioState, ctx: ReduceContext): readonly ConstantInstruction[] {
  const found: ConstantInstruction[] = [];
  // The codes with a constant record: a card of another code that lends nothing (no attachment) has none to read, so the checks below are skipped for it.
  const constantCodes = codesWhere(ctx.effects, "timing:constant", (effect) => effect.timing === "constant");
  const sources = sourcesOf(state);
  for (const source of sources) {
    if (source.attachments.length === 0 && !constantCodes.has(source.code)) continue;
    // A card whose printed text box is blank has no constant abilities (rr.blank).
    if (textBlank(state, source.id, ctx.cards)) continue;
    // A card in the staging area of a parked stage has no player at it (isolated areas): its constants hold for nobody.
    const side = sideOf(state, source);
    if (side == null) continue;
    for (const effect of effectsOfCard(state, ctx, source)) {
      if (effect.timing !== "constant") continue;
      if ((source.zone === "victory") !== fromVictory(effect)) continue;
      const scope = { actor: side, sourceId: source.id, returned: 0 };
      if (effect.condition && !holds(state, effect.condition, scope, ctx)) continue;
      for (const instruction of effect.instructions) {
        if ("when" in instruction && instruction.when && !isStatCondition(instruction.when) && !holds(state, instruction.when, scope, ctx)) continue;
        found.push({ source, effect, instruction });
      }
    }
  }
  return found;
}
