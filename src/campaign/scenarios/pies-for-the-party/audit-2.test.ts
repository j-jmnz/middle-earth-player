import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { expectOk } from "../../../rules/core/test-fixture.ts";
import { spawn } from "../../../rules/core/zones.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { reduce, startScenario, type ReduceContext, type ScenarioState } from "../../../rules/engine/reduce.ts";
import { fillerLoadout, HERO_STATS, standInWorld } from "../../../../test/harness/game-kit.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { answering, drive, engagedCodes, fight, finish, idOf, opened, revealFromTop, send, tableFromLayout, zoneOf, type Layout, type LayoutTable, type Run } from "../../../../test/harness/scene-kit.ts";
import { gameCodes, loadAnyScenario, loadCampaign } from "../../../../scripts/data/load-scenarios.ts";
import { buildStart } from "../../start.ts";

// Audit of the two stages of Pies for the Party (307097, 307098), from data/printed/fell-summer.json and docs/scenarios/fell-summer/pies-for-the-party.md.

const [BERRY, COTTAGE, MINCE, MUTTON, PORK] = ["307053", "307055", "307052", "307056", "307054"];
const FOODS = [MINCE, BERRY, PORK, COTTAGE, MUTTON];
const [TREE, ROAD, RASCALS, BURGLAR, PROTECTOR, TOLL, STAGE_1, STAGE_2, RISE] = ["307049", "307050", "307051", "307058", "307061", "307062", "307097", "307098", "307048"];

const make = (layout: Layout, effects: readonly Effect[] = EFFECTS): LayoutTable => tableFromLayout("pies-for-the-party", { timeCounters: 5, ...layout }, { effects });
const food = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]!.resources;
const mine = (code: string, resources = 5, seat = 0) => ({ code, seat, resources });
const stageCode = (state: ScenarioState): string | undefined => state.cards[state.questStage ?? ""]?.code;
const count = (state: ScenarioState, code: string, zone: string): number => Object.values(state.cards).filter((card) => card.code === code && card.zone === zone).length;

/** A real start of a standalone game with `seats` players, their hands kept. */
async function started(effects: readonly Effect[], seats: 1 | 2): Promise<ScenarioState> {
  const campaign = loadCampaign("fell-summer");
  const scenario = loadAnyScenario("pies-for-the-party");
  const cards = await standInWorld([...scenario.cards.map((card) => card.code), ...gameCodes(campaign, scenario)], HERO_STATS.strong);
  const ctx: ReduceContext = { effects, cards };
  const start = buildStart({ campaign, scenario, seatCount: seats, seed: 5, threatModifier: 0, seats: fillerLoadout(seats), effects, difficulty: "Normal", mode: "standalone" });
  let state = startScenario(start, ctx);
  for (let seat = 0; seat < seats; seat += 1) state = expectOk(reduce(state, { type: "Keep" }, ctx)).state;
  return state;
}

