// Rules: easy-mode.easy-mode, rr.setup (data/rules/entries.json). The starting resources house rule (docs/brief.md, Core round): the loadout keeps the number, the start deals it, the briefing refuses a number the difficulty does not allow, and the run's setup carries it.
import { describe, expect, it } from "vitest";

import { dreadnaughtLoadout, dreadnaughtStart, dreadnaughtWorld } from "../../test/scenarios/the-hunt-for-the-dreadnaught/game.ts";
import { loadWorld } from "../../test/scenarios/a-shadow-of-the-past/scene.ts";
import { loadAnyScenario, loadCampaign, loadScenario } from "../../scripts/data/load-scenarios.ts";
import { EFFECTS } from "../effects/index.ts";
import { printedStartingResources, startingResourceChoices } from "../catalog/scenario-data.ts";
import { reduce, startScenario, type PlayerIntent } from "../rules/engine/reduce.ts";

import { difficultyProblems, storedSeat } from "./briefing.ts";
import { setupOf, readRunSetup } from "./run-facts/run-setup.ts";
import { dealtLoadoutSchema, storedLoadoutSchema } from "./save.ts";
import { dealStandalone, parseStandaloneLoadout, standaloneStart, type StandaloneLoadout } from "./standalone.ts";
import { buildStart } from "./start.ts";
import type { World } from "./world.ts";

const campaign = loadCampaign();
const scenario = loadScenario("a-shadow-of-the-past");

async function heroResources(difficulty: "Easy" | "Normal", startingResources?: 0 | 1 | 2 | 3): Promise<number[]> {
  const world = await loadWorld();
  const start = buildStart({ campaign, scenario, seatCount: 1, seed: 1, threatModifier: 0, seats: [{ heroes: ["141001", "141002"], deck: [] }], effects: EFFECTS, difficulty, ...(startingResources === undefined ? {} : { startingResources }) });
  const state = startScenario(start, { effects: EFFECTS, cards: world.cards });
  return (state.seats[0]?.heroes ?? []).map((id) => state.cards[id]?.resources ?? -1);
}

describe("The number of starting resources", () => {
  it("is the printed one when absent and the chosen one otherwise, on Easy and on Normal", async () => {
    expect(await heroResources("Easy")).toEqual([1, 1]);
    expect(await heroResources("Normal")).toEqual([0, 0]);
    for (const number of [1, 2, 3] as const) expect(await heroResources("Easy", number)).toEqual([number, number]);
    for (const number of [0, 1, 2, 3] as const) expect(await heroResources("Normal", number)).toEqual([number, number]);
  });

  it("names the printed number and the allowed ones of a difficulty", () => {
    expect(["Easy", "Normal", "Nightmare"].map((name) => printedStartingResources(name as "Easy"))).toEqual([1, 0, 0]);
    expect(startingResourceChoices("Easy")).toEqual([1, 2, 3]);
    expect(startingResourceChoices("Normal")).toEqual([0, 1, 2, 3]);
    expect(startingResourceChoices("Nightmare")).toEqual([0]);
  });

  it("is refused where the difficulty does not allow it", async () => {
    const world = { scenario: loadAnyScenario("a-shadow-of-the-past") } as World;
    expect(difficultyProblems(world, "Easy", 0).map((problem) => problem.rule)).toEqual(["Starting resources"]);
    expect(difficultyProblems(world, "Nightmare", 2).map((problem) => problem.rule)).toEqual(["Starting resources"]);
    expect(difficultyProblems(world, "Easy", 3)).toEqual([]);
    expect(difficultyProblems(world, "Normal", 0)).toEqual([]);
    expect(difficultyProblems(world, "Easy")).toEqual([]);
  });

  it("on The Hunt for the Dreadnaught's Easy Mode card, which prints its own resource, adds the rest in step 2", async () => {
    const { ctx } = await dreadnaughtWorld();
    const pools = (startingResources?: 0 | 1 | 2 | 3) => {
      const start = dreadnaughtStart(1, 1, "Easy");
      const state = startScenario(startingResources === undefined ? start : { ...start, startingResources }, ctx);
      return (state.seats[0]?.heroes ?? []).map((id) => state.cards[id]?.resources);
    };
    const printed = pools();
    expect(printed.length).toBeGreaterThan(0);
    for (const number of [1, 2, 3] as const) expect(pools(number)).toEqual(printed.map((one) => (one ?? 0) + number - 1));
  });

  it("on The Hunt for the Dreadnaught, holds 3 on each hero once the fleet choice has resolved the Easy Mode card's Setup", async () => {
    const { ctx } = await dreadnaughtWorld();
    let state = startScenario({ ...dreadnaughtStart(1, 1, "Easy"), startingResources: 3 }, ctx);
    // Step 2 put 2 on each hero and the card adds its 1 with the last fleet choice; the round's resource phase opens at once and adds 1 more, so 4 stand at the first resource action (3 + the phase's 1).
    for (let step = 0; step < 8 && state.mode !== "resourceActions"; step += 1) {
      const intent: PlayerIntent = state.window?.kind === "choose" ? { type: "Choose", optionId: state.window.options[0] ?? "" } : { type: "Keep" };
      const result = reduce(state, intent, ctx);
      if (!result.ok) throw new Error(`${intent.type} refused`);
      state = result.state;
    }
    expect(state.mode).toBe("resourceActions");
    const pools = (state.seats[0]?.heroes ?? []).map((id) => state.cards[id]?.resources);
    expect(pools.length).toBeGreaterThan(0);
    expect(pools).toEqual(pools.map(() => 3 + 1));
  });
});

