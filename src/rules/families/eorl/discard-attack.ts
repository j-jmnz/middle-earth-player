// Rules: rr.attacks-outside-the-combat-phase, faq.enemy-attacks-outside-combat, rr.step-6-4-1, rr.defending-player (data/rules/entries.json); ledger lines 301034:A:1, 301034:A:2.
//
// "The topmost enemy in the encounter discard pile engages you and makes an immediate attack. You must declare the ready character you control with the highest Willpower as the defender" (docs/scenarios/oaths-of-the-rohirrim/the-aldburg-plot.md, Readings, 301034:A:1):
// the enemy lying highest in the discard pile enters play engaged with the actor and attacks at once, and the attack holds `mustDefend` "willpower" (armies/defender.ts): only the ready characters of the defending player with the highest Willpower may be declared, and the
// attack is not left undefended while one can defend. One attack is in progress at a time (families/defense/shadow-attack.ts), so as a Shadow effect the enemy engages at once and its attack follows the attack in progress (recommended in the scenario file).
import type { Instruction } from "../../../catalog/boundary.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { ScenarioState } from "../../core/state.ts";
import { printedOf } from "../../core/printed.ts";
import { attackWith } from "../attack/immediate.ts";
import { moveEncounter } from "../encounter/moves.ts";
import type { Focus } from "../index.ts";

type Verb = Extract<Instruction, { verb: "EngageDiscardedAndAttack" }>;

export function engageDiscardedAndAttack(state: ScenarioState, instruction: Verb, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  let current = state;
  let id = instruction.enemy;
  if (id == null) {
    id = [...state.encounterDiscard].reverse().find((candidate) => state.cards[candidate] != null && printedOf(ctx.cards, state.cards[candidate]!.code).type === "enemy");
    if (!id) return state;
    current = moveEncounter(state, id, "engaged", focus.seat, ctx, steps);
    // Guarded Hall's Travel Action (304139:A:2): the enemy only engages the actor, no attack follows.
    if (instruction.noAttack) return current;
    const attack = current.pendingAttack;
    // An attack is in progress (a Shadow effect): this one starts when it has ended.
    if (attack) return { ...current, pendingAttack: { ...attack, after: [...(attack.after ?? []), { ...instruction, enemy: id }] } };
  }
  const begun = attackWith(current, id, ctx, steps);
  const attack = begun.pendingAttack;
  return attack && instruction.defender === "highestWillpower" ? { ...begun, pendingAttack: { ...attack, mustDefend: "willpower" } } : begun;
}