describe("307097 It's for the Party!", () => {
  lineSpec("307097:A:1", "Setup: each player engages Rascals and takes a different Food with 5 tokens", async (effects) => {
    const state = await started(effects, 2);
    expect([engagedCodes(state, 0), engagedCodes(state, 1)]).toEqual([[RASCALS], [RASCALS]]);
    const held = state.seats.map((seat) => seat.play.map((id) => state.cards[id]!).filter((card) => FOODS.includes(card.code)));
    expect(held.map((foods) => foods.map((card) => card.resources))).toEqual([[5], [5]]);
    expect(held[0]![0]!.code).not.toBe(held[1]![0]!.code);
    expect(FOODS.filter((code) => zoneOf(state, code) === "setAside")).toHaveLength(3);
    expect([count(state, ROAD, "staging"), zoneOf(state, TREE)]).toEqual([1, "setAside"]);
  });

  lineSpec("307097:B:1", "Time 5: the stage starts with 5 counters", async (effects) => {
    const state = await started(effects, 1);
    expect(state.cards[state.questStage!]!.resources).toBe(5);
  });

  // From the travel window to the next round's planning.
  const nextRound = (made: LayoutTable, pick?: (state: ScenarioState) => string): ScenarioState => drive(made, opened(made), (state) => state.phase === "Planning", pick).state;

  lineSpec("307097:B:1", "one counter comes off at the end of the refresh phase", (effects) => {
    const state = nextRound(make({ phase: "Travel", timeCounters: 3 }, effects));
    expect([stageCode(state), state.cards[state.questStage!]!.resources]).toEqual([STAGE_1, 2]);
  });

  lineSpec("307097:B:4", "a round that begins with no counter advances to stage 2", (effects) => {
    const state = nextRound(make({ phase: "Travel", timeCounters: 1, play: [mine(COTTAGE)] }, effects));
    expect(stageCode(state)).toBe(STAGE_2);
  });

  const quest = (made: LayoutTable, commit: readonly string[], pick?: (state: ScenarioState) => string): Run => {
    const start = opened(made);
    const sent = send(start, commit.length ? { type: "Commit", cardIds: commit.map((code) => idOf(start.state, code)) } : { type: "Pass" }, made.ctx);
    return drive(made, sent, (state) => state.phase !== "Quest", pick);
  };
  const two = [mine(COTTAGE, 5, 0), mine(MINCE, 5, 1)];

  lineSpec("307097:B:2", "quest success reveals one more card, for the table and not for each player", (effects) => {
    const made = make({ seats: 2, firstPlayer: 1, deck: ["f0", "f0", "f0", "f0"] }, effects);
    const { state } = quest(made, ["dh1", "dh2"]);
    expect(count(state, "f0", "staging")).toBe(3);
  });

  it("307097:B:2 a tie is neither success nor failure", () => {
    // Willpower 2 against the East Road's Threat 2; the card revealed is a 0 Threat enemy.
    const { state } = quest(make({ staging: [ROAD], deck: ["f0", "f0"], play: [mine(COTTAGE)] }), ["dh1"]);
    expect([food(state, COTTAGE), count(state, "f0", "staging")]).toEqual([5, 1]);
  });

  lineSpec("307097:B:3", "quest failure takes 1 token from each Food and discards 1 encounter card from staging", (effects) => {
    const made = make({ seats: 2, firstPlayer: 1, staging: ["f3", RISE], deck: ["f0", "f0", "f0"], play: two }, effects);
    const { state } = quest(made, [], answering(RISE).pick);
    expect([food(state, COTTAGE), food(state, MINCE)]).toEqual([4, 4]);
    expect([zoneOf(state, RISE), zoneOf(state, "f3")]).toEqual(["encounterDiscard", "staging"]);
    expect(count(state, "f0", "staging")).toBe(2);
  });

  it("307097:B:3 the first player eliminated by their last token: the other still pays and a card is still discarded", () => {
    const made = make({ seats: 2, staging: ["f3"], deck: ["f0", "f0", "f0"], play: [mine(COTTAGE, 1, 0), mine(MINCE, 5, 1)] });
    const { state } = quest(made, [], answering("f3").pick);
    expect([state.seats[0]!.eliminated, state.lost, food(state, MINCE), zoneOf(state, "f3")]).toEqual([true, false, 4, "encounterDiscard"]);
  });

  it("307097:B:3 the last token of the only player loses the game", () => {
    const { state } = quest(make({ staging: ["f3"], deck: ["f0"], play: [mine(COTTAGE, 1)] }), []);
    expect(state.lost).toBe(true);
  });
});

