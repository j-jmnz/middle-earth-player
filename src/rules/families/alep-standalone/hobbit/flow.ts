// Rules: alep.the-hobbit-resolution-effects, alep.the-hobbit-quest-structure, rr.forced (data/rules/entries.json); ledger lines 503024:A:1, 503024:B:3, 503003:A:2, 503057:A:1. How the main quest of The Hobbit moves: the Adventure objective turns back to
// its front, a held stage is flipped and a Resolution effect is triggered by a card, not by the stage that ends.
import type { Effect, InstructionOf } from "../../../../catalog/boundary.ts";

import { currentCause, UNATTRIBUTED } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { distinctChoices, inPlay, updateCard } from "../../../core/state.ts";
import { compareIds } from "../../../core/compare.ts";
import { pushCardEffects, pushEffectFrame } from "../../../interpret/effect-frames.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { askTarget } from "../../../windows/choices.ts";
import { startReveal } from "../../../windows/frames.ts";
import { effectsOf } from "../../../windows/listen.ts";
import { effectData } from "../../encounter/moves.ts";
import { recordSide, recordsOfFace } from "../../dreamchaser/faces.ts";
import type { Focus } from "../../index.ts";

/** The records of a card that are its Resolution effect: those the verb TriggerResolution runs (the timing `resolution`; no event announces them, and only a campaign card's are read by the campaign). */
export function resolutionEffects(state: ScenarioState, id: string, ctx: ReduceContext): readonly Effect[] {
  const card = state.cards[id];
  return card ? recordsOfFace(card, effectsOf(ctx, card.code)).filter((effect) => effect.timing === "resolution") : [];
}

/** The cards with a Resolution effect that the scope reaches: the cards in play (the staging area, the main quest, the objectives) or the main quest alone, in the order they entered play. */
function resolvers(state: ScenarioState, scope: "inPlay" | "mainQuest", ctx: ReduceContext): string[] {
  if (scope === "mainQuest") return state.questStage != null && resolutionEffects(state, state.questStage, ctx).length > 0 ? [state.questStage] : [];
  return Object.values(state.cards)
    .filter((card) => inPlay(card.zone) && resolutionEffects(state, card.id, ctx).length > 0)
    .sort((left, right) => left.enteredPlay - right.enteredPlay || compareIds(left.id, right.id))
    .map((card) => card.id);
}

/**
 * TriggerResolution: the set of cards is fixed when the trigger starts (`remaining` carries what is left) and a card that left play since no longer resolves. The first player chooses which resolves next when two or more are left; the effects resolve one
 * after the other, each before the effect that follows the trigger (alep.the-hobbit-resolution-effects).
 */
export function triggerResolution(state: ScenarioState, instruction: InstructionOf<"TriggerResolution">, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const left = (instruction.remaining ?? resolvers(state, instruction.scope, ctx)).filter((id) => state.cards[id] != null && inPlay(state.cards[id]?.zone ?? "removed") && resolutionEffects(state, id, ctx).length > 0);
  if (left.length === 0) return state;
  const options = distinctChoices(state, left);
  const chosen = focus.chosen != null && left.includes(focus.chosen) ? focus.chosen : options.length === 1 ? options[0] : undefined;
  if (chosen == null) return askTarget(state, { instruction: { ...instruction, remaining: left }, seat: state.firstPlayer, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, options);
  const rest = left.filter((id) => id !== chosen);
  const frame = { frame: "forced", sourceId: focus.sourceId, actor: state.firstPlayer, peril: false, effectId: effectData(state)?.effectId ?? "resolution", instructions: [{ ...instruction, remaining: rest }], cancel: null, blockCancel: null, cause: currentCause(steps, UNATTRIBUTED) } as const;
  const next = rest.length > 0 ? pushEffectFrame(state, frame, steps) : state;
  return pushCardEffects(next, "forced", chosen, state.firstPlayer, false, resolutionEffects(next, chosen, ctx), ctx, steps);
}

/** FlipToFront (503024:B:3): the source shows its side A again and the When Revealed effects of side A resolve for the first player, as for a card revealed. */
export function flipToFront(state: ScenarioState, sourceId: string | null, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const card = sourceId == null ? undefined : state.cards[sourceId];
  if (!card) return state;
  const flipped = updateCard(state, card.id, { face: "up" });
  const revealed = recordsOfFace(flipped.cards[card.id] ?? card, effectsOf(ctx, card.code)).filter((effect) => effect.timing === "whenRevealed");
  return revealed.length > 0 ? pushCardEffects(flipped, "whenRevealed", card.id, state.firstPlayer, false, revealed, ctx, steps) : flipped;
}

/** Whether the quest card holds the marker HoldStageFaceup ("Do not flip this card over", 503003:A:1): it arrives with side A up and keeps only its side A text until FlipHeldStage. */
export function holdsFaceup(ctx: ReduceContext, code: string): boolean {
  return effectsOf(ctx, code).some((effect) => effect.instructions.some((instruction) => instruction.verb === "HoldStageFaceup"));
}

/** The reveal of a stage that holds its face (the hook of stage-reveal.ts afterProgress): it shows side A, so only the text printed on side A works until it is flipped. */
export function holdStage(state: ScenarioState, cardId: string, ctx: ReduceContext): ScenarioState {
  const card = state.cards[cardId];
  return card && holdsFaceup(ctx, card.code) ? updateCard(state, cardId, { face: "A" }) : state;
}

/** FlipHeldStage (503003:A:2): the source stage shows side B, and the When Revealed effects printed on side B resolve. */
export function flipHeldStage(state: ScenarioState, sourceId: string | null, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const card = sourceId == null ? undefined : state.cards[sourceId];
  if (!card || card.face !== "A") return state;
  const flipped = updateCard(state, card.id, { face: "B" });
  const revealed = effectsOf(ctx, card.code).filter((effect) => effect.timing === "whenRevealed" && recordSide(effect) === "B");
  return revealed.length > 0 ? pushCardEffects(flipped, "whenRevealed", card.id, state.firstPlayer, false, revealed, ctx, steps) : flipped;
}

/** RevealByCode (503013:A:1): the set-aside card with the code is revealed by the first player as an encounter card (its objective, Great Eagles, goes where its type puts it). Nothing with none set aside. */
export function revealByCode(state: ScenarioState, instruction: InstructionOf<"RevealByCode">, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const id = state.setAside.find((aside) => state.cards[aside]?.code === instruction.code);
  return id == null ? state : startReveal(state, state.firstPlayer, ctx, steps, id);
}
