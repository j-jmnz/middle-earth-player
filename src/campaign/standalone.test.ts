import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { beforeAll, describe, expect, it } from "vitest";

import { EFFECTS } from "../effects/index.ts";
import { CATALOG_VERSION } from "../catalog/version.ts";
import { encounterCodes } from "../catalog/scenario-data.ts";
import { expectOk } from "../rules/core/test-fixture.ts";
import { reduce, startScenario, type ScenarioState } from "../rules/engine/reduce.ts";
import { ENGINE_VERSION } from "../rules/engine/version.ts";
import { loadAnyScenario, loadCampaign, loadScenario } from "../../scripts/data/load-scenarios.ts";
import { temporaryCatalog } from "../../test/harness/temp-catalog.ts";

import { scenarioFacts, startFor } from "./briefing.ts";
import { handOverGame, ONLINE_DECK_ID } from "./online/index.ts";
import { emptyLog } from "./log.ts";
import { needsChoiceBeforeOpen } from "./replay.ts";
import { contextOf, record } from "./session.ts";
import {
  dealStandalone,
  dropStandalone,
  continueStandalone,
  restartStandalone,
  finishStandalone,
  parseStandaloneActive,
  parseStandaloneLoadout,
  parseStandaloneResult,
  resumeStandalone,
  standaloneBriefing,
  standaloneStart,
  standaloneStatus,
  type StandaloneLoadout,
} from "./standalone.ts";
import { dealtCodes, loadWorld, worldHash, type World } from "./world.ts";

// Standalone play (mec109.campaign-mode): the saga rules run and the campaign's do not. No campaign card Setup, no
// Resolution, no boon or burden (rr.campaign-cards, rr.boons, rr.burdens); a win is scored (ltp.scoring).
const FRODO = "141001";
const SAM = "141002";
const MERRY = "141003";
const PIPPIN = "141004";
const SEED = 1;
const PAST = "a-shadow-of-the-past";
const KNIFE = "a-knife-in-the-dark";
// The cards 141030's Setup deals in Campaign Mode: Mr. Underhill, Gildor Inglorion, Gandalf's Delay, The Ring Draws Them.
const CAMPAIGN_DEALT = ["141017", "141077", "141078", "141079"];

const campaign = loadCampaign();
const catalog = drizzle(new Database(temporaryCatalog(), { readonly: true }));

let deck: string[];
const worlds = new Map<string, World>();

function worldOf(scenarioId: string): World {
  const cached = worlds.get(scenarioId);
  if (cached) return cached;
  const world = loadWorld(catalog, campaign, loadScenario(scenarioId), EFFECTS, [FRODO, SAM, MERRY, PIPPIN, ...deck]);
  worlds.set(scenarioId, world);
  return world;
}

function loadoutOf(overrides: Partial<StandaloneLoadout> = {}): StandaloneLoadout {
  return { scenarioId: PAST, difficulty: "Normal", seats: [{ deckId: "deck", heroes: [SAM, MERRY, PIPPIN], deck }], ringBearer: FRODO, ...overrides };
}

function opening(scenarioId: string, loadout: StandaloneLoadout = loadoutOf({ scenarioId })): ScenarioState {
  const world = worldOf(scenarioId);
  return startScenario(standaloneStart(world, 1, loadout, SEED), contextOf(world));
}

// After Keep, the quest card's Setup and the saga's (The One Ring) have run (src/rules/setup/setup.ts finishSetup).
function kept(scenarioId: string): ScenarioState {
  return expectOk(reduce(opening(scenarioId), { type: "Keep" }, contextOf(worldOf(scenarioId)))).state;
}

function codesIn(state: ScenarioState): string[] {
  return Object.values(state.cards).map((card) => card.code);
}

beforeAll(() => {
  const stealth = campaign.starterDecks.find((entry) => entry.id === "stealth-and-steadfastness");
  deck = stealth?.rows.filter((row) => row.type !== "hero").flatMap((row) => Array.from({ length: row.count }, () => row.code)) ?? [];
});

