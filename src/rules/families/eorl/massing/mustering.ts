// Rules: rr.objective-cards, rr.reveal, rr.when, rr.then, rr.quest-advancement (data/rules/entries.json); ledger lines 305180:A:1, 305180:B:2, 305165:B:3, 305166:B:1.
//
// The Mustering side quests of Mustering of the Rohirrim (docs/scenarios/oaths-of-the-rohirrim/mustering-of-the-rohirrim.md, Readings: the Assassins, Orc-host Remnant, Írensaga and the side quests). RevealMustering: the first player chooses a set-aside Mustering side quest and reveals it;
// with `advanceIfNone` and none left, the main quest advances at once (the `advanceNow` mark the settle sweep of families/angmar/stage.ts reads). FlipMustering: the side quest just defeated (the event's subject, lying in the victory display) turns over to its side B in the staging area, an objective
// that stays in play, and its When Revealed effects resolve as the objective it now is. The trait of side B (Rohan, Mount, Condition) is a gained trait; the Objective Ally type is read from the card's back (core/printed.ts) and the objective type from `clueType` (clues.ts).
import type { Instruction } from "../../../../catalog/boundary.ts";

import { currentCause, UNATTRIBUTED } from "../../../core/cause.ts";
import type { EngineStep } from "../../../core/intents.ts";
import { printedOf } from "../../../core/printed.ts";
import { compareIds } from "../../../core/compare.ts";
import { updateCard, type ScenarioState } from "../../../core/state.ts";
import { moveCard } from "../../../core/zones.ts";
import { frameScope } from "../../../interpret/amounts.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { askTarget } from "../../../windows/choices.ts";
import { startReveal } from "../../../windows/frames.ts";
import { pushCardEffects } from "../../../interpret/effect-frames.ts";
import { effectsOf } from "../../../windows/listen.ts";
import { effectData } from "../../encounter/moves.ts";
import { recordsOfFace } from "../../dreamchaser/faces.ts";
import type { Focus } from "../../index.ts";
import { MUSTERING_CODES } from "../clues.ts";

export function revealMustering(state: ScenarioState, instruction: Instruction, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const options = state.setAside.filter((id) => printedOf(ctx.cards, state.cards[id]?.code ?? "").traits.includes("Mustering")).sort(compareIds);
  if (options.length === 0) {
    const stage = state.questStage;
    const advance = instruction.verb === "RevealMustering" && instruction.advanceIfNone === true && stage != null;
    return advance ? { ...state, modifiers: [...state.modifiers, { instanceId: stage, sourceId: stage, stat: "advanceNow", amount: 1, until: "endOfPhase" }] } : state;
  }
  const chosen = focus.chosen != null && options.includes(focus.chosen) ? focus.chosen : options.length === 1 ? options[0] : undefined;
  if (chosen == null) {
    if (!effectData(state)) return { ...state, failure: "RevealMustering needs a choice, and no effect is asking" };
    return askTarget(state, { instruction, seat: state.firstPlayer, chosen: null, cause: currentCause(steps, UNATTRIBUTED) }, options);
  }
  return startReveal(state, state.firstPlayer, ctx, steps, chosen);
}

export function flipMustering(state: ScenarioState, focus: Focus, ctx: ReduceContext, steps: EngineStep[]): ScenarioState {
  const id = frameScope(state, focus.seat, focus.sourceId).subject;
  const card = id ? state.cards[id] : undefined;
  // The trait side B prints (Host of Rohan: Rohan; Folcwine: Mount; Devoted Determination: Condition) is read from the card's back.
  const trait = card && MUSTERING_CODES.has(card.code) ? printedOf(ctx.cards, card.code).back?.traits?.[0] : undefined;
  if (!id || !card || trait == null || card.zone !== "victory") return state;
  const moved = updateCard(moveCard(state, id, { zone: "staging" }), id, { face: "B", controller: null, progress: 0, committed: false, exhausted: false });
  const kept = moved.modifiers.filter((modifier) => !(modifier.instanceId === id && modifier.stat === "currentQuest"));
  const flipped: ScenarioState = { ...moved, modifiers: [...kept, { instanceId: id, sourceId: id, stat: "traitGained", trait, amount: 1, until: "whileSourceInPlay" }] };
  // Its When Revealed effects, those of the side it now shows, resolve in the first player's name; a reveal would turn the card faceup again.
  const revealed = recordsOfFace(flipped.cards[id] ?? card, effectsOf(ctx, card.code)).filter((effect) => effect.timing === "whenRevealed");
  return revealed.length > 0 ? pushCardEffects(flipped, "whenRevealed", id, state.firstPlayer, false, revealed, ctx, steps) : flipped;
}
