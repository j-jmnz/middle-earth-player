// Rules: rr.guarded (data/rules/entries.json); ledger lines 12121:A:1, 12126:A:3, 12127:A:3, 12133:A:1.
//
// "Attach X to that objective, guarding it": an enemy already in play becomes the guard of an objective in the staging area, as the card Guarded reveals does. An engaged enemy returns to the
// staging area first. The objective then has an encounter card attached: it is guarded until the guard leaves play.
import type { Instruction } from "../../../catalog/boundary.ts";

import { frameScope, refCard } from "../../interpret/amounts.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { printedOf } from "../../core/printed.ts";
import type { ScenarioState } from "../../core/state.ts";
import { flagged, updateCard } from "../../core/state.ts";
import { attachTo, moveCard, unhost } from "../../core/zones.ts";
import type { Focus } from "../index.ts";

export function attachGuard(state: ScenarioState, instruction: Extract<Instruction, { verb: "AttachGuard" }>, focus: Focus, ctx: ReduceContext): ScenarioState {
  const scope = frameScope(state, focus.seat, focus.sourceId);
  const guardId = refCard(state, instruction.guard ?? "self", scope);
  const objectiveId = refCard(state, instruction.to ?? "picked", scope);
  // An objective a character holds leaves it for the staging area, unclaimed (`detach`).
  const held = objectiveId ? state.cards[objectiveId] : undefined;
  const detached = instruction.detach === true && objectiveId && held?.host != null && held.guard !== true && (held.zone === "attached" || held.zone === "play") ? updateCard(moveCard(state, objectiveId, { zone: "staging" }), objectiveId, { face: "up", claimed: undefined, controller: null }) : state;
  const guard = guardId ? detached.cards[guardId] : undefined;
  const objective = objectiveId ? detached.cards[objectiveId] : undefined;
  if (!guardId || !objectiveId || !guard || !objective || guardId === objectiveId) return state;
  if (objective.zone !== "staging" || printedOf(ctx.cards, objective.code).type !== "objective") return state;
  if (guard.zone !== "staging" && guard.zone !== "engaged") return state;
  // "Raider Flagship cannot guard objectives" (905301:A:3).
  if (flagged(state, guardId, "cannotGuard")) return state;
  // The objective's own guards are detached first and stay in the staging area as the cards they are (900401:A:2).
  const freed = instruction.replaceGuards ? objective.attachments.filter((id) => id !== guardId && detached.cards[id]?.guard === true).reduce((current, id) => unhost(current, id), detached) : detached;
  return guardWith(freed, guardId, objectiveId, instruction.stayEngaged === true);
}

/** The encounter card `guardId` (in the staging area, or engaged and returned to it) becomes the guard of `objectiveId`: attached to it, staying in the staging area. `stayEngaged`: an engaged guard keeps its engagement (nothing moves it, 12189:B:2). */
export function guardWith(state: ScenarioState, guardId: string, objectiveId: string, stayEngaged = false): ScenarioState {
  const guard = state.cards[guardId];
  if (!guard) return state;
  const returned = guard.zone === "engaged" && !stayEngaged ? updateCard(moveCard(state, guardId, { zone: "staging" }), guardId, { controller: null }) : state;
  return updateCard(attachTo(returned, guardId, objectiveId), guardId, { guard: true });
}
