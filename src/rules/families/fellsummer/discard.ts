// Rules: rr.initiating-abilities-playing-cards, rr.victory-display, alep.faq-309049 (data/rules/entries.json); ledger line 309049:B:2.
// "While this quest is in the victory display, any player can play Oathbreaker allies in their discard pile as if they were in their hand by also raising their own threat by 1 as an additional cost. (Limit 3 times per round for each player.)":
// a `DiscardPlayGrant` constant on a card in the victory display lets each seat play the allies that match from its discard pile; the play raises the seat's threat and counts toward the limit.
import type { Instruction } from "../../../catalog/boundary.ts";
import { effectCause } from "../../core/cause.ts";
import { gameReads } from "../../core/game-reads.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ScenarioState } from "../../core/state.ts";
import { heldAmount } from "../../core/state.ts";
import { raiseThreat } from "../../core/threat-dial.ts";
import { constantInstructions } from "../../interpret/constant-records.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { matchesPick } from "../../interpret/pick.ts";

type Grant = Extract<Instruction, { verb: "DiscardPlayGrant" }>;

const READS = '"DiscardPlayGrant"';

function grantsOf(state: ScenarioState, ctx: ReduceContext): { grant: Grant; effectId: string }[] {
  return constantInstructions(state, ctx).flatMap(({ effect, instruction }) => (instruction.verb === "DiscardPlayGrant" ? [{ grant: instruction, effectId: effect.id }] : []));
}

/** The cards in the seat's discard pile that a grant lets it play now: they match the grant, and the seat has plays left this round. */
export function grantedFromDiscard(state: ScenarioState, seat: number, ctx: ReduceContext): string[] {
  if (!gameReads(state, ctx, READS)) return [];
  const grants = grantsOf(state, ctx);
  if (grants.length === 0) return [];
  const used = heldAmount(state, `seat:${seat}`, "discardGrantPlays");
  return (state.seats[seat]?.discard ?? []).filter((id) => grants.some(({ grant }) => used < grant.perRound && matchesPick(state, id, { ...grant.pick, from: "discard" }, { seat, sourceId: null }, ctx)));
}

/** The extra cost of a play from the discard pile by a grant: the seat's threat rises, and the play counts toward its limit this round. */
export function payDiscardGrant(state: ScenarioState, seat: number, cardId: string, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const found = grantsOf(state, ctx).find(({ grant }) => matchesPick(state, cardId, { ...grant.pick, from: "discard" }, { seat, sourceId: null }, ctx));
  const effect = found ? ctx.effects.find((record) => record.id === found.effectId) : undefined;
  if (!found || !effect) return state;
  const counted: ScenarioState = { ...state, modifiers: [...state.modifiers, { instanceId: `seat:${seat}`, sourceId: `seat:${seat}`, stat: "discardGrantPlays", amount: 1, until: "endOfRound" }] };
  return raiseThreat(counted, seat, found.grant.threat, steps, effectCause(effect));
}
