// Rules: alep.attribute-tokens (data/rules/entries.json); ledger lines 308005:A:1, 308005:A:2.
// An attribute token is a +1 modifier of its attribute that lasts while the card is in play (the tokens leave with it), kept with a mark `token<Stat>` so that the cap of `AttributeTokenCap` ("cannot have more than 2 of the same attribute token") can count them.
import { unblanked } from "../attachments/hold.ts";
import type { Instruction } from "../../../catalog/boundary.ts";
import { addModifier } from "../../core/modified-stat.ts";
import type { ScenarioState } from "../../core/state.ts";
import { heldAmount } from "../../core/state.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { frameScope, resolveAmount } from "../../interpret/amounts.ts";
import { lastPicked } from "../../interpret/player-verbs.ts";
import { effectsOf } from "../../windows/listen.ts";
import type { Focus } from "../index.ts";

type Stat = "willpower" | "attack" | "defense";
const MARKS = { willpower: "tokenWillpower", attack: "tokenAttack", defense: "tokenDefense" } as const;

/** The most tokens of one kind the card may hold (its `AttributeTokenCap` record), or null for a card with no cap. */
function capOf(id: string, state: ScenarioState, ctx: ReduceContext): number | null {
  const card = state.cards[id];
  if (!card) return null;
  for (const effect of unblanked(state, id, effectsOf(ctx, card.code), ctx.cards)) {
    for (const instruction of effect.instructions) if (instruction.verb === "AttributeTokenCap") return instruction.max;
  }
  return null;
}

/** Whether the card has room for one more token of the stat: fewer than its cap, or no cap. */
export function tokenRoom(state: ScenarioState, id: string, stat: Stat, ctx: ReduceContext): boolean {
  const cap = capOf(id, state, ctx);
  return cap === null || heldAmount(state, id, MARKS[stat]) < cap;
}

/** PlaceAttributeToken: the source (the last picked card with `target: picked`) takes 1 token of the stat, unless it holds as many of that kind as it may. A Threat token is a +1 modifier of the card's Threat that lasts while it is in play (alep.attribute-tokens). */
export function placeAttributeToken(state: ScenarioState, instruction: Extract<Instruction, { verb: "PlaceAttributeToken" }>, focus: Focus, ctx: ReduceContext): ScenarioState {
  const id = instruction.target === "picked" ? lastPicked(state) : focus.sourceId;
  if (!id || !state.cards[id]) return state;
  const count = instruction.amount == null ? 1 : resolveAmount(state, instruction.amount, frameScope(state, focus.seat, focus.sourceId), ctx);
  if (instruction.stat === "threat") return count > 0 ? addModifier(state, id, id, "threat", count, "whileSourceInPlay") : state;
  let next = state;
  for (let placed = 0; placed < count && tokenRoom(next, id, instruction.stat, ctx); placed++) {
    next = addModifier(addModifier(next, id, id, instruction.stat, 1, "whileSourceInPlay"), id, id, MARKS[instruction.stat], 1, "whileSourceInPlay");
  }
  return next;
}

/** The card with no attribute tokens left (a card that gains turncoat discards all tokens, alep.turncoat-characters); the state itself for a card that holds none. */
export function dropAttributeTokens(state: ScenarioState, id: string): ScenarioState {
  const marks: ReadonlySet<string> = new Set(Object.values(MARKS));
  if (!state.modifiers.some((one) => one.instanceId === id && one.sourceId === id && marks.has(one.stat))) return state;
  const tokens: ReadonlySet<string> = new Set([...marks, "willpower", "attack", "defense", "threat"]);
  return { ...state, modifiers: state.modifiers.filter((one) => !(one.instanceId === id && one.sourceId === id && one.until === "whileSourceInPlay" && tokens.has(one.stat))) };
}
