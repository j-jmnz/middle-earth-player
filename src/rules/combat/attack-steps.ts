// Rules: rr.step-6-4-3, faq.enemy-attacks-outside-combat (data/rules/entries.json); ledger lines 308031:A:1, 50906:A:1, 08054:A:1. Whether the effect that makes an enemy attack has another attack to make: the first one then deals its damage before the second begins
// (PendingAttack `depth`, combat.ts beginEnemyAttack), also when its shadow effect waits for a player. attack-steps.test.ts fails on a catalog verb with Attack in its name that is in none of the three lists.
import type { ScenarioState } from "../core/state.ts";

/** The verbs that make an enemy attack now. */
export const MAKES_ATTACK: ReadonlySet<string> = new Set([
  "AlliesAttackControllers", "AttackActor", "AttackFirstPlayer", "AttackFromStaging", "AttackHighestWillpower", "AttackLakeTown", "AttackNalir", "AttackOtherPlayers", "AttackPerBlankShadow", "AttackPickedCharacter", "AttackPickedPlayer",
  "AttackScrollHolder", "AttackSeatWithMost", "AttackStage", "AttackWithPicked", "EngageDiscardedAndAttack", "FlipEliteAndAttack", "GollumAttacks", "GollumAttacksBilbo", "HelmAttacks", "ImmediateAttack", "ImmediateAttackBy", "ImmediateAttackEach",
  "NemesisAttacks", "OldforestActiveAttacks", "PiesAttackForFood", "StartShadowAttack",
]);

/** The verbs that change or follow the attack in progress ("after this attack, remove him from the game", 12093:A:1): they run while it still waits. */
export const ON_THIS_ATTACK: ReadonlySet<string> = new Set([
  "AfterAttack", "AssignAttackDamage", "AttachShadowToAttacker", "AttackOthersUndefended", "BarAttack", "CancelAttack", "ChooseAttackers", "EliminateAfterAttack", "LimitAttackersToPickedCost", "PreventAttacks", "ReadyAfterAttack", "RedirectAttack",
  "ResolveAttackAgainst", "SendAttackDamageToPicked", "ShadowAttacks",
]);

/** Verbs with Attack in their name that do neither: the players' attacks and a search. */
export const NO_ENEMY_ATTACK: ReadonlySet<string> = new Set(["AttackEnemy", "DeclareAttack", "FangsSearchHighestAttack", "OfferAttacks"]);

/** The first attack step in a value of an instruction, in printed order: true for one that makes an attack, false for one on the attack in progress, null with none. */
function firstAttackStep(value: unknown): boolean | null {
  if (value == null || typeof value !== "object") return null;
  const step = value as { verb?: string; afterThis?: boolean; cost?: unknown; attack?: unknown };
  if (step.verb != null) {
    if (ON_THIS_ATTACK.has(step.verb) || (step.verb === "ImmediateAttack" && step.afterThis === true)) return false;
    // Two verbs make an attack by an option (904205:A:2, 902909:A:1).
    if (MAKES_ATTACK.has(step.verb) || (step.verb === "SafeTravelCost" && step.cost === "attack") || (step.verb === "EngageAttachedEnemy" && step.attack === true)) return true;
  }
  for (const part of Object.values(value)) {
    const found = firstAttackStep(part);
    if (found != null) return found;
  }
  return null;
}

/** Whether the next attack step the running effects hold, the top one first, is another attack. An additional attack begins from the first attack's own frame, over the effect that has more to make (08054:A:2 in 08054:A:1). */
export function attacksAgain(state: ScenarioState): boolean {
  for (const frame of [...state.stack].reverse()) {
    if (frame.data.kind !== "effect") continue;
    for (const item of frame.data.queue) {
      const found = firstAttackStep(item.instruction);
      if (found != null) return found;
    }
  }
  return false;
}
