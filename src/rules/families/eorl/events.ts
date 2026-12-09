// Rules: alep.looter-x, rr.engaged (data/rules/entries.json); ledger lines 300037:A:2, 300058:A:3.
// What the eorl family hears on the engagement events and on the end of an attack, in one call for each call site the core has: the marks of Surprise Attack (engage.ts) and Looter X (looter.ts). Each stops at its first check in a game that deals neither card.
import type { EngineStep } from "../../core/intents.ts";
import type { GameEvent, ScenarioState } from "../../core/state.ts";
import { flagged } from "../../core/state.ts";
import { queueEvent } from "../../windows/queue.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { returnAfterAttack, spendEngagedMark } from "./engage.ts";
import { damageAttackers } from "./isen/outcrop.ts";
import { looterEngaged } from "./looter.ts";

/** The event the core announced: an engagement spends the mark of Surprise Attack and resolves the engaged enemy's Looter, the end of an attack returns the enemy the mark kept in the staging area. An attacker declared against a Defensive Outcrop shadow takes its damage; any other event changes nothing. */
export function eorlEngagement(heard: ScenarioState, event: GameEvent, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const marked = event.trigger === "attackResolved" ? returnAfterAttack(heard, event, steps) : spendEngagedMark(heard, event);
  return damageAttackers(looterEngaged(marked, event, ctx, steps), event, steps);
}

/** An enemy that engages a player without the `engaged` event (the next player's engagement of a card that does not announce it, a card put into play engaged with the first player): the family reads it as it would on the event. No step is added for any other enemy. */
export function eorlEngagedSilently(state: ScenarioState, enemyId: string, seat: number, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  return eorlEngagement(state, { trigger: "engaged", seat, subject: enemyId }, ctx, steps);
}

/** An enemy a search puts into play engaged with the first player. It raises no `engaged` event, except in a game whose table holds `claimsSteeds` (Fire on the Eastemnet): the enemy has engaged the player (rr.engaged), so the Forced effects that hear an engagement (302052:A:1, 302056:A:1, 302067:A:1) hear it, and the event itself resolves the family's marks and the engage step names the engagement. */
export function eorlPutEngaged(state: ScenarioState, enemyId: string, seat: number, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  if (!flagged(state, "table", "claimsSteeds")) return eorlEngagedSilently(state, enemyId, seat, ctx, steps);
  // The engagement shows in the last move's line, as an engagement check's does (the event marks the round when it is drained).
  steps.push({ kind: "engage", seat, enemyId });
  return queueEvent(state, { trigger: "engaged", seat, subject: enemyId });
}
