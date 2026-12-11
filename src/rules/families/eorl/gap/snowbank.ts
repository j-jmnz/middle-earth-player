// Rules: rr.replacement-effects, rr.explored, rr.damage, rr.step-3-4 (data/rules/entries.json); ledger lines 303088:A:1, 303085:A:2 (docs/scenarios/oaths-of-the-rohirrim/the-gap-of-rohan.md, Snowbank and the Escort).
// "Forced: When progress would be placed on a quest card or on the active location, place it on a copy of Snowbank instead" (303088:A:1) and "Damage that would be dealt to Gálmód's Escort must first be dealt as progress to copies of Snowbank in the staging area" (303085:A:2).
// A copy of Snowbank, staged or active, that holds the flag `progressToSnowbank` (its constant, so a copy with its text blanked holds none) takes the progress that would go on a quest card or on the active location; the flag `damageToSnowbank` (the Escort's constant) turns damage into progress on the copies of Snowbank in the staging area, found by title (a blank copy is a copy all the same).
// Progress of questing goes whole on one copy, the first player's choice; the progress a copy cannot hold is lost with it when it is explored (rr.explored). Damage is split by the player who deals it, one point at a time, and a damage that fills every copy needs no choice.
// With one copy a placement is made at once; with several a frame asks and then places (`PlaceSnowbankProgress`), also while another effect's frame is running: the question frame stands on top of it and resolves first.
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
import { activeLocations, exploreIfFull, progressRoom } from "../../south/locations.ts";
import type { Focus } from "../../index.ts";

type Cards = ReadonlyMap<string, PrintedCard>;

/** The copies of Snowbank that take progress of questing: the staged ones, oldest first, and the active one, while their constant is on (a copy with its text blank holds none). */
export function snowbankCopies(state: ScenarioState): string[] {
  if (state.modifiers.length === 0) return [];
  return [...state.staging, ...activeLocations(state)].filter((id) => flagged(state, id, "progressToSnowbank"));
}

/** The copies of Snowbank in the staging area, found by title: the ones the Escort's damage turns into progress on, blank or not. */
export function stagedSnowbanks(state: ScenarioState, cards: Cards): string[] {
  return state.staging.filter((id) => state.cards[id] != null && printedOf(cards, state.cards[id].code).name === "Snowbank");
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
  if (copies.length > 1) return { state: askCopy(state, copies, state.firstPlayer, amount, false, steps), remaining: 0 };
  return { state: putOnCopy(state, first ?? "", amount, cards, steps, "rr.replacement-effects"), remaining: 0 };
}

/** The seat that deals the damage: the controller of the player card that deals it, the attacking player for combat damage, the first player for an encounter card. */
function dealer(state: ScenarioState, sourceId: string | null | undefined): number {
  const seat = sourceId ? state.cards[sourceId]?.controller : null;
  if (seat != null && state.seats[seat] != null) return seat;
  return state.pendingStrike?.seat ?? state.firstPlayer;
}

/**
 * `amount` damage is about to be dealt to the card (core/damage.ts placeDamageHere): the Escort, which holds `damageToSnowbank`, turns it into progress on the copies of Snowbank in the staging area. Null when no copy is staged: the damage goes on as it is.
 * The damage is not dealt to the Escort, so it takes none and hears no damage.
 */
export function snowbankDamage(state: ScenarioState, id: string, amount: number, cards: Cards, steps: EngineStep[], sourceId?: string | null): ScenarioState | null {
  const copies = stagedSnowbanks(state, cards);
  if (copies.length === 0 || amount <= 0) return null;
  const [first] = copies;
  if (copies.length > 1) return askCopy(state, copies, dealer(state, sourceId), amount, true, steps);
  return putOnCopy(state, first ?? "", amount, cards, steps, "rr.damage");
}

/** The room the copies have left for progress. */
const roomOf = (state: ScenarioState, copies: readonly string[], cards: Cards): number => copies.reduce((sum, id) => sum + progressRoom(state, id, cards), 0);

/**
 * PlaceSnowbankProgress: the actor picks the copy of Snowbank that takes the progress of questing, whole (no question with one copy left). The damage the Escort would take is split by the actor one point at a time among the copies in the staging area:
 * no question is asked when one copy is left or the damage fills every copy.
 */
export function placeSnowbankProgress(state: ScenarioState, instruction: InstructionOf<"PlaceSnowbankProgress">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const damage = instruction.damage === true;
  const before = steps.length;
  let next = state;
  let left = instruction.amount;
  let chosen = focus.chosen;
  for (let guard = 0; guard < 40 && left > 0; guard += 1) {
    const copies = damage ? stagedSnowbanks(next, ctx.cards) : snowbankCopies(next);
    if (copies.length === 0) break;
    const filled = damage && left >= roomOf(next, copies, ctx.cards);
    if (filled) {
      next = copies.reduce((current, id) => putOnCopy(current, id, left, ctx.cards, steps, "rr.damage"), next);
      break;
    }
    const pick = chosen && copies.includes(chosen) ? chosen : copies.length === 1 ? copies[0] : undefined;
    if (!pick) return askTarget(next, { instruction: damage ? { verb: "PlaceSnowbankProgress", amount: left, damage: true } : instruction, seat: focus.seat, chosen: null, cause: currentCause(steps, ruleCause(damage ? "rr.damage" : "rr.replacement-effects")) }, copies);
    const put = damage ? 1 : left;
    next = putOnCopy(next, pick, put, ctx.cards, steps, damage ? "rr.damage" : "rr.replacement-effects");
    left -= put;
    chosen = undefined;
  }
  return afterProgress(next, before, ctx, steps);
}
