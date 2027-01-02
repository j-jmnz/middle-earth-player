// The run a finished game makes and how to replay it for its facts (use-play-facts.ts, play-facts.ts): one builder for a campaign game and one for a standalone game,
// read by the result screens and by Restart (restart-game.ts). Null when the game holds no open scenario to replay. Pure of React.
import { factsJobOf } from "../../campaign/run-facts/play-facts-job";
import { standaloneRunId } from "../../campaign/runs";
import type { Save } from "../../campaign/save";
import { contextOf, startOfSave } from "../../campaign/session";
import { startOfStandalone, type StandaloneGame } from "../../campaign/standalone";
import type { World } from "../../campaign/world";

import { heroOfWorld } from "../data/feat-store";
import { openRunId } from "../data/run-writers";
import type { FactsPlan } from "./use-play-facts";

export function campaignFactsPlan(save: Save, world: World, scenarioId: string): FactsPlan | null {
  const runId = openRunId(save, scenarioId);
  const { active } = save;
  return runId != null && active ? { runId, job: () => factsJobOf(active, startOfSave(save, world), contextOf(world)), hero: heroOfWorld(world) } : null;
}

export function standaloneFactsPlan(game: StandaloneGame, world: World): FactsPlan | null {
  const { active } = game;
  return active ? { runId: standaloneRunId(game.id), job: () => factsJobOf(active, startOfStandalone(game, world), contextOf(world)), hero: heroOfWorld(world) } : null;
}
