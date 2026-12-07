// Rules: rr.damage, alep.faq-300071 (data/rules/entries.json); ledger lines of The Horse Lord's Ire (data/printed/oaths-of-the-rohirrim.json).
// The shared pieces of this scenario's lines tests (lines.test.ts, mounts.test.ts): the codes, a table from a layout and what a card holds.
import type { Effect, Instruction } from "../../../catalog/boundary.ts";
import { ruleCause } from "../../../rules/core/cause.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { settle } from "../../../rules/engine/machine.ts";
import type { ReduceContext } from "../../../rules/interpret/interpret.ts";
import { pushEffectFrame } from "../../../rules/interpret/effect-frames.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { idOf, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";

export const ID = "the-horse-lords-ire";
export const STEEDS = "300071";
export const FLINTHOOF = "300072";
export const BRIGHTMANE = "300073";
export const FELAROF = "300074";
export const THRUK = "300075";
export const POUNCER = "300079";
export const PASTURE = "300080";
export const STAGE_1 = "300091";
export const STAGE_2 = "300092";
export const STAGE_3 = "300093";
// A card of the Ambush deck that is not vast and is no Mount: a plain location the tests can place.
export const FARMHOUSE = "300031";
export const table = (layout: Layout, effects: readonly Effect[], extra: readonly string[] = [FARMHOUSE, "300001"]) => tableFromLayout(ID, { stage: STAGE_1, ...layout }, { effects, extra });
export const damageOf = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.damage ?? 0;

/** The instructions as one effect frame of the first player (of the card `sourceId` when given: an encounter card's damage reaches a card that is immune to player card effects), settled: the way a card's own record runs them (a Pick before the verb that acts on what it picked). */
export function inFrame(state: ScenarioState, ctx: ReduceContext, instructions: readonly Instruction[], seat = 0, sourceId: string | null = null): ScenarioState {
  const steps: EngineStep[] = [];
  const pushed = pushEffectFrame({ ...state, window: null, mode: "stopped" }, { frame: "ResolveEffect", sourceId, actor: seat, peril: false, effectId: "test", instructions: [...instructions], picked: [], cancel: null, blockCancel: null, cause: ruleCause("rr.damage") }, steps);
  return settle(pushed, ctx, steps);
}
/** 20 damage on the hero of that printed name. */
export const KILL = (name: string): Instruction[] => [{ verb: "Pick", pick: { type: "hero", control: "any", names: [name] } }, { verb: "DamageCard", amount: 20, target: "picked" }];