/** Stage 1B's last counter comes off and the next round begins: stage 2 is revealed and resolved. */
const bakery = (effects: readonly Effect[], layout: Layout, pick?: (state: ScenarioState) => string) => {
  const made = make({ phase: "Travel", timeCounters: 1, play: [mine(COTTAGE)], ...layout }, effects);
  const run = drive(made, opened(made), (state) => state.phase === "Planning", pick);
  return { made, run, state: run.state };
};
const tolled = (made: LayoutTable, from: ScenarioState, pick?: (state: ScenarioState) => string) => finish({ state: revealFromTop(from, made.ctx, TOLL, []).state, steps: [] }, made.ctx, pick).state;

describe("307098 Hobbiton Bakery", () => {
  lineSpec("307098:A:1", "the discard pile is shuffled in and Food is refilled to 5, one token and one reveal at a time", (effects) => {
    const { state } = bakery(effects, { play: [mine(COTTAGE, 3)], deck: [], discard: ["f0", "f0"] });
    expect([food(state, COTTAGE), count(state, "f0", "staging")]).toEqual([5, 2]);
  });

  it("307098:A:1 a full Food reveals nothing", () => {
    const { state } = bakery(EFFECTS, { play: [mine(COTTAGE, 5)], deck: ["f0"] });
    expect(count(state, "f0", "staging")).toBe(0);
  });

  lineSpec("307098:A:1", "the player with the fewest goes first; the first player breaks a tie", (effects) => {
    const choices = answering("seat:1", "seat:0");
    const { state } = bakery(effects, { seats: 2, play: [mine(COTTAGE, 4, 0), mine(MINCE, 3, 1)], deck: ["f0", "f0", "f0", "f0"] }, choices.pick);
    expect([food(state, COTTAGE), food(state, MINCE), count(state, "f0", "staging")]).toEqual([5, 5, 3]);
    expect([...choices.asked[0]!].sort()).toEqual(["seat:0", "seat:1"]);
  });

  it("307098:A:1 a token discarded by a card revealed in the loop does not lose, and is refilled", () => {
    const { state } = bakery(EFFECTS, { play: [mine(COTTAGE, 4)], deck: [TOLL, "f0"] });
    expect([state.lost, food(state, COTTAGE), count(state, "f0", "staging")]).toEqual([false, 5, 1]);
  });

  lineSpec("307098:B:1", "The Party Tree becomes the active location and the old one returns to staging", (effects) => {
    const { state } = bakery(effects, { setAside: [TREE], active: ROAD });
    expect([zoneOf(state, TREE), zoneOf(state, ROAD)]).toEqual(["activeLocation", "staging"]);
  });

  lineSpec("307098:B:2", "a discarded Food token loses the game at once", (effects) => {
    const { made, state } = bakery(effects, {});
    expect(tolled(made, state, answering("food").pick).lost).toBe(true);
  });

  it("307098:B:2 a token from a hero, or one Protector takes, does not lose", () => {
    const hero = bakery(EFFECTS, { heroResources: 2 });
    expect(tolled(hero.made, hero.state, answering("hero", "dh1").pick).lost).toBe(false);
    const shield = bakery(EFFECTS, { attached: [{ code: PROTECTOR, to: "dh1", encounter: true }] });
    const after = tolled(shield.made, shield.state);
    expect([after.lost, food(after, COTTAGE)]).toEqual([false, 5]);
  });

  lineSpec("307098:B:2", "the players win at the end of the round", (effects) => {
    const { made, run, state } = bakery(effects, {});
    expect(state.stageCleared).toBe(false);
    const end = drive(made, run, (now) => now.stageCleared || now.round > state.round).state;
    expect([end.stageCleared, end.lost]).toEqual([true, false]);
  });

  it("307098:B:2 a Burglar's end of combat token loses before the round ends", () => {
    const { made, state } = bakery(EFFECTS, {});
    const engaged = syncConstants(spawn(state, BURGLAR, { zone: "engaged", seat: 0 }).state, made.ctx);
    const end = fight(made, { state: engaged, steps: [] }, (now) => now.stageCleared).state;
    expect([end.lost, end.stageCleared]).toEqual([true, false]);
  });
});
