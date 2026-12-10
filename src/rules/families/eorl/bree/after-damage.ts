// Rules: rr.delayed-effects, rr.step-6-4-3, rr.damage (data/rules/entries.json); ledger line 303081:A:1.
// "After this attack damages a single hero, the controller of that hero may ...": the effect an `AfterAttack` with `onDamage` left on the attack runs right after the combat damage is placed, before the Responses to that damage are heard
// (rr.delayed-effects). It runs in a frame of the attacker's, with the hero the attack damaged as the other card and the damage it held before the attack as `damageBase`, so `dealt` is read when the effect asks; the attack waits for the frame (resumeAttack, step `settled`) and then goes on.
import type { EngineStep } from "../../../core/intents.ts";
import type { ScenarioState } from "../../../core/state.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { pushEffectFrame } from "../../../interpret/effect-frames.ts";
import { afterTarget } from "../../defense/damage.ts";

/** The combat hook `damaged`, after the announcements: pushes the effect left for the damage, once. Inert when the attack holds none. */
export function afterDamageEffect(before: ScenarioState, after: ScenarioState, _ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const attack = after.pendingAttack;
  const waiting = attack?.onDamage ?? [];
  if (!attack || waiting.length === 0) return after;
  const { onDamage: _done, ...rest } = attack;
  const other = afterTarget(attack);
  // The damage that card held before the attack: what the attack dealt is read when the effect asks, after the Responses to the damage (`dealtOf`).
  const base = other ? before.cards[other]?.damage ?? 0 : 0;
  const waits: ScenarioState = { ...after, pendingAttack: { ...rest, awaiting: "settled", awaitDepth: after.stack.length } };
  return pushEffectFrame(
    waits,
    {
      frame: "shadow",
      sourceId: attack.enemyId,
      actor: attack.seat,
      peril: false,
      effectId: `${attack.enemyId}:afterDamage`,
      instructions: waiting.map((one) => one.instruction),
      causes: waiting.map((one) => one.cause),
      holdsEvents: "followUps",
      cancel: null,
      blockCancel: null,
      ...(other ? { other } : {}),
      ...(other ? { damageBase: base } : {}),
    },
    steps,
  );
}
