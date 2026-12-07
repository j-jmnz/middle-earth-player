// Rules: rr.damage, rr.cancel (data/rules/entries.json); ledger lines 300059:A:1, 300059:A:2, 300070:A:2, 300070:B:3, 300090:A:1.
// The beacon of The Battle for the Beacon (docs/scenarios/oaths-of-the-rohirrim/the-battle-for-the-beacon.md, Beacon): the objective Erelas Beacon (300059) takes damage from card effects, as Minas Tirith does (families/pelennor), and is never destroyed (it has no printed hit
// points, so placeDamage queues only `damaged`). The double-sided side quest (300070) shows who controls the beacon: Reclaim the Beacon (face A) the Dunlendings, Defend the Beacon (face B) the players. Each hook stops at its first check in a game that deals neither card.
import type { Instruction } from "../../../catalog/boundary.ts";
import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import { placeDamage } from "../../core/keywords.ts";
import type { ScenarioState } from "../../core/state.ts";
import { heldAmount, inPlay, updateCard } from "../../core/state.ts";
import { queueEvent } from "../../windows/queue.ts";
import { frameScope, resolveAmount } from "../../interpret/amounts.ts";
import { placeProgress } from "../../interpret/effect-verbs.ts";
import type { Focus } from "../../interpret/family-manifest.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";

export const BEACON = "300059";
export const BEACON_QUEST = "300070";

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

/** Whether the damage just dealt to the beacon is still waiting for the Responses that can cancel it (rr.cancel): the loss at no hit points remaining is read after them. A game with no damage event waiting stops at the first check. */
export function beaconHeld(state: ScenarioState): boolean {
  const pending = state.pendingEvents;
  if (!pending || pending.length === 0) return false;
  return pending.some((event) => event.trigger === "damaged" && event.cardId != null && state.cards[event.cardId]?.code === BEACON);
}

/** BeaconQuest `placeProgress`: `amount` progress on the side quest as one placement, bypassing the active location (300089:A:1), up to what its ceiling leaves. */
export function placeBeaconProgress(state: ScenarioState, amount: number, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const id = beaconQuestId(state);
  return id && amount > 0 ? placeProgress(state, id, amount, ctx, steps) : state;
}

/** BeaconQuest `flip`: all progress comes off the side quest and it shows its other side where it lies (300090:A:1). The flip is announced as FlipCard's is. */
export function flipBeaconQuest(state: ScenarioState, steps: EngineStep[]): ScenarioState {
  const id = beaconQuestId(state);
  const card = id ? state.cards[id] : undefined;
  if (!id || !card) return state;
  if (card.progress > 0) steps.push({ kind: "progress", targetId: id, amount: -card.progress, cause: currentCause(steps, UNATTRIBUTED) });
  const flipped = updateCard(state, id, { face: card.face === "B" ? "A" : "B", progress: 0 });
  return queueEvent(flipped, { trigger: "flipped", seat: card.controller, cardId: id });
}

/** The room the card's ceiling leaves for progress ("Cannot have more than X progress", 300070:A:2): MAX_SAFE_INTEGER for a card with none. Read by progressRoom (families/south/locations.ts). */
export function ceilingRoom(state: ScenarioState, id: string): number {
  const ceiling = heldAmount(state, id, "progressCeiling");
  return ceiling > 0 ? Math.max(0, ceiling - (state.cards[id]?.progress ?? 0)) : Number.MAX_SAFE_INTEGER;
}
