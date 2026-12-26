// Rules: faq.enemy-attacks-outside-combat, rr.defending-player (data/rules/entries.json); ledger lines 307059:A:2.
// Hankering Hobbit's When Revealed: an attack against the first player whose damage takes a Food token and discards the enemy. The effect waits for the end of the attack, so it goes on the attack itself (as AfterAttack does).
import type { Instruction } from "../../../../catalog/boundary.ts";

import { currentCause, UNATTRIBUTED } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { ScenarioState } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { enemyAttacksFirstPlayer } from "../../grapple/cards.ts";
import type { Focus } from "../../index.ts";

const DEALT = { kind: "dealt" } as const;
const AFTER: readonly Instruction[] = [
  // The actor of the attack's end is the player it was made against, who is "that player" even when the attack eliminates them and the first player token moves on.
  { verb: "PiesLoseFood", who: "actor", when: DEALT },
  { verb: "MoveEncounterCard", card: "self", to: "discard", when: DEALT },
];

export function attackForFood(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const begun = enemyAttacksFirstPlayer(state, focus.sourceId, ctx, steps);
  const attack = begun.pendingAttack;
  if (attack == null || attack.enemyId !== focus.sourceId || begun === state) return begun;
  return { ...begun, pendingAttack: { ...attack, after: [...(attack.after ?? []), ...AFTER], afterCause: currentCause(steps, UNATTRIBUTED) } };
}