describe("The loadout and the run's setup", () => {
  it("a standalone deal puts the loadout's number on each hero and refuses one the difficulty does not allow", async () => {
    const made = await dreadnaughtWorld();
    const scenario = loadAnyScenario("the-hunt-for-the-dreadnaught");
    const world = { campaign: loadCampaign("alep-standalone-scenarios"), scenario, effects: EFFECTS, cards: made.cards, sets: new Map() } as World;
    const [seat] = dreadnaughtLoadout(1);
    const loadout = (difficulty: "Easy" | "Normal", startingResources?: 0 | 1 | 2 | 3): StandaloneLoadout => ({ scenarioId: scenario.id, difficulty, seats: [storedSeat({ deckId: "d", heroes: seat?.heroes ?? [], deck: seat?.deck ?? [] })], ringBearer: null, ...(startingResources === undefined ? {} : { startingResources }) });
    const pools = (given: StandaloneLoadout) => {
      const state = startScenario(standaloneStart(world, 1, given, 3), made.ctx);
      return (state.seats[0]?.heroes ?? []).map((id) => state.cards[id]?.resources);
    };
    expect(pools(loadout("Normal"))).toEqual((seat?.heroes ?? []).map(() => 0));
    expect(pools(loadout("Normal", 3))).toEqual((seat?.heroes ?? []).map(() => 3));
    // The Easy Mode card adds its own 1 when its Setup runs after the fleet is chosen, so step 2 holds the rest.
    expect(pools(loadout("Easy", 3))).toEqual((seat?.heroes ?? []).map(() => 2));
    const refused = dealStandalone("g", world, 1, loadout("Easy", 0), 3);
    expect(refused.ok).toBe(false);
  });

  const base = { scenarioId: "a-shadow-of-the-past", difficulty: "Easy", seats: [{ deckId: "d", heroes: ["h"], deck: ["c"] }], ringBearer: null };

  it("reads a save with no number and round-trips one with it", () => {
    expect(dealtLoadoutSchema.parse(base)).not.toHaveProperty("startingResources");
    expect(parseStandaloneLoadout({ ...base, startingResources: 3 })?.startingResources).toBe(3);
    expect(storedLoadoutSchema.parse({ ...base, choices: [], acceptPenalty: false, startingResources: 2 }).startingResources).toBe(2);
    expect(dealtLoadoutSchema.safeParse({ ...base, startingResources: 4 }).success).toBe(false);
  });

  it("keeps the number in the run's setup only when the loadout has one", () => {
    const seats = [{ deckId: null, heroes: [], deck: [] }];
    const without = setupOf({ difficulty: "Easy", seats, known: null });
    expect(without).not.toHaveProperty("startingResources");
    const withNumber = setupOf({ difficulty: "Normal", startingResources: 2, seats, known: null });
    expect(readRunSetup(JSON.parse(JSON.stringify(withNumber)))?.startingResources).toBe(2);
    expect(readRunSetup(JSON.parse(JSON.stringify(without)))).not.toBeNull();
  });
});