describe("standalone start", () => {
  it("deals no card the campaign card's Setup deals, and keeps the saga's One Ring on the Ring-bearer", () => {
    const state = kept(PAST);
    for (const code of CAMPAIGN_DEALT) expect(codesIn(state), code).not.toContain(code);
    const ring = Object.values(state.cards).find((card) => card.code === "141085");
    expect(ring?.zone).toBe("play");
    expect(state.cards[ring?.host ?? ""]?.code).toBe(FRODO);
  });

  it("builds the scenario's own encounter deck: the campaign deal adds the cards 141030 shuffles in", () => {
    const world = worldOf(PAST);
    const standalone = standaloneStart(world, 1, loadoutOf(), SEED);
    const campaignStart = startFor({ world, log: emptyLog(1), seatCount: 1, seats: [{ deckId: "deck", heroes: [SAM, MERRY, PIPPIN], deck }], ringBearer: FRODO, difficulty: "Normal" }, SEED);
    expect([...standalone.encounterDeck].sort()).toEqual(encounterCodes(world.scenario, "Normal", 1).sort());
    expect(campaignStart.encounterDeck.length - standalone.encounterDeck.length).toBe(2);
    expect(standalone.definition.resolution).toEqual([]);
    expect(standalone.definition.campaignCard).toBeUndefined();
    expect(campaignStart.definition.campaignCard).toBe("141030");
  });

  it("starts each player at the printed threat of their heroes: no campaign threat penalty", () => {
    const world = worldOf(PAST);
    const start = standaloneStart(world, 1, loadoutOf(), SEED);
    expect(start.threatModifier).toBe(0);
    const state = opening(PAST);
    const printed = [FRODO, SAM, MERRY, PIPPIN].reduce((sum, code) => sum + (world.cards.get(code)?.threat ?? 0), 0);
    expect(state.seats[0]?.threat).toBe(printed);
  });

  it("deals A Knife in the Dark with nothing 141044 would grant", () => {
    const state = kept(KNIFE);
    for (const code of ["141086", "141087", "141088", "141089"]) expect(codesIn(state)).not.toContain(code);
    expect(state.resolution).toEqual([]);
  });

  it("names no campaign rule in the briefing facts", () => {
    const world = loadWorld(catalog, campaign, loadScenario("the-ring-goes-south"), EFFECTS);
    expect(scenarioFacts(world, "Normal")).toMatchObject({ rules: expect.arrayContaining(["No hero-change penalty"]) });
    expect(scenarioFacts(world, "Normal", "standalone").rules).not.toContain("No hero-change penalty");
  });
});

describe("standalone briefing", () => {
  const input = (overrides: Partial<StandaloneLoadout> = {}) => {
    const loadout = loadoutOf(overrides);
    return { world: worldOf(loadout.scenarioId), seatCount: 1 as const, seats: loadout.seats, ringBearer: loadout.ringBearer, difficulty: loadout.difficulty };
  };

  it("deals a legal loadout with the Ring-bearer slot", () => {
    expect(standaloneBriefing(input())).toEqual({ problems: [], needsRingBearer: true, dealable: true });
  });

  it("refuses a loadout with no Ring-bearer: the saga rules still run", () => {
    const result = standaloneBriefing(input({ ringBearer: null }));
    expect(result.dealable).toBe(false);
    expect(result.problems[0]?.rule).toBe("A Ring-bearer is required");
    expect(() => standaloneStart(worldOf(PAST), 1, loadoutOf({ ringBearer: null }), SEED)).toThrow();
  });

  it("refuses a seat with no deck", () => {
    const result = standaloneBriefing(input({ seats: [{ deckId: null, heroes: [], deck: [] }] }));
    expect(result.problems.map((problem) => problem.rule)).toContain("Choose a deck");
  });

  it("refuses a scenario whose dealt cards are not all automated", () => {
    // Every scenario in the data is playable now, so a scenario the list does not name stands in for one whose cards are not all automated.
    const world = loadWorld(catalog, campaign, { ...loadScenario(PAST), id: "not-automated" }, EFFECTS, [FRODO, SAM, MERRY, PIPPIN, ...deck]);
    const result = standaloneBriefing({ world, seatCount: 1, seats: loadoutOf().seats, ringBearer: FRODO, difficulty: "Normal" });
    expect(result.dealable).toBe(false);
    expect(result.problems[0]).toMatchObject({ rule: "Coming soon", message: expect.stringMatching(/ is coming soon\.$/) });
  });
});

