// What a standalone briefing reads when the quest is played for a progression (docs/brief.md, Progression): the deal (its tag and pool), the difficulties the quest offers, and the step it belongs to. Pure over run rows.
import type { Difficulty } from "../../catalog/scenario-data";
import { dealOf, difficultiesOf, type JudgedRun } from "../../campaign/progression/judge";
import { stepOfScenario } from "../../campaign/progression/paths";
import { deckInPool, type PacksOf } from "../../campaign/progression/pool";
import type { Progression } from "../../campaign/progression/row";
import type { ProgressionPath } from "../../campaign/progression/schema";
import type { ProgressionTag } from "../../campaign/run-facts/run-setup";
import { progressionProgress } from "./progress";

export type ProgressionBriefing = {
  progression: Progression;
  /** The name of the step the quest is printed in: the overline's second part. */
  stepName: string;
  /** The name of the step whose pool holds the deal: "Only cards up to ...". */
  poolStepName: string;
  /** The tag the run keeps and the packs the decks are held to; null for a quest the progression does not offer now (locked, coming later, or not in it). */
  deal: { tag: ProgressionTag; pool: ReadonlySet<string> } | null;
  /** The difficulties the quest offers in the progression: Nightmare only on a quest already won. The caller drops it where the scenario has no playable Nightmare deck. */
  difficulties: readonly Difficulty[];
};

export function progressionBriefing(input: { progression: Progression; path: ProgressionPath; wins: readonly JudgedRun[]; fanMade: boolean; scenarioId: string; playable?: (scenarioId: string) => boolean }): ProgressionBriefing {
  const { progression, path, wins, fanMade, scenarioId } = input;
  const progress = progressionProgress(progression, path, wins, fanMade, input.playable);
  const deal = dealOf(progression, path, progress, scenarioId, fanMade);
  return {
    progression,
    stepName: stepOfScenario(path, scenarioId)?.name ?? "",
    poolStepName: path.steps.find((step) => step.id === progress.poolStep)?.name ?? "",
    deal,
    difficulties: difficultiesOf(progress, scenarioId),
  };
}

/** For each deck that brings a card the pool does not hold, how many of its cards are outside it (the briefing's refusal row). A deck of the pool is not listed. */
export function laterCards(decks: readonly { id: string; heroes: readonly string[]; cards: readonly { code: string }[] }[], pool: ReadonlySet<string>, packsOf: PacksOf): ReadonlyMap<string, number> {
  const out = new Map<string, number>();
  for (const deck of decks) {
    const outside = deckInPool(deck.heroes, deck.cards.map((card) => card.code), pool, packsOf).length;
    if (outside > 0) out.set(deck.id, outside);
  }
  return out;
}
