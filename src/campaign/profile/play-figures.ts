// What happened in the games, from the `play` facts (docs/plans/anonymous-statistics.md, 1. The profile). Only a run whose facts read counts
// (`games` says how many), and a figure a fact set of an older version lacks (`questSizes`, before version 3) leaves that run out of it.
import type { ReadRun } from "./run.ts";

export const TRAIT_LIMIT = 5;
export const DEADLY_LIMIT = 5;

export type DeadlyQuest = { scenarioId: string; games: number; heroesDestroyed: number; perGame: number };

export type PlayFigures = {
  /** The games whose facts read, and the games in all. */
  games: number;
  of: number;
  enemies: number;
  byPhase: { phase: string; destroyed: number }[];
  byTrait: { trait: string; destroyed: number }[];
  biggestAttack: number;
  explored: number;
  /** The most characters committed to one quest that succeeded, or null when no run kept it. */
  largestPush: number | null;
  heroesDestroyed: number;
  alliesDestroyed: number;
  /** The quests that destroyed the most heroes for each game, only those that destroyed any. */
  deadliest: DeadlyQuest[];
};

const ranked = (map: Map<string, number>): [string, number][] => [...map].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

export function playFiguresOf(runs: readonly ReadRun[]): PlayFigures | null {
  const phases = new Map<string, number>();
  const traits = new Map<string, number>();
  const quests = new Map<string, { games: number; heroes: number }>();
  let games = 0;
  let enemies = 0;
  let biggest = 0;
  let explored = 0;
  let push: number | null = null;
  let heroes = 0;
  let allies = 0;
  for (const { run, play } of runs) {
    if (!play) continue;
    games += 1;
    enemies += play.destroyed;
    for (const [phase, n] of Object.entries(play.byPhase)) phases.set(phase, (phases.get(phase) ?? 0) + n);
    for (const [trait, n] of Object.entries(play.byTrait)) traits.set(trait, (traits.get(trait) ?? 0) + n);
    biggest = Math.max(biggest, play.biggestAttack);
    explored += play.explored;
    if (play.questSizes && play.questSizes.length > 0) push = Math.max(push ?? 0, ...play.questSizes);
    heroes += play.heroesDestroyed;
    allies += play.alliesDestroyed;
    const quest = quests.get(run.scenarioId) ?? { games: 0, heroes: 0 };
    quests.set(run.scenarioId, { games: quest.games + 1, heroes: quest.heroes + play.heroesDestroyed });
  }
  if (games === 0) return null;
  return {
    games,
    of: runs.length,
    enemies,
    byPhase: ranked(phases).map(([phase, destroyed]) => ({ phase, destroyed })),
    byTrait: ranked(traits).slice(0, TRAIT_LIMIT).map(([trait, destroyed]) => ({ trait, destroyed })),
    biggestAttack: biggest,
    explored,
    largestPush: push,
    heroesDestroyed: heroes,
    alliesDestroyed: allies,
    deadliest: [...quests]
      .filter(([, quest]) => quest.heroes > 0)
      .map(([scenarioId, quest]) => ({ scenarioId, games: quest.games, heroesDestroyed: quest.heroes, perGame: quest.heroes / quest.games }))
      .sort((a, b) => b.perGame - a.perGame || b.games - a.games || a.scenarioId.localeCompare(b.scenarioId))
      .slice(0, DEADLY_LIMIT),
  };
}
