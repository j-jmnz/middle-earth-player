// Rules: rr.effects, rr.replacement-effects, rr.cannot, rr.first-player (data/rules/entries.json); ledger lines 306193:A:1, 306193:B:1, 306194:A:2, 306195:A:2, 306208:B:2, 306192:A:3, 306209:A:1 (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md, The Fords objective).
// The tokens of the Fords objective: every placement passes Grimrede's tax and then the cap of side A, every removal from side B is moved to Ealdwulf while he is in play. The records of the scenario use these verbs for every placement and removal, so no other game reads them.
import type { Instruction, InstructionOf } from "../../../../catalog/boundary.ts";
import { currentCause, ruleCause, type Cause } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { CardInstance, ScenarioState } from "../../../core/state.ts";
import { flagged, heldLeast, inPlay, updateCard } from "../../../core/state.ts";
import { frameScope, resolveAmount } from "../../../interpret/amounts.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import type { Focus } from "../../index.ts";
import { lineCause } from "../../../windows/listen.ts";
import { flipCard } from "../../sidequests/contract.ts";
import { citeCheck, queueFront } from "./queue.ts";

/** The code of the Fords objective: Narrow Crossing on side A, Hasty Pursuit on side B. */
export const FORDS = "306193";

/** The effect id of Narrow Crossing's Forced effect at the end of the planning phase (306193:A:1): the tax's question opens in its frame. */
export const FORDS_FORCED = "306193:forced:1";

/** The Fords objective while it is in play. */
export function fordsOf(state: ScenarioState): CardInstance | undefined {
  return Object.values(state.cards).find((card) => card.code === FORDS && inPlay(card.zone));
}

// The tax is Grimrede's record: the damage it asks for and the placement it reduces cite its line (306194:A:2), not the Forced effect that placed the tokens.
const taxCause = (ctx: ReduceContext): Cause => lineCause(ctx, "306194", "306194:A:2") ?? ruleCause("rr.replacement-effects");

const sideB = (card: CardInstance): boolean => card.face === "B";

/** The least cap the table holds while side A is up; 0 for no cap (side B, or no constant sets one). */
const fordsCap = (state: ScenarioState, card: CardInstance): number => (sideB(card) ? 0 : heldLeast(state, "table", "fordsCap"));

/** How many of `wanted` tokens would stay on the objective: all of them with no cap, else up to the room the cap leaves. */
export function fordsArriving(state: ScenarioState, card: CardInstance, wanted: number): number {
  const cap = fordsCap(state, card);
  return cap > 0 ? Math.max(0, Math.min(wanted, cap - card.resources)) : wanted;
}

/** Whether a token placed now could stay on the objective: it is in play and holds fewer than the cap (306202:A:2 is offered only then). */
export function fordsHasRoom(state: ScenarioState): boolean {
  const card = fordsOf(state);
  if (!card) return false;
  const cap = fordsCap(state, card);
  return cap === 0 || card.resources < cap;
}

/** The card that takes the tokens removed from side B instead: a card in play holding `removalToSelf` (Ealdwulf). */
function removalHolder(state: ScenarioState): CardInstance | undefined {
  return state.modifiers.length === 0 ? undefined : Object.values(state.cards).find((card) => inPlay(card.zone) && flagged(state, card.id, "removalToSelf"));
}

// What the group decides before the tokens go on (306194:A:2): every player deals 1 damage to an undamaged character they control, or the number is 1 less. The first player decides; the option to pay is open only when each player has an undamaged character.
function taxQuestion(amount: number): Instruction {
  const placed = (reduced: boolean): Instruction[] => [{ verb: "PlaceFordsTokens", amount, taxed: true, ...(reduced ? { reduced: true as const } : {}) }];
  const pay: Instruction[] = [
    { verb: "ForEachPlayer", order: "firstFirst", instructions: [{ verb: "Pick", pick: { type: "character", control: "you", damaged: false } }, { verb: "DamageCard", amount: 1, target: "picked" }] },
    ...placed(false),
  ];
  // The option's ForEachPlayer is no verb of a choice's option in the record schema (a branch holds simple verbs), and the engine builds this choice at run time: the cast is the schema's depth, not a loose type.
  return { verb: "Choose", who: "firstPlayer", options: [{ id: "pay", requires: { kind: "isen", where: "everySeatUndamaged" }, instructions: pay }, { id: "reduce", instructions: placed(true) }] } as unknown as Instruction;
}

/** PlaceFordsTokens: Grimrede's tax first (once for each placement), then the least cap the table holds while side A is up; the tokens that arrive are placed. Nothing is placed while the objective is not in play. */
export function placeFordsTokens(state: ScenarioState, instruction: InstructionOf<"PlaceFordsTokens">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const card = fordsOf(state);
  const amount = resolveAmount(state, instruction.amount, frameScope(state, focus.seat, focus.sourceId), ctx);
  if (!card) return state;
  if (amount <= 0) return sideB(card) ? state : citeCheck(state, "306193:A:2");
  const cap = fordsCap(state, card);
  if (instruction.taxed !== true && flagged(state, "table", "placementTax")) {
    // The tax is asked whenever it can be paid (306194:A:2): the damage may matter to a card even when the cap makes both answers place the same tokens, and the rows then say so.
    return queueFront(state, state.firstPlayer, [taxQuestion(amount)], steps, taxCause(ctx));
  }
  const wanted = instruction.reduced === true ? amount - 1 : amount;
  const arriving = fordsArriving(state, card, wanted);
  steps.push({ kind: "fordsTokens", cardId: card.id, how: "placed", amount: arriving, asked: amount, ...(instruction.reduced === true ? { reduced: true as const } : {}), ...(cap > 0 && arriving < wanted ? { cap } : {}), cause: instruction.taxed === true ? taxCause(ctx) : currentCause(steps, ruleCause("rr.replacement-effects")) });
  const placed = arriving > 0 ? updateCard(state, card.id, { resources: card.resources + arriving }) : state;
  return sideB(card) ? placed : citeCheck(placed, "306193:A:2");
}

/** RemoveFordsTokens: up to `amount` tokens leave the objective; from side B they move to the card that holds `removalToSelf` while it is in play. */
export function removeFordsTokens(state: ScenarioState, instruction: InstructionOf<"RemoveFordsTokens">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const card = fordsOf(state);
  if (!card) return state;
  const amount = Math.min(card.resources, resolveAmount(state, instruction.amount, frameScope(state, focus.seat, focus.sourceId), ctx));
  if (amount <= 0) return sideB(card) ? citeCheck(state, "306193:B:2") : state;
  const taken = updateCard(state, card.id, { resources: card.resources - amount });
  const holder = sideB(card) ? removalHolder(taken) : undefined;
  steps.push({ kind: "fordsTokens", cardId: card.id, how: holder ? "moved" : "removed", amount, ...(holder ? { to: holder.id } : {}), cause: currentCause(steps, ruleCause("rr.replacement-effects")) });
  const moved = holder ? updateCard(taken, holder.id, { resources: holder.resources + amount }) : taken;
  return sideB(card) ? citeCheck(moved, "306193:B:2") : moved;
}

/** FlipFords: the objective turns over with its tokens, and hears that it was flipped. */
export function flipFords(state: ScenarioState, steps: EngineStep[]): ScenarioState {
  const card = fordsOf(state);
  if (!card) return state;
  steps.push({ kind: "flipsOver", cardId: card.id, cause: currentCause(steps, ruleCause("rr.effects")) });
  return flipCard(state, card.id);
}
