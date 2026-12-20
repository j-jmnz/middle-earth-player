// Rules: rr.setup, docs/scenarios/alep-standalone-scenarios/alep-the-hobbit.md (data/rules/entries.json); ledger lines 503001:A:1, 503007:A:1.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { beforeAll, describe, expect, it } from "vitest";

import { EFFECTS } from "../../../effects/index.ts";
import { temporaryCatalog } from "../../../../test/harness/temp-catalog.ts";
import { loadCampaign, loadAnyScenario } from "../../../../scripts/data/load-scenarios.ts";
import { hobbitStart, hobbitWorld } from "../../../../test/scenarios/alep-the-hobbit/game.ts";
import { send, start } from "../../../../test/harness/scene-kit.ts";
import { scenarioFacts } from "../../briefing.ts";
import { loadWorld } from "../../world.ts";
import { startScenario, type ReduceContext } from "../../../rules/engine/reduce.ts";

let ctx: ReduceContext;
beforeAll(async () => {
  ctx = (await hobbitWorld("strong")).ctx;
});

// What is The Hobbit's own in the standalone game. The cycle checks (a part of its cycle, no campaign card, playable, scored and recorded as a standalone run with nothing earned, the loss reasons) are the golden suite's
// (test/harness/golden-suite.ts, standalone: true); its Setup is the golden suite's opening check (golden.test.ts).
describe("The Hobbit in the alep-standalone-scenarios cycle", () => {
  it("has no Nightmare deck", () => {
    expect(loadAnyScenario("alep-the-hobbit").nightmare).toBeUndefined();
  });

  it("creates the hobbit state and the stage piles at the Setup, on any difficulty", () => {
    for (const difficulty of ["Easy", "Normal"] as const) {
      const state = send(start(startScenario(hobbitStart(1, 1, difficulty), ctx)), { type: "Keep" }, ctx).state;
      expect(state.hobbit, difficulty).toBeDefined();
      expect(Object.keys(state.piles ?? {}).length, difficulty).toBeGreaterThan(0);
    }
  });

  it("counts the cards the Setup deals into the stage piles as the briefing's encounter cards, never 0", () => {
    const catalog = drizzle(new Database(temporaryCatalog(), { readonly: true }));
    const world = loadWorld(catalog, loadCampaign("alep-standalone-scenarios"), loadAnyScenario("alep-the-hobbit"), EFFECTS);
    const facts = scenarioFacts(world, "Normal", "standalone");
    const state = startScenario(hobbitStart(1, 1, "Normal"), ctx);
    const piled = Object.values(send(start(state), { type: "Keep" }, ctx).state.piles ?? {}).reduce((sum, ids) => sum + ids.length, 0);
    expect(facts.deckSize).toBeGreaterThan(0);
    expect(facts.sets).toEqual([{ name: "The Hobbit", count: facts.deckSize }]);
    // The piles also hold the Riddle cards (a deck of their own); the stage piles are what the count says.
    expect(facts.deckSize).toBeLessThanOrEqual(piled);
  });
});
