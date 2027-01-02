// What a standalone briefing reads when the quest is played for a progression (docs/brief.md, Progression): the deal (its tag and pool), the difficulties the quest offers, and the step it belongs to. Pure over run rows.
import type { LoadoutSeat } from "../../campaign/loadout";
import type { Difficulty } from "../../catalog/scenario-data";
import { dealOf, difficultiesOf, questOf, stepOfWin, type JudgedRun, type Playable } from "../../campaign/progression/judge";
import { stepOfScenario } from "../../campaign/progression/paths";
import { broughtBy, choicesOf, deckInPool, reachOf, type PacksOf, type PoolReach } from "../../campaign/progression/pool";
import type { Progression } from "../../campaign/progression/row";
import type { ProgressionPath } from "../../campaign/progression/schema";
import type { ProgressionTag } from "../../campaign/run-facts/run-setup";
import { progressionProgress } from "./progress";

export type ProgressionBriefing = {
  progression: Progression;
  /** The name of the step the quest is printed in: the overline's second part. The Nightmare step's for a briefing opened at that step. */
  stepName: string;
  /** Whether the briefing is for the quest of a Nightmare step: asked for, and a Nightmare step holds the quest. The screen words the quest by this, not by its route. */
  nightmare: boolean;
  /** The name of the Nightmare step that holds the quest, which the overline reads while the difficulty is Nightmare; null on a path with none. */
  nightmareStepName: string | null;
  /** How far the pool that holds the deal goes: "Only cards up to ...". */
  through: PoolReach;
  /** The tag the run keeps and the packs the decks are held to; null for a quest the progression does not offer now (locked, coming later, or not in it). */
  deal: { tag: ProgressionTag; pool: ReadonlySet<string> } | null;
  /** The difficulties the quest offers in the progression (`difficultiesOf`), Nightmare alone for a briefing opened at a Nightmare step. The caller drops Nightmare where the scenario has no playable deck. */
  difficulties: readonly Difficulty[];
  /** For a quest locked behind others: the quest the player plays to open it (the progression's current one), which the locked state names and offers. Null for any other quest. */
  opensAfter: { scenarioId: string; nightmare: boolean } | null;
};

/** `nightmare`: the briefing is opened for the quest of a Nightmare step, which deals Nightmare alone. It is ignored where no Nightmare step holds the quest. */
export function progressionBriefing(input: { progression: Progression; path: ProgressionPath; wins: readonly JudgedRun[]; fanMade: boolean; scenarioId: string; nightmare?: boolean; playable?: Playable }): ProgressionBriefing {
  const { progression, path, wins, fanMade, scenarioId } = input;
  const progress = progressionProgress(progression, path, wins, fanMade, input.playable);
  const nightmareStep = stepOfWin(path.steps, scenarioId, "Nightmare");
  const nightmare = input.nightmare === true && nightmareStep !== undefined;
  const all = difficultiesOf(progress, scenarioId);
  const difficulties = nightmare ? all.filter((difficulty) => difficulty === "Nightmare") : all;
  const deal = difficulties.length === 0 ? null : dealOf(progression, path, progress, scenarioId, fanMade);
  const locked = questOf(progress, scenarioId, nightmare)?.locked === true;
  // The current quest is not named as the way to itself. A quest and its Nightmare quest are two.
  const { currentQuest, currentNightmare } = progress;
  return {
    progression,
    nightmare,
    stepName: (nightmare ? nightmareStep : stepOfScenario(path, scenarioId))?.name ?? "",
    nightmareStepName: nightmareStep?.name ?? null,
    through: reachOf(path, progress.poolStep, choicesOf(progression, fanMade)),
    deal,
    difficulties,
    opensAfter: locked && currentQuest !== null && (currentQuest !== scenarioId || currentNightmare !== nightmare) ? { scenarioId: currentQuest, nightmare: currentNightmare } : null,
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
