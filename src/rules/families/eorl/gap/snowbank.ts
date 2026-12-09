// Rules: rr.replacement-effects, rr.explored, rr.damage, rr.step-3-4 (data/rules/entries.json); ledger lines 303088:A:1, 303085:A:2 (docs/scenarios/oaths-of-the-rohirrim/the-gap-of-rohan.md, Snowbank and the Escort).
// "Forced: When progress would be placed on a quest card or on the active location, place it on a copy of Snowbank instead" (303088:A:1) and "Damage that would be dealt to Gálmód's Escort must first be dealt as progress to copies of Snowbank in the staging area" (303085:A:2).
// A copy of Snowbank that holds the flag `progressToSnowbank` (its constant, so a copy with its text blanked holds none) takes the progress that would go on a quest card or on the active location; the flag `damageToSnowbank` (the Escort's constant) turns damage into progress on a staged copy.
// One placement goes on one copy whole: the progress a copy cannot hold is lost with it when it is explored (rr.explored). With one copy it is placed at once; with several the first player picks the copy for the progress of questing, the player who deals the damage picks for damage,
// in a frame that asks and then places (`PlaceSnowbankProgress`). A card effect that places progress while its own frame runs takes the copy that came first: the engine asks no player in the middle of an effect.
import type { InstructionOf } from "../../../../catalog/boundary.ts";
import { currentCause, ruleCause } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { flagged, updateCard, type ScenarioState } from "../../../core/state.ts";
import type { PrintedCard } from "../../../core/printed.ts";
import { printedOf } from "../../../core/printed.ts";
import { pushEffectFrame } from "../../../interpret/effect-frames.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { afterProgress } from "../../../quest/stage-reveal.ts";
import { askTarget } from "../../../windows/choices.ts";
import { topFrame } from "../../../windows/windows.ts";
import { exploreIfFull, progressRoom } from "../../south/locations.ts";
import type { Focus } from "../../index.ts";

type Cards = ReadonlyMap<string, PrintedCard>;

/** The copies of Snowbank that take progress: in the staging area, oldest first (their constant is on, so none has its text blank). */
export function snowbankCopies(state: ScenarioState): string[] {
  if (state.modifiers.length === 0) return [];
  return state.staging.filter((id) => flagged(state, id, "progressToSnowbank"));
}

/** Whether the progress that would go on this card is replaced: the main quest card, a side quest, or an active location, and not a Snowbank itself (its own Quest Action places progress on it). */
function replaced(state: ScenarioState, targetId: string, cards: Cards): boolean {
  const target = state.cards[targetId];
  if (!target || flagged(state, targetId, "progressToSnowbank")) return false;
  const type = printedOf(cards, target.code).type;
  return targetId === state.questStage || targetId === state.activeLocation || targetId === state.secondActiveLocation || type === "quest" || type === "encounter-side-quest" || type === "player-side-quest";
}

/** `amount` progress goes on the copy: what the copy has room for is placed, the rest is lost, and a copy that is full is explored. */
function putOnCopy(state: ScenarioState, id: string, amount: number, cards: Cards, steps: EngineStep[], rule: string): ScenarioState {
  const copy = state.cards[id];
  if (!copy || amount <= 0) return state;
  const placed = Math.min(amount, progressRoom(state, id, cards));
  if (placed <= 0) return state;
  steps.push({ kind: "progress", targetId: id, amount: placed, cause: ruleCause(rule) });
  return exploreIfFull(updateCard(state, id, { progress: copy.progress + placed }), id, cards, steps);
}

/** Whether a frame may ask the player: not while a card effect's own frame is on top of the stack. */
const mayAsk = (state: ScenarioState): boolean => topFrame(state)?.data.kind !== "effect";

/** The frame that asks `seat` which copy takes `amount` and places it. */
function askCopy(state: ScenarioState, copies: readonly string[], seat: number, amount: number, damage: boolean, steps: EngineStep[]): ScenarioState {
  const instruction = damage ? ({ verb: "PlaceSnowbankProgress", amount, damage: true } as const) : ({ verb: "PlaceSnowbankProgress", amount } as const);
  return pushEffectFrame(state, { frame: "forced", sourceId: copies[0] ?? null, actor: seat, peril: false, effectId: "303088:replace", instructions: [instruction], cancel: null, blockCancel: null, cause: ruleCause("rr.replacement-effects") }, steps);
}

/**
 * `amount` progress is about to be placed on `targetId` (families/quest/blizzard.ts redirectProgress, which every placement site calls): with a copy of Snowbank in the staging area a quest card or the active location takes none and the copy takes it all.
 * Returns what still goes on the target: 0 when a copy took it, or a frame holds the question, and `amount` when no copy applies.
 */
export function snowbankRedirect(state: ScenarioState, targetId: string, amount: number, cards: Cards, steps: EngineStep[]): { state: ScenarioState; remaining: number } {
  const copies = snowbankCopies(state);
  if (copies.length === 0 || amount <= 0 || !replaced(state, targetId, cards)) return { state, remaining: amount };
  const [first] = copies;
  if (copies.length > 1 && mayAsk(state)) return { state: askCopy(state, copies, state.firstPlayer, amount, false, steps), remaining: 0 };
  return { state: putOnCopy(state, first ?? "", amount, cards, steps, "rr.replacement-effects"), remaining: 0 };
}

/** The seat that deals the damage: the controller of the card that deals it, the first player for an encounter card. */
function dealer(state: ScenarioState, sourceId: string | null | undefined): number {
  const seat = sourceId ? state.cards[sourceId]?.controller : null;
  return seat != null && state.seats[seat] != null ? seat : state.firstPlayer;
}

/**
 * `amount` damage is about to be dealt to the card (core/damage.ts placeDamageHere): the Escort, which holds `damageToSnowbank`, turns it into progress on a copy of Snowbank in the staging area. Null when no copy is staged: the damage goes on as it is.
 * The damage is not dealt to the Escort, so it takes none and hears no damage.
 */
export function snowbankDamage(state: ScenarioState, id: string, amount: number, cards: Cards, steps: EngineStep[], sourceId?: string | null): ScenarioState | null {
  const copies = snowbankCopies(state);
  if (copies.length === 0 || amount <= 0) return null;
  const [first] = copies;
  if (copies.length > 1 && mayAsk(state)) return askCopy(state, copies, dealer(state, sourceId), amount, true, steps);
  return putOnCopy(state, first ?? "", amount, cards, steps, "rr.damage");
}

/** PlaceSnowbankProgress: the actor picks the copy of Snowbank that takes the progress (no question with one copy left), which is placed on it. */
export function placeSnowbankProgress(state: ScenarioState, instruction: InstructionOf<"PlaceSnowbankProgress">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const copies = snowbankCopies(state);
  if (copies.length === 0) return state;
  const chosen = focus.chosen && copies.includes(focus.chosen) ? focus.chosen : copies.length === 1 ? copies[0] : undefined;
  if (!chosen) return askTarget(state, { instruction, seat: focus.seat, chosen: null, cause: currentCause(steps, ruleCause("rr.replacement-effects")) }, copies);
  const before = steps.length;
  const placed = putOnCopy(state, chosen, instruction.amount, ctx.cards, steps, instruction.damage === true ? "rr.damage" : "rr.replacement-effects");
  return afterProgress(placed, before, ctx, steps);
}
