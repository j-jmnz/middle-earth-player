// Rules: rr.forced, rr.triggering-condition, rr.current-quest, rm.hinder (data/rules/entries.json); ledger lines 903005:A:1, 903002:A:1.
// Tangled Forest: "After any amount of progress is removed from the current quest" is heard once for each removal, however it was made (Hinder, a card effect, a Shadow effect). Every removal logs a negative progress step on the card (takeProgressOff and its few twins), so the settle step
// reads the new steps and announces those on the current quest card, with the amount removed. A removal from a location, the active one included, is no removal from the quest. Only a game with a record that hears the trigger does the work (families/encounter/reveal.ts listens).
import type { EngineStep } from "../../core/intents.ts";
import type { ScenarioState } from "../../core/state.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { queueEvent } from "../../windows/queue.ts";
import { listens } from "../encounter/reveal.ts";
import { currentQuestId } from "../wilderland/night-quest.ts";

// The steps this call of settle has already looked at, per step list.
const SEEN = new WeakMap<object, number>();

/** The settle step: each step that took progress off the current quest card is announced once as `questProgressRemoved`, about no card (every card in play hears it), with its amount (the effect's X). */
export function announceProgressRemoved(state: ScenarioState, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const from = Math.min(SEEN.get(steps) ?? 0, steps.length);
  SEEN.set(steps, steps.length);
  if (steps.length === from || !listens(state, ctx, "questProgressRemoved")) return state;
  const quest = currentQuestId(state) ?? state.questStage;
  let next = state;
  for (const step of steps.slice(from)) {
    if (step.kind !== "progress" || step.amount >= 0 || step.targetId !== quest) continue;
    next = queueEvent(next, { trigger: "questProgressRemoved", seat: null, amount: -step.amount });
  }
  return next;
}
