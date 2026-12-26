// What a standalone briefing reads when the quest is played for a progression (docs/brief.md, Progression): the deal (its tag and pool), the difficulties the quest offers, and the step it belongs to. Pure over run rows.
import type { LoadoutSeat } from "../../campaign/loadout";
import type { Difficulty } from "../../catalog/scenario-data";
import { dealOf, difficultiesOf, type JudgedRun } from "../../campaign/progression/judge";
import { stepOfScenario } from "../../campaign/progression/paths";
import { broughtBy, choicesOf, deckInPool, reachOf, type PacksOf, type PoolReach } from "../../campaign/progression/pool";
import type { Progression } from "../../campaign/progression/row";
import type { ProgressionPath } from "../../campaign/progression/schema";
import type { ProgressionTag } from "../../campaign/run-facts/run-setup";
import { progressionProgress } from "./progress";

export type ProgressionBriefing = {
  progression: Progression;
  /** The name of the step the quest is printed in: the overline's second part. */
  stepName: string;
  /** How far the pool that holds the deal goes: "Only cards up to ...". */
  through: PoolReach;
  /** The tag the run keeps and the packs the decks are held to; null for a quest the progression does not offer now (locked, coming later, or not in it). */
  deal: { tag: ProgressionTag; pool: ReadonlySet<string> } | null;
  /** The difficulties the quest offers in the progression: Nightmare only on a quest already won. The caller drops it where the scenario has no playable Nightmare deck. */
  difficulties: readonly Difficulty[];
  /** For a quest locked behind others: the quest the player plays to open it (the progression's current one), which the locked state names and offers. Null for any other quest. */
  opensAfter: string | null;
};

export function progressionBriefing(input: { progression: Progression; path: ProgressionPath; wins: readonly JudgedRun[]; fanMade: boolean; scenarioId: string; playable?: (scenarioId: string) => boolean }): ProgressionBriefing {
  const { progression, path, wins, fanMade, scenarioId } = input;
  const progress = progressionProgress(progression, path, wins, fanMade, input.playable);
  const deal = dealOf(progression, path, progress, scenarioId, fanMade);
  const locked = progress.steps.some((step) => step.quests.some((quest) => quest.scenarioId === scenarioId && quest.locked));
  return {
    progression,
    stepName: stepOfScenario(path, scenarioId)?.name ?? "",
    through: reachOf(path, progress.poolStep, choicesOf(progression, fanMade)),
    deal,
    difficulties: difficultiesOf(progress, scenarioId),
    opensAfter: locked && progress.currentQuest !== scenarioId ? progress.currentQuest : null,
  };
}

/**
 * For each deck that brings a card the pool does not hold, how many of its cards are outside it (the briefing's refusal row). A deck of the pool is not listed.
 * `seatOf` is the seat the deck would deal (heroes, deck with the cards set aside, loot), so the row reads what the deal's gate reads (`broughtBy`, `deckInPool`).
 */
export function laterCards<D extends { id: string }>(decks: readonly D[], seatOf: (deck: D) => Pick<LoadoutSeat, "heroes" | "deck" | "loot">, pool: ReadonlySet<string>, packsOf: PacksOf): ReadonlyMap<string, number> {
  const out = new Map<string, number>();
  for (const deck of decks) {
    const brought = broughtBy(seatOf(deck));
    const outside = deckInPool(brought.heroes, brought.cards, pool, packsOf).length;
    if (outside > 0) out.set(deck.id, outside);
  }
  return out;
}
