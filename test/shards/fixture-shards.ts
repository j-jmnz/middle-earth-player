import { describe, expect, it } from "vitest";

import { CATALOG_VERSION } from "../../src/catalog/version.ts";
import { ENGINE_VERSION } from "../../src/rules/engine/version.ts";
import { worldForStandalone } from "../harness/fixture-world.ts";

import { fixtureKindOf, fixtureStandalone, FIXTURE_NAMES, hasFixture, standaloneFixture } from "../../src/campaign/fixtures.ts";
import { FIXTURE_REGISTRY } from "../../src/campaign/fixtures/registry.ts";
import { loadAnyScenario } from "../../scripts/data/load-scenarios.ts";
import { finishStandalone, resumeStandalone, standaloneBriefing } from "../../src/campaign/standalone.ts";

// Every standalone fixture (a cycle scenario's open game, src/campaign/fixtures/*.json) replayed to its win or loss. Vitest runs a file in one
// worker, so the replays are split across STANDALONE_SHARDS files (fixtures-standalone-<n>.test.ts) that run side by side, as the card smoke
// is (scripts/card-smoke/suite.ts). A shard takes every STANDALONE_SHARDS-th name, so the split is the same on every run. Each fixture is its own test,
// and its title holds its scenario's title, so `pnpm test scenario` and `pnpm test reached` select it with `-t` as they select the campaign fixtures.
export const STANDALONE_SHARDS = 8;

const NAMES = FIXTURE_NAMES.filter((item) => fixtureKindOf(item) === "standalone" && hasFixture(item));

/** The title of the scenario a standalone fixture belongs to: the one the golden registry and `-t "<Scenario Title>"` use. */
function scenarioTitle(name: string): string {
  const entry = FIXTURE_REGISTRY.find((item) => (item.names as readonly string[]).includes(name));
  return entry === undefined ? name : loadAnyScenario(entry.scenarioId).name;
}

export function standaloneShard(shard: number): void {
  const names = NAMES.filter((_, index) => index % STANDALONE_SHARDS === shard - 1);

  describe(`standalone fixtures (a cycle's scenarios), shard ${shard} of ${STANDALONE_SHARDS}`, () => {
    it.each(names.map((name) => [`${scenarioTitle(name)}: ${name}`, name] as const))("%s is a loadout the standalone briefing deals, replayed to its win or loss", (_title, name) => {
      const found = standaloneFixture(name);
      const world = worldForStandalone(name);
      const plan = standaloneBriefing({ world, seatCount: found.seatCount, seats: found.loadout.seats, ringBearer: found.loadout.ringBearer, difficulty: found.loadout.difficulty });
      expect(plan.problems, name).toEqual([]);
      const game = fixtureStandalone(name, "s", CATALOG_VERSION);
      expect(game.active?.engineVersion, name).toBe(ENGINE_VERSION);
      const resumed = resumeStandalone(game, world);
      expect(resumed.ok, `${name}: \`pnpm game show ${name}\` names the intent the replay refuses`).toBe(true);
      if (!resumed.ok) return;
      const ended = finishStandalone(game, world, resumed.state);
      expect(ended.result?.outcome, name).toBe(name.endsWith("-lost") ? "lost" : "won");
      expect(ended.active, name).toBeNull();
    }, 120_000);
  });
}
