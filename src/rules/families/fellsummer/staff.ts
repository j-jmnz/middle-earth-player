// Rules: rr.action, rr.exhausted, rr.the-word-choose (data/rules/entries.json); ledger lines 308011:B:1, 308011:B:2.
// The Staff attachments Rods of the Five reads: the card an attachment is on is readied or exhausted with it, and the Staff's own action runs without its cost, the actor choosing two different options of it.
import { unblanked } from "../attachments/hold.ts";
import type { Instruction } from "../../../catalog/boundary.ts";
import { currentCause, UNATTRIBUTED } from "../../core/cause.ts";
import { exhaustCard, lastPicked, readyCard } from "../../interpret/player-verbs.ts";
import { resolveAmount } from "../../interpret/amounts.ts";
import { pushEffectFrame } from "../../interpret/effect-frames.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ScenarioState } from "../../core/state.ts";
import { effectsOf } from "../../windows/listen.ts";
import type { Focus } from "../index.ts";

type Choose = Extract<Instruction, { verb: "Choose" }>;

/** HostOfPicked: the card the last picked attachment is attached to is readied or exhausted. */
export function hostOfPicked(state: ScenarioState, instruction: Extract<Instruction, { verb: "HostOfPicked" }>, ctx: ReduceContext): ScenarioState {
  const hostId = state.cards[lastPicked(state)]?.host;
  if (!hostId || !state.cards[hostId]) return state;
  return instruction.act === "ready" ? readyCard(state, hostId, false, ctx.cards) : exhaustCard(state, hostId);
}

/** The first Choose of the card's first Action record, or null. */
function staffChoice(state: ScenarioState, id: string, ctx: ReduceContext): Choose | null {
  const card = state.cards[id];
  if (!card) return null;
  for (const effect of unblanked(state, id, effectsOf(ctx, card.code), ctx.cards)) {
    if (effect.timing !== "action") continue;
    for (const instruction of effect.instructions) if (instruction.verb === "Choose") return instruction;
  }
  return null;
}

/** ResolveStaffOptions: a frame of the Staff opens with `count` Chooses of its action, each offering the options the earlier ones left. */
export function resolveStaffOptions(state: ScenarioState, instruction: Extract<Instruction, { verb: "ResolveStaffOptions" }>, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const staffId = lastPicked(state);
  const staff = state.cards[staffId];
  const choice = staffChoice(state, staffId, ctx);
  if (!staff || !choice) return state;
  const count = resolveAmount(state, instruction.count, { actor: focus.seat, sourceId: focus.sourceId }, ctx);
  const chooses: Choose[] = Array.from({ length: Math.min(count, choice.options.length) }, () => ({ ...choice, different: true }));
  return pushEffectFrame(state, { frame: "ResolveEffect", sourceId: staffId, actor: focus.seat, peril: false, effectId: `${staff.code}:staff-options`, instructions: chooses, cancel: null, blockCancel: null, cause: currentCause(steps, UNATTRIBUTED) }, steps);
}
