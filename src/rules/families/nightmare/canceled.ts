// Rules: rr.cancel, rr.forced, rr.shadow-effects (data/rules/entries.json); ledger line 906706:A:1.
import type { ReduceContext } from "../../interpret/interpret.ts";
import type { Frame, ScenarioState } from "../../core/state.ts";
import { queueEvent } from "../../windows/queue.ts";
import { listenerInPlay } from "./guards.ts";

// An encounter card's own effect the first player canceled by paying (`cancel` on its record, 141077:A:2, 131051:A:2) is an "encounter card effect is canceled" like a canceled When Revealed or Shadow effect
// ("After an encounter card effect is canceled", 906706:A:1): a Shadow effect is heard as `shadowCanceled`, a When Revealed effect as `whenRevealedCanceled` and a Forced effect as `forcedCanceled`.
// The event is queued only while a card that listens is in play, so no other game changes.
export function announceEffectCanceled(state: ScenarioState, frame: Frame | undefined, ctx: ReduceContext): ScenarioState {
  if (!frame) return state;
  const trigger = frame.frame === "shadow" ? "shadowCanceled" : frame.frame === "whenRevealed" ? "whenRevealedCanceled" : frame.frame === "forced" ? "forcedCanceled" : null;
  if (!trigger || !listenerInPlay(state, trigger, ctx.effects)) return state;
  return queueEvent(state, { trigger, seat: state.firstPlayer, ...(trigger === "whenRevealedCanceled" && frame.cardId ? { subject: frame.cardId } : {}) });
}
