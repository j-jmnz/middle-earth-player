// Rules: rr.step-3-4, rr.threat-threat-dial, rr.initial-threat-level, rr.threat-elimination-level, rr.player-elimination,
// rr.response (data/rules/entries.json).
// Threat for the quest family: a player card effect that reduces threat (Saruman's cap, the event Hobbit Pipe hears), the threat
// a failed quest raises (waived by Doom Hangs Still and Ever Onward, and held back while a Response to the failed quest could
// still waive it), threat raised by encounter and quest cards (Elfhelm), the starting threat level (Aragorn) and a card that
// keeps its player in the game at the threat elimination level (Favor of the Valar).
import { unblanked } from "../attachments/hold.ts";
import { questThreatCut } from "../fellsummer/quest-threat.ts";
import type { Cause } from "../../core/cause.ts";
import { currentCause, ruleCause, UNATTRIBUTED } from "../../core/cause.ts";
import { holds } from "../../interpret/conditions.ts";
import { pushEffectFrame } from "../../interpret/effect-frames.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { lowerThreat, raiseThreat } from "../../core/keywords.ts";
import { eliminateEmpties } from "../../core/eliminate.ts";
import { effectsOf } from "../../windows/listen.ts";
import { isPlayerCard, printedOf } from "../../core/printed.ts";
import { queueEvent } from "../../windows/queue.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged, heldAmount, heldLeast, inPlay, livingSeats } from "../../core/state.ts";
import { heard, queueHeard } from "./events.ts";
import { DIRE_REDUCTION_CAP, isBoon } from "../black-gate/dire.ts";
import { threatLockedByGuard } from "../mordor/guard.ts";

const QUEST_FAILURE: Cause = ruleCause("rr.step-3-4");

export function playerSource(state: ScenarioState, sourceId: string | null, ctx: ReduceContext): boolean {
  const source = sourceId ? state.cards[sourceId] : undefined;
  return source != null && isPlayerCard(printedOf(ctx.cards, source.code));
}

// An effect lowers the seat's threat: by at most 1 while the seat holds threatReductionToOne (22054:A:1) and a player card is the source. The Hard/Expert
// Mode card's lines name no source: "cannot be reduced by more than 1 each round" (11217:A:1) and "cannot be reduced" (11217:B:1) hold against every effect.
// When the dial moved, the seat hears which card lowered it (141015:A:2).
export function lowerThreatByEffect(state: ScenarioState, seat: number, amount: number, sourceId: string | null, ctx: ReduceContext, steps: EngineStep[], cause: Cause): ScenarioState {
  const player = playerSource(state, sourceId, ctx);
  // A contract bars the player's threat from being reduced by player card effects (1) or by those of cards other than contracts (2)
  // (A Perilous Voyage, 40047).
  const barred = player ? heldAmount(state, `seat:${seat}`, "noThreatReduction") : 0;
  const fromContract = sourceId != null && state.cards[sourceId] != null && printedOf(ctx.cards, state.cards[sourceId]?.code ?? "").type === "contract";
  const reduced = barred === 1 || (barred > 1 && !fromContract) || heldAmount(state, `seat:${seat}`, "threatReductionBarred") > 0 || threatLockedByGuard(state, seat) ? 0 : amount;
  // "Cannot reduce his threat below his initial threat level" (145064:B:2, `threatFloor`): the reduction stops at the starting threat level; a threat already below it is not reduced further.
  const above = heldAmount(state, `seat:${seat}`, "threatFloor") > 0 ? Math.max(0, Math.min(reduced, (state.seats[seat]?.threat ?? 0) - startingThreat(state, seat, ctx))) : reduced;
  const once = player && heldAmount(state, `seat:${seat}`, "threatReductionToOne") > 0 ? Math.min(above, 1) : above;
  // "Cannot be reduced by more than 1 each round" (11217:A:1, dcce.hard-expert): what the round has already taken off counts.
  const roundCap = heldAmount(state, `seat:${seat}`, "threatReductionCap");
  const capped = roundCap > 0 ? Math.max(0, Math.min(once, roundCap - (state.threatLoweredBy?.[seat] ?? 0))) : once;
  // "Cannot be reduced by more than 1 via player card effects each round" (19104:A:2): only what player card effects took off counts, and only they are held to it. Copies of the card do not add up: the smallest cap holds.
  // While the main quest is Dire the same cap is 1 for every non-boon player card (mec113.dire).
  const dire = player && state.dire === true && !isBoon(state, sourceId, ctx);
  const printedCap = player ? heldLeast(state, `seat:${seat}`, "playerThreatReductionCap") : 0;
  const caps = [printedCap, dire ? DIRE_REDUCTION_CAP : 0].filter((cap) => cap > 0);
  const playerCap = caps.length > 0 ? Math.min(...caps) : 0;
  const held = playerCap > 0 ? Math.max(0, Math.min(capped, playerCap - (state.playerThreatLoweredBy?.[seat] ?? 0))) : capped;
  const before = state.seats[seat]?.threat ?? 0;
  const moved = lowerThreat(state, seat, held, steps, cause);
  const taken = before - (moved.seats[seat]?.threat ?? 0);
  const counted = roundCap > 0 ? { ...moved, threatLoweredBy: { ...moved.threatLoweredBy, [seat]: (moved.threatLoweredBy?.[seat] ?? 0) + taken } } : moved;
  const lowered = playerCap > 0 ? { ...counted, playerThreatLoweredBy: { ...counted.playerThreatLoweredBy, [seat]: (counted.playerThreatLoweredBy?.[seat] ?? 0) + taken } } : counted;
  if ((lowered.seats[seat]?.threat ?? 0) >= before || !sourceId) return lowered;
  return queueHeard(lowered, ctx, { trigger: "threatLowered", seat, subject: sourceId, amount: before - (lowered.seats[seat]?.threat ?? 0) });
}

