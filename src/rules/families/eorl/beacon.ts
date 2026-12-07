// Rules: rr.damage, rr.cancel (data/rules/entries.json); ledger lines 300059:A:1, 300059:A:2, 300070:A:2, 300070:B:3, 300090:A:1.
// The beacon of The Battle for the Beacon (docs/scenarios/oaths-of-the-rohirrim/the-battle-for-the-beacon.md, Beacon): the objective Erelas Beacon (300059) takes damage from card effects, as Minas Tirith does (families/pelennor), and is never destroyed (it has no printed hit
// points, so placeDamage queues only `damaged`). The double-sided side quest (300070) shows who controls the beacon: Reclaim the Beacon (face A) the Dunlendings, Defend the Beacon (face B) the players. Each hook stops at its first check in a game that deals neither card.
import type { Instruction } from "../../../catalog/boundary.ts";
import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import { placeDamage } from "../../core/keywords.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged, inPlay, livingSeats, updateCard } from "../../core/state.ts";
import { flipCard } from "../sidequests/contract.ts";
import { frameScope, resolveAmount } from "../../interpret/amounts.ts";
import { placeProgress } from "../../interpret/effect-verbs.ts";
import type { Focus } from "../../interpret/family-manifest.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";

export const BEACON = "300059";
export const BEACON_QUEST = "300070";
/** The quest stages whose B side reads who controls the beacon: Battle for the Hill, Hold the Hilltop and The Last Push. */
export const STAGE_1 = "300088";
export const STAGE_2 = "300089";
export const STAGE_3 = "300090";

const inPlayWithCode = (state: ScenarioState, code: string): string | undefined => Object.values(state.cards).find((card) => card.code === code && inPlay(card.zone))?.id;

/** The objective Erelas Beacon while it is in play (stage 1A puts it in the staging area in the Setup). */
export const beaconId = (state: ScenarioState): string | undefined => inPlayWithCode(state, BEACON);

/** The double-sided side quest while it is in play. */
export const beaconQuestId = (state: ScenarioState): string | undefined => inPlayWithCode(state, BEACON_QUEST);

/** DamageBeacon: "Deal X damage to Erelas Beacon" (300059:A:1, 300061:A:1 and the others): damage on the objective as an encounter card's effect places it; with the beacon out of play nothing happens. Its Responses (300070:B:3) hear `damaged`. */
export function damageBeacon(state: ScenarioState, instruction: Extract<Instruction, { verb: "DamageBeacon" }>, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const id = beaconId(state);
  const amount = resolveAmount(state, instruction.amount, frameScope(state, focus.seat, focus.sourceId), ctx);
  return id && amount > 0 ? placeDamage(state, id, amount, ctx.cards, steps, "framework", currentCause(steps, UNATTRIBUTED)) : state;
}

/** BeaconQuest `placeProgress`: `amount` progress on the side quest as one placement, bypassing the active location (300089:A:1), up to what its ceiling leaves. */
export function placeBeaconProgress(state: ScenarioState, instruction: Extract<Instruction, { verb: "BeaconQuest" }>, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const id = beaconQuestId(state);
  const amount = resolveAmount(state, instruction.amount ?? 0, frameScope(state, focus.seat, focus.sourceId), ctx);
  return id && amount > 0 ? placeProgress(state, id, amount, ctx, steps) : state;
}

/** BeaconQuest `flip`: all progress comes off the side quest and it shows its other side where it lies (300090:A:1). The flip itself is FlipCard's. */
export function flipBeaconQuest(state: ScenarioState, steps: EngineStep[]): ScenarioState {
  const id = beaconQuestId(state);
  const card = id ? state.cards[id] : undefined;
  if (!id || !card) return state;
  if (card.progress > 0) steps.push({ kind: "progress", targetId: id, amount: -card.progress, cause: currentCause(steps, UNATTRIBUTED) });
  return flipCard(updateCard(state, id, { progress: 0 }), id);
}

/** Settle step: Reclaim the Beacon with X progress on it flips (300070:A:2) however it came to hold X: a placement, or a seat leaving the game, which lowers X (2 plus 1 for each player) to what the quest already holds. X is counted from the seats left because the constants are synced after the settle loop, as the loss condition reads it. The ceiling the card holds (300070:constant:3) says the rule is in the game; a game with no Dunlending control stops at the first flag check (after the cheap stack and event tests), the flip is a `flipsOver` step with the card's own line as its cause, and it waits while anything resolves or an event is heard. */
export function flipFullReclaim(state: ScenarioState, steps: EngineStep[]): ScenarioState {
  if (state.stack.length > 0 || state.pendingEvents?.length || !flagged(state, "table", "dunlendingsControlBeacon")) return state;
  const id = beaconQuestId(state);
  const card = id ? state.cards[id] : undefined;
  if (!id || !card || card.face === "B" || !flagged(state, id, "progressCeiling") || card.progress < 2 + livingSeats(state).length) return state;
  steps.push({ kind: "flipsOver", cardId: id, cause: { effect: "300070:constant:3", line: "300070:A:2" } });
  return flipCard(state, id);
}
