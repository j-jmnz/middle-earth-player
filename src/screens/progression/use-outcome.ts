// The progression a standalone outcome belongs to and what it says (outcome.ts): read for the game, from the saved row and the run records.
import { shownNameOf, useSpanishNames } from "../../play/cards/spanish/card-names";
import { useMemo } from "react";

import type { Difficulty } from "../../catalog/scenario-data";
import { CORE_CAMPAIGN } from "../../campaign/progression/bonus";
import type { JudgedRun } from "../../campaign/progression/judge";
import { findProgressionPath } from "../../campaign/progression/paths";
import type { Progression } from "../../campaign/progression/row";
import type { ProgressionTag } from "../../campaign/run-facts/run-setup";
import { campaignOf, campaignOfScenario } from "../data/campaign-data";
import { useDatabases } from "../data/databases";
import { openCampaignIds } from "./data";
import { useProgressions } from "../data/progression-store";
import { poolOf } from "../pool/cache";
import { inShownOrder } from "../pool/filter";
import { useFanMadeOn } from "./computed";
import { cardsOfPacks } from "./names";
import { namedCards, progressionOutcome, type ProgressionOutcome } from "./outcome";
import { useWonRuns } from "./use-wins";

export type GameOfProgression = { tag: ProgressionTag; scenarioId: string; result: "won" | "lost"; difficulty: Difficulty };

export type OutcomeRead = { progression: Progression; outcome: ProgressionOutcome; /** The name of the campaign that holds the quest, for the line that says this win does not count in it. */ campaignName: string | null };

/** What the outcome says for a game dealt for a progression: null for any other game, and for a progression the device no longer holds (or whose path this build does not know). `pending` is the game's own run while it is not written. */
export function useProgressionOutcome(game: GameOfProgression | null, pending: JudgedRun | null): OutcomeRead | null {
  const { catalog, user } = useDatabases();
  const progressions = useProgressions();
  const progression = game ? progressions.find((item) => item.id === game.tag.id) : undefined;
  const tagged = progression !== undefined;
  const wins = useWonRuns(user, tagged);
  const campaigns = useMemo(() => (tagged ? openCampaignIds(user) : new Set<string>()), [user, tagged]);
  const fanMade = useFanMadeOn();
  const pool = poolOf(catalog);
  const names = useSpanishNames();
  return useMemo(() => {
    const path = progression ? findProgressionPath(progression.path) : undefined;
    if (!game || !progression || !path) return null;
    const box = campaignOfScenario(game.scenarioId);
    const outcome = progressionOutcome({
      progression,
      path,
      scenarioId: game.scenarioId,
      result: game.result,
      difficulty: game.difficulty,
      wins,
      pending,
      fanMade,
      campaignOpen: box !== null && campaigns.has(box.id),
      campaignQuests: campaignOf(CORE_CAMPAIGN)?.scenarios ?? [],
      newCards: (packs) => namedCards(inShownOrder(cardsOfPacks(pool, packs), names).map((card) => ({ typeCode: card.typeCode, name: shownNameOf(names)(card.code, card.name) }))),
    });
    return { progression, outcome, campaignName: box?.name ?? null };
  }, [game, progression, wins, campaigns, pending, pool, fanMade, names]);
}