// The seat does not raise its threat from questing unsuccessfully (10117:A:1, 03005:A:1).
export function questThreatWaived(state: ScenarioState, seat: number): boolean {
  return flagged(state, `seat:${seat}`, "noQuestThreat");
}

// The threat a failed quest raises for one seat (rr.step-3-4), unless it is waived. While some card could answer the failed
// quest ("After players quest unsuccessfully, choose a player. That player does not raise his threat", 03005:A:1), the raise
// waits in a frame under those Responses: the questFailed events are announced first, so their Responses resolve first.
export function questFailureRaise(ctx: ReduceContext, steps: EngineStep[]): (state: ScenarioState, seat: number, amount: number) => ScenarioState {
  return (state, seat, amount) => {
    if (questThreatWaived(state, seat)) return state;
    if (!heard(state, ctx, "questFailed")) return raiseQuestThreat(state, seat, amount, ctx, steps);
    return pushEffectFrame(
      state,
      { frame: "ResolveEffect", sourceId: null, actor: seat, peril: false, effectId: "rr.step-3-4", instructions: [{ verb: "RaiseQuestThreat", amount }], cancel: null, blockCancel: null, cause: QUEST_FAILURE },
      steps,
    );
  };
}

// The quest failure raise itself. The seat hears that its threat was raised by questing unsuccessfully (02100:A:1).
export function raiseQuestThreat(state: ScenarioState, seat: number, amount: number, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  if (questThreatWaived(state, seat)) return state;
  const cut = questThreatCut(state, seat, ctx);
  if (cut > 0 && amount <= cut) return state;
  const raised = raiseThreat(state, seat, amount - cut, steps, QUEST_FAILURE);
  return queueHeard(raised, ctx, { trigger: "threatRaisedByEncounter", seat });
}

// An encounter or quest card's effect raised these seats' threat (02100:A:1). A player card's raise is not announced.
export function encounterRaised(state: ScenarioState, seats: readonly number[], sourceId: string | null, ctx: ReduceContext): ScenarioState {
  const source = sourceId ? state.cards[sourceId] : undefined;
  if (!source || isPlayerCard(printedOf(ctx.cards, source.code))) return state;
  let next = state;
  for (const seat of seats) next = queueHeard(next, ctx, { trigger: "threatRaisedByEncounter", seat });
  return next;
}

