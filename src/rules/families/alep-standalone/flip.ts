// Rules: alep.saga-rules-the-scouring-of-the-shire, rr.forced (data/rules/entries.json); ledger lines 500016:A:2 to 500022:A:3. An encounter side quest of The Scouring of the Shire flips over and is revealed: it shows side B in the staging area and the When Revealed effects of side B resolve in the first player's name
// (the Roused Hobbits). `flipsToBackWhenDefeated` reads the marker record `FlipToBackWhenDefeated`, which defeatSideQuest (families/sidequests/quest.ts) asks; `flipToBack` is the verb `FlipToBack` and what defeatSideQuest does for the marker.
import type { EngineStep } from "../../core/intents.ts";
import { inPlay, updateCard, type ScenarioState } from "../../core/state.ts";
import { pushCardEffects } from "../../interpret/effect-frames.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { effectsOf } from "../../windows/listen.ts";
import { recordsOfFace } from "../dreamchaser/faces.ts";
import { hasSideB, sideBCode } from "../fellsummer/side-b.ts";

/** Whether a side quest with this code holds the marker `FlipToBackWhenDefeated`. */
export function flipsToBackWhenDefeated(ctx: ReduceContext, code: string): boolean {
  return effectsOf(ctx, code).some((effect) => effect.instructions.some((instruction) => instruction.verb === "FlipToBackWhenDefeated"));
}

/** The card shows side B, unclaimed, with no progress and no longer the current quest, and its side B's When Revealed effects resolve (a reveal would turn it faceup again). A card already on side B is left as it is. */
export function flipToBack(state: ScenarioState, id: string, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const card = state.cards[id];
  if (!card || card.face === "B") return state;
  // Shared engine: a card whose side B is another card takes its code (fellsummer/side-b.ts).
  const flipped0 = updateCard(state, id, { ...(hasSideB(card.code) ? { code: sideBCode(card.code) } : {}), face: "B", controller: null, progress: 0, committed: false, exhausted: false });
  const flipped: ScenarioState = { ...flipped0, modifiers: flipped0.modifiers.filter((modifier) => !(modifier.instanceId === id && modifier.stat === "currentQuest")) };
  const revealed = recordsOfFace(flipped.cards[id] ?? card, effectsOf(ctx, card.code)).filter((effect) => effect.timing === "whenRevealed");
  return revealed.length > 0 ? pushCardEffects(flipped, "whenRevealed", id, state.firstPlayer, false, revealed, ctx, steps) : flipped;
}

/** FlipToBack: the source flips, or with `target` the card in play with that code ("Flip Shadows of Terror over, Found side faceup", 501012:A:1). */
export function flipTarget(state: ScenarioState, target: string | undefined, sourceId: string | null, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const id = target == null ? sourceId : Object.values(state.cards).find((card) => card.code === target && inPlay(card.zone))?.id;
  return id ? flipToBack(state, id, ctx, steps) : state;
}
