// Rules: rr.travel, faq.enemy-attacks-outside-combat, rr.attacks-outside-the-combat-phase, rr.search, rr.guarded, mec108.objective-locations, rr.running-out-of-cards (data/rules/entries.json); ledger lines 904201:A:2, 904203:A:1, 904205:A:1.
// The steps of the Across the Ettenmoors Nightmare cards that move or attack: the engagement and the attack paid as a Travel cost (safe-travel.ts builds them), and the safe location discarded for and attached to the side quest the stage revealed.
import type { Instruction } from "../../../catalog/boundary.ts";

import { beginEnemyAttack } from "../../combat/combat.ts";
import type { EngineStep } from "../../core/intents.ts";
import { printedOf } from "../../core/printed.ts";
import { inPlay, updateCard, type ScenarioState } from "../../core/state.ts";
import { moveCard } from "../../core/zones.ts";
import { attackBarred } from "../../interpret/constants.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { topFrame } from "../../windows/windows.ts";
import { lastPicked, seatOf } from "../../interpret/player-verbs.ts";
import { engageEnemyWithSeat } from "../captured/play.ts";
import { dealAttackShadow } from "../defense/listen.ts";
import { guardWith } from "../objectives/guard.ts";
import { isSafeLocation } from "../angmar/safe.ts";
import { moveEncounter } from "../encounter/moves.ts";
import type { Focus } from "../index.ts";

type Verb<Name extends Instruction["verb"]> = Extract<Instruction, { verb: Name }>;

/** SafeTravelCost with a card: `engage` the player the last pick chose engages the enemy (no check; nothing when it is no longer in the staging area), `attack` the enemy makes an immediate attack against the player it is engaged with, with a shadow card of its own. A marker with no card does nothing. */
export function safeTravelStep(state: ScenarioState, instruction: Verb<"SafeTravelCost">, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const id = instruction.cardId;
  const enemy = id ? state.cards[id] : undefined;
  if (!id || !enemy) return state;
  if (instruction.cost === "engage") {
    const seat = seatOf(lastPicked(state));
    return seat != null && enemy.zone === "staging" ? engageEnemyWithSeat(state, id, seat) : state;
  }
  if (instruction.cost !== "attack" || enemy.zone !== "engaged" || enemy.controller == null || state.seats[enemy.controller]?.eliminated || attackBarred(state, id, enemy.controller)) return state;
  const begun = beginEnemyAttack(dealAttackShadow(state, id, ctx, steps), enemy.controller, id, ctx, steps, { fromStaging: false });
  return begun.pendingAttack ? { ...begun, pendingAttack: { ...begun.pendingAttack, immediate: true } } : begun;
}

/** DiscardUntilSafeGuard: see the schema entry. */
export function discardUntilSafeGuard(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  // The side quest this stage's own When Revealed just revealed; a stage that revealed none leaves the location unguarded (904201:A:2).
  const data = topFrame(state)?.data;
  const stage = data?.kind === "effect" ? data.subject : undefined;
  const quest = stage != null && state.revealedSideQuest?.by === stage ? state.revealedSideQuest.quest : undefined;
  let next = state;
  let found: string | undefined;
  while (found == null && next.encounterDeck.length > 0) {
    const top = next.encounterDeck[0];
    if (!top) break;
    next = updateCard(moveCard(next, top, { zone: "encounterDiscard" }), top, { face: "up" });
    if (isSafeLocation(next, top, ctx) && printedOf(ctx.cards, next.cards[top]?.code ?? "").type !== "enemy") found = top;
  }
  if (found == null) return next;
  const staged = moveEncounter(next, found, "staging", focus.seat, ctx, steps);
  return quest != null && inPlay(staged.cards[quest]?.zone ?? "removed") ? guardWith(staged, quest, found) : staged;
}