// The starting threat level: the threat set at setup, kept when a card of the game reads it (recordStartingThreat: a ResetThreat, or the flag threatFloor), or else the
// combined threat cost of the seat's heroes (rr.initial-threat-level).
export function startingThreat(state: ScenarioState, seat: number, ctx: ReduceContext): number {
  const kept = state.startingThreat?.[seat];
  if (kept != null) return kept;
  return (state.seats[seat]?.heroes ?? []).reduce((sum, id) => sum + (printedOf(ctx.cards, state.cards[id]?.code ?? "").threat ?? 0), 0);
}

// "Reduce your threat to your starting threat level" (04053:A:2): a reduction by a player card effect, so the cap applies.
export function resetThreat(state: ScenarioState, seat: number, sourceId: string | null, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const over = (state.seats[seat]?.threat ?? 0) - startingThreat(state, seat, ctx);
  return over > 0 ? lowerThreatByEffect(state, seat, over, sourceId, ctx, steps, currentCause(steps, UNATTRIBUTED)) : state;
}

// Setup: each seat's threat is its starting threat level. It is kept only when some card of the game resets threat to it.
export function recordStartingThreat(state: ScenarioState, ctx: ReduceContext): ScenarioState {
  const reads = Object.values(state.cards).some((card) =>
    effectsOf(ctx, card.code).some((effect) => effect.instructions.some((instruction) => instruction.verb === "ResetThreat" || (instruction.verb === "ModifyStat" && instruction.stat === "threatFloor"))),
  );
  return reads ? { ...state, startingThreat: state.seats.slice(0, state.seatCount).map((seat) => seat.threat) } : state;
}

// The seats a card in play would keep in the game when their threat reaches the elimination level: a card its seat controls
// with a Forced effect on wouldBeEliminated (10124:A:2). settle keeps the list current; eliminateEmpties reads it.
function savingSeats(state: ScenarioState, ctx: ReduceContext): number[] {
  if (!heard(state, ctx, "wouldBeEliminated")) return [];
  return livingSeats(state).filter((seat) =>
    Object.values(state.cards).some(
      (card) =>
        card.controller === seat &&
        inPlay(card.zone) &&
        unblanked(state, card.id, effectsOf(ctx, card.code), ctx.cards).some((effect) => effect.timing === "forced" && effect.trigger === "wouldBeEliminated" && (!effect.condition || holds(state, effect.condition, { actor: seat, sourceId: card.id, returned: 0 }, ctx))),
    ),
  );
}

export function syncThreatSaves(state: ScenarioState, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const seats = savingSeats(state, ctx);
  const current = state.threatSaves ?? [];
  if (seats.length === current.length && seats.every((seat, at) => current[at] === seat)) return state;
  // A save that is gone while effects still resolve waits for them: the card that saved the seat may have flipped to a side that
  // lowers its threat (A Perilous Voyage, 40047:B:2).
  if (current.some((seat) => !seats.includes(seat)) && (state.stack.length > 0 || (state.pendingEvents?.length ?? 0) > 0)) return state;
  const { threatSaves: _old, ...rest } = state;
  const next: ScenarioState = seats.length > 0 ? { ...rest, threatSaves: seats } : rest;
  // A seat that lost its save while at the elimination level is eliminated now.
  return current.some((seat) => !seats.includes(seat)) ? eliminateEmpties(next, steps) : next;
}

// Instead of eliminating the seat, its saving card is asked: the Forced effect resolves (an ask that arrives after the card
// has gone is heard by no one), or the seat is eliminated once the card is gone (syncThreatSaves). Null: no card saves it.
export function threatSaved(state: ScenarioState, seat: number): ScenarioState | null {
  if (!state.threatSaves?.includes(seat)) return null;
  const asked = (state.pendingEvents ?? []).some((event) => event.trigger === "wouldBeEliminated" && event.seat === seat);
  return asked ? state : queueEvent(state, { trigger: "wouldBeEliminated", seat });
}