describe("a standalone game", () => {
  function dealt() {
    const result = dealStandalone("game-1", worldOf(PAST), 1, loadoutOf(), SEED);
    if (!result.ok) throw new Error(result.briefing.problems.map((problem) => problem.message).join(" "));
    return result.game;
  }

  it("deals a game that is playing, with no intents and no result", () => {
    const game = dealt();
    expect(game).toMatchObject({ id: "game-1", campaignId: "fellowship-of-the-ring", scenarioId: PAST, seatCount: 1, result: null });
    expect(game.active).toEqual({ engineVersion: ENGINE_VERSION, dataHash: CATALOG_VERSION, world: worldHash(worldOf(PAST), dealtCodes(loadoutOf())), seed: SEED, intents: [] });
    expect(standaloneStatus(game)).toBe("playing");
  });

  it("refuses to deal what the briefing refuses", () => {
    expect(dealStandalone("game-2", worldOf(PAST), 1, loadoutOf({ ringBearer: null }), SEED).ok).toBe(false);
  });

  it("replays the recorded intents to the same state", () => {
    const world = worldOf(PAST);
    const game = record(dealt(), { type: "Keep" });
    const resumed = resumeStandalone(game, world);
    if (!resumed.ok) throw new Error(resumed.reason);
    const direct = expectOk(reduce(opening(PAST), { type: "Keep" }, contextOf(world))).state;
    expect(JSON.stringify(resumed.state)).toBe(JSON.stringify(direct));
  });

  it("is not replayed against another engine version or other data, is marked rather than dropped, and a drop keeps the loadout", () => {
    const game = dealt();
    // A list row has no world: a game with a world stamp is marked only for the engine; the table compares the world when it opens.
    const otherWorld = { ...game, active: { ...game.active!, world: worldHash(worldOf(PAST), dealtCodes(loadoutOf())) + 1 } };
    expect(needsChoiceBeforeOpen(otherWorld.active, 0, null)).toBe(false);
    expect(resumeStandalone(otherWorld, worldOf(PAST))).toEqual({ ok: false, reason: "dataHash" });
    // A game from before the world stamp is current on the catalog version, and needs a choice on another when it has no digests to compare.
    const legacy = { ...game, active: { ...game.active!, world: null } };
    expect(needsChoiceBeforeOpen(legacy.active, 0, null)).toBe(false);
    expect(needsChoiceBeforeOpen({ ...legacy.active, dataHash: CATALOG_VERSION + 1 }, 0, null)).toBe(true);
    expect(standaloneStatus({ ...legacy, needsChoice: true })).toBe("needsChoice");
    const old = { ...game, active: game.active ? { ...game.active, engineVersion: ENGINE_VERSION - 1 } : null };
    expect(resumeStandalone(old, worldOf(PAST))).toEqual({ ok: false, reason: "engineVersion" });
    // Another engine version is a choice for sure with no move or no digest per move, and silent to try when every move has its digest.
    expect(needsChoiceBeforeOpen(old.active!, 0, null)).toBe(true);
    expect(needsChoiceBeforeOpen(old.active!, 2, null)).toBe(true);
    expect(needsChoiceBeforeOpen(old.active!, 2, 1)).toBe(true);
    expect(needsChoiceBeforeOpen(old.active!, 2, 2)).toBe(false);
    const dropped = dropStandalone(game);
    expect(standaloneStatus(dropped)).toBe("dropped");
    expect(dropped.loadout).toEqual(game.loadout);
  });

  it("Continue keeps the accepted prefix and restamps; Restart keeps the row with a new seed and no intents", () => {
    const world = worldOf(PAST);
    const bogus = { type: "NoSuchIntent" } as never;
    const old = record(record(record(dealt(), { type: "Keep" }), bogus), { type: "Keep" });
    const stale = { ...old, active: { ...old.active!, engineVersion: ENGINE_VERSION - 1, world: 1, startedAt: 5, activeMs: 7 } };
    const continued = continueStandalone(stale, world);
    if (!continued.ok) throw new Error(continued.reason);
    expect(continued).toMatchObject({ accepted: 1, total: 3 });
    expect(continued.holder.active).toEqual({ engineVersion: ENGINE_VERSION, dataHash: CATALOG_VERSION, continued: true, world: worldHash(world, dealtCodes(loadoutOf())), seed: SEED, intents: [{ type: "Keep" }], checks: [expect.any(Number)], startedAt: 5, activeMs: 7 });
    expect(resumeStandalone(continued.holder, world).ok).toBe(true);
    expect(continueStandalone({ ...stale, loadout: null }, world)).toEqual({ ok: false, reason: "none" });

    const restarted = restartStandalone(stale, world, 99, 123);
    if (!restarted.ok) throw new Error("not dealt");
    expect(restarted.game).toMatchObject({ id: stale.id, loadout: stale.loadout, result: null });
    expect(restarted.game.active).toEqual({ engineVersion: ENGINE_VERSION, dataHash: CATALOG_VERSION, world: worldHash(world, dealtCodes(loadoutOf())), seed: 99, intents: [], startedAt: 123 });
    expect(restartStandalone({ ...stale, loadout: null }, world, 99)).toEqual({ ok: false, briefing: null });
  });

  it("restarts a game dealt for a progression: the tag stays and the pool of its step is not asked again", () => {
    const world = worldOf(PAST);
    const tagged = loadoutOf({ progression: { id: "p1", step: "core-set" } });
    // Dealt with no pool the deal is refused (every card is outside it); the stored game was dealt with its pool, so a restart is not held to it.
    expect(dealStandalone("g1", world, 1, tagged, SEED).ok).toBe(false);
    const game = { ...dealt(), loadout: tagged };
    const restarted = restartStandalone(game, world, 99, 123);
    if (!restarted.ok) throw new Error("not dealt");
    expect(restarted.game.loadout?.progression).toEqual({ id: "p1", step: "core-set" });
    expect(restarted.game.active?.seed).toBe(99);
  });

  // A game given up online (campaign/online/hand-over.ts) is two seats with the online deck marker: it replays from its intents and plays on to a result.
  it("replays a handed-over two-seat game with the online deck marker and plays it on to its result", () => {
    const world = worldOf(PAST);
    const seats = [
      { deckId: ONLINE_DECK_ID, heroes: [SAM, MERRY], deck },
      { deckId: ONLINE_DECK_ID, heroes: [PIPPIN], deck },
    ];
    const dealtGame = dealStandalone("online-game", world, 2, loadoutOf({ seats }), SEED);
    if (!dealtGame.ok) throw new Error(dealtGame.briefing.problems.map((problem) => problem.message).join(" "));
    const played = record(dealtGame.game, { type: "Keep" });
    const handed = handOverGame({ code: "C".repeat(22), campaignId: played.campaignId, loadout: loadoutOf({ seats }), active: played.active! });
    expect(handed.loadout?.seats.map((seat) => seat.deckId)).toEqual([ONLINE_DECK_ID, ONLINE_DECK_ID]);
    const resumed = resumeStandalone(handed, world);
    if (!resumed.ok) throw new Error(resumed.reason);
    expect(resumed.state.seats).toHaveLength(2);
    const ended = expectOk(reduce(resumed.state, { type: "Resign" }, contextOf(world))).state;
    const finished = finishStandalone(handed, world, ended);
    expect(finished.active).toBeNull();
    expect(finished.result?.outcome).toBe("lost");
  });

  it("records a loss with its reason and the rounds played", () => {
    const game = dealt();
    const state = { ...opening(PAST), round: 3, lost: true, lossReason: "The One Ring left play" };
    const finished = finishStandalone(game, worldOf(PAST), state);
    expect(finished.active).toBeNull();
    expect(finished.result).toEqual({ outcome: "lost", reason: "The One Ring left play", rounds: 2 });
    expect(standaloneStatus(finished)).toBe("lost");
  });

  it("records a win with its score and nothing to choose", () => {
    const game = dealt();
    const state = { ...opening(PAST), round: 4, stageCleared: true, window: null };
    const finished = finishStandalone(game, worldOf(PAST), state);
    expect(finished.result?.outcome).toBe("won");
    expect(finished.result?.outcome === "won" ? finished.result.score.rounds : null).toBe(3);
    expect(standaloneStatus(finished)).toBe("won");
  });

  it("leaves a game still in play as it is", () => {
    const game = dealt();
    expect(finishStandalone(game, worldOf(PAST), opening(PAST))).toBe(game);
  });

  it("reads back what it stored, and reads a broken record as nothing", () => {
    const game = record(dealt(), { type: "Keep" });
    const stored = JSON.parse(JSON.stringify(game)) as Record<string, unknown>;
    expect(parseStandaloneLoadout(stored.loadout)).toEqual(game.loadout);
    // A seat's minimum (a casual deck, a printed list) is read back, and the start it rebuilds takes the short deck.
    const short = loadoutOf({ seats: [{ deckId: "deck", heroes: [SAM, MERRY, PIPPIN], deck: deck.slice(1), minimum: 30 }] });
    expect(parseStandaloneLoadout(JSON.parse(JSON.stringify(short)))).toEqual(short);
    expect(() => standaloneStart(worldOf(PAST), 1, short, SEED)).not.toThrow();
    expect(() => standaloneStart(worldOf(PAST), 1, loadoutOf({ seats: [{ deckId: "deck", heroes: [SAM, MERRY, PIPPIN], deck: deck.slice(1) }] }), SEED)).toThrow();
    expect(parseStandaloneActive(stored.active)).toEqual(game.active);
    expect(parseStandaloneResult({ outcome: "won", score: { rounds: 3, victoryPoints: 2, score: 60 } })).toEqual({ outcome: "won", score: { rounds: 3, victoryPoints: 2, score: 60 } });
    expect(parseStandaloneLoadout({ scenarioId: PAST })).toBeNull();
    expect(parseStandaloneActive({ engineVersion: "old" })).toBeNull();
    expect(parseStandaloneResult({ outcome: "draw" })).toBeNull();
  });
});

// The Fellowship event kits print their encounter cards in numbered packets of five; the briefing names the one printed set.
describe("a Fellowship event kit's briefing sets", () => {
  const kits = { "the-wizards-quest": "The Wizard's Quest", "the-woodland-realm": "The Woodland Realm", "the-mines-of-moria": "The Mines of Moria", "escape-from-khazad-dum": "Escape from Khazad-dûm" };
  it.each(Object.entries(kits))("names one set for %s, with the whole deck", (scenarioId, name) => {
    const world = loadWorld(catalog, loadCampaign("standalone-scenarios"), loadAnyScenario(scenarioId), EFFECTS);
    const facts = scenarioFacts(world, "Normal", "standalone");
    expect(facts.sets).toEqual([{ name, count: facts.deckSize }]);
  });
});
