// Rules: rr.quest-cards-quest-deck, rr.winning-the-game, rr.quest-advancement, faq.progress-without-advancing (data/rules/entries.json).
//
// How the current quest stage is won when it has no quest points to fill: the printed line of the record that wins the game,
// on the stage or on a card in play or in staging (The Ringwraiths Attack, 141027:B:1; Bucklebury Ferry, 141035:A:4). The
// line is the card's printed text from the ledger, never booklet prose.
import type { Instruction } from "../../catalog/boundary.ts";
import { effectsOf } from "../../rules/windows/listen.ts";
import { placeQuestProgress, questPointsOf } from "../../rules/quest/quest.ts";
import type { EngineStep } from "../../rules/core/intents.ts";
import { restricted } from "../../rules/interpret/restrictions.ts";
import type { ReduceContext, ScenarioState } from "../../rules/engine/reduce.ts";
import { inPlay, type CardInstance } from "../../rules/core/state.ts";
import { stageTurnsProgressIntoDiscards } from "./hobbit/roast-mutton.ts";

/**
 * The quest points progress fills on this quest stage, or null when progress never defeats it: it prints none, or has 0 and the
 * stage cannot be advanced now, so it is won some other way ("Don't Leave the Path!", 01121:B:2, cannot be advanced: the players win by defeating Ungoliant's Spawn).
 * Progress may still be placed on it; the table does not count it against a target.
 */
export function stagePoints(game: ScenarioState, stage: CardInstance, ctx: ReduceContext): number | null {
  // Stage 2B of We Must Away, Ere Break of Day turns its progress into discards: no strip (hobbit/roast-mutton.ts).
  if (stageTurnsProgressIntoDiscards(game, stage)) return null;
  const points = questPointsOf(game, stage, ctx.cards);
  // A stage at 0 that may still advance (Surprise Attack, 41005:B:2, 4 for each enemy) still fills with progress.
  return points === 0 && restricted(game, ctx, "advance").length > 0 ? null : points;
}

/** The progress the stage would hold after `progress` is placed on the current quest, as the engine places it on a copy: the active location takes its share first, so only the rest lands on the stage (`placeQuestProgress`). */
export function progressOnStage(game: ScenarioState, ctx: ReduceContext, stage: CardInstance, progress: number): number {
  const steps: EngineStep[] = [];
  placeQuestProgress(game, progress, ctx.cards, steps, () => false, true);
  return stage.progress + steps.reduce((sum, step) => sum + (step.kind === "progress" && step.targetId === stage.id ? step.amount : 0), 0);
}

/**
 * The printed line that holds the quest stage back while a card says the players cannot advance ("Players cannot defeat this stage
 * while any Hill Troll cards are in play", 01126:B:2), or null when nothing holds it. Progress still goes on it past its quest points
 * meanwhile (faq.progress-without-advancing), and it advances once nothing holds it (rr.quest-advancement). A stage 4 of Foundations of Stone is held by its own Forced line ("join another player at the beginning of the travel phase",
 * 04114:B:2): the stage is complete at its quest points and waits for the travel phase.
 */
export function advanceHold(game: ScenarioState, ctx: ReduceContext, line: (id: string) => string | null): string | null {
  for (const rule of restricted(game, ctx, "advance")) {
    const code = game.cards[rule.sourceId]?.code;
    const effect = (code == null ? [] : effectsOf(ctx, code)).find((item) => (item.timing === "constant" && item.instructions.some((instruction) => instruction.verb === "Restrict" && instruction.what === "advance")) || (item.timing === "forced" && item.instructions.some((instruction) => instruction.verb === "JoinAnotherPlayer" && instruction.holdsStage === true)));
    const text = effect?.lines[0] ? line(effect.lines[0]) : null;
    if (text) return text;
  }
  return null;
}

/** A quest stage's printed lines but its When Revealed ones: how it is won or held ("The players must find and defeat Ungoliant's Spawn to win this game", 01121:B:2), or null. */
export function stageText(ctx: ReduceContext, code: string, line: (id: string) => string | null): string | null {
  const ids = [...new Set(effectsOf(ctx, code).filter((effect) => effect.timing !== "whenRevealed").flatMap((effect) => effect.lines))].sort();
  const text = ids.flatMap((id) => line(id) ?? []).join(" ");
  return text === "" ? null : text;
}

// A win is an instruction that wins the game, one a Choose option holds, or one a Delay holds ("When Cold-Drake is defeated, the players win the game", 19025:B:3).
function wins(instructions: readonly Instruction[]): boolean {
  return instructions.some((instruction) => instruction.verb === "WinGame" || (instruction.verb === "Delay" && wins(instruction.instructions)) || ("options" in instruction && Array.isArray(instruction.options) && instruction.options.some((option: { instructions?: readonly Instruction[] }) => wins(option.instructions ?? []))));
}

/** The printed line that says how the stage is won, or null when the stage fills with progress (or nothing says). */
export function questObjective(game: ScenarioState, ctx: ReduceContext, line: (id: string) => string | null): string | null {
  const stage = game.questStage ? game.cards[game.questStage] : undefined;
  if (!stage || stagePoints(game, stage, ctx) != null) return null;
  const codes = new Set([stage.code, ...Object.values(game.cards).filter((card) => card.face !== "down" && (inPlay(card.zone) || card.zone === "staging")).map((card) => card.code)]);
  for (const effect of ctx.effects) {
    if (!codes.has(effect.cardCode) || !wins(effect.instructions)) continue;
    const text = effect.lines[0] ? line(effect.lines[0]) : null;
    if (text) return text;
  }
  return null;
}
