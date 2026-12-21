// Rules: emce.side-quests-in-play, rr.quest-advancement, rr.step-3-4, rr.action, rr.response, rr.forced, rr.lasting-effects, alep.turncoat-enemies (data/rules/entries.json); ledger lines 500016:A:1, 500016:A:2, 500017:A:1, 500017:A:2, 500017:A:3, 500018:A:1, 500018:A:2, 500018:A:3, 500019:A:1, 500019:A:2, 500020:A:1, 500020:A:2, 500021:A:1, 500021:A:2, 500022:A:1, 500022:A:2, 500022:A:3 (docs/scenarios/alep-standalone-scenarios/the-scouring-of-the-shire.md)
// An audit of The Scouring of the Shire, the encounter side quests (the front sides and Roused Hobbits): each test is built from the printed words, the errata and the readings of the scenario's file, on the smallest table of the scene kit, and runs again without its line's records.
import { describe, expect } from "vitest";

import { endRound } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { answering, drive, finish, idOf, legalIntents, legalTargets, send, start, statOf, tableFromLayout, type Layout, type LayoutTable } from "../../../../test/harness/scene-kit.ts";
import type { Effect } from "../../../catalog/boundary.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import type { PlayerIntent } from "../../../rules/engine/reduce.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";

const SID = "the-scouring-of-the-shire";
const SCOUT = "01016";
const TOOK = "01043";
const tableOf = (effects: readonly Effect[]) => (layout: Layout): LayoutTable => tableFromLayout(SID, { stage: "500003", ...layout }, { effects, extra: [SCOUT, TOOK] });
const codeOf = (state: ScenarioState, id: string): string => state.cards[id]?.code ?? "";
const zoneOf = (state: ScenarioState, code: string): string | undefined => state.cards[idOf(state, code)]?.zone;
const engagedWith = (state: ScenarioState, seat: number): string[] => (state.seats[seat]?.engaged ?? []).map((id) => codeOf(state, id));
const progressOn = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.progress ?? -1;

/**
 * The round is played from the layout's phase (Planning) to the end of the quest phase: the first player chooses `current` (the main quest when absent) when asked, the heroes of each seat (or `commit`) commit, `use` names
 * the Responses taken when offered, and the other choices take `pick`. `stopAtCommit` stops at the commit window.
 */
function questRound(made: LayoutTable, options: { current?: string; commit?: readonly string[]; pick?: (state: ScenarioState) => string; use?: readonly string[]; stopAtCommit?: true } = {}): ScenarioState {
  let run = start(syncConstants(made.state, made.ctx));
  const committed = new Set<number>();
  for (let guard = 0; guard < 80 && !run.state.lost && !run.state.stageCleared; guard += 1) {
    const state = run.state;
    if (state.phase !== "Planning" && state.phase !== "Quest" && state.window?.kind !== "choose") break;
    if (state.window?.kind === "choose") {
      const wanted = options.current ? state.window.options.find((id) => codeOf(state, id) === options.current) : undefined;
      const main = state.window.options.includes("main") && options.current == null ? "main" : undefined;
      run = send(run, { type: "Choose", optionId: wanted ?? main ?? options.pick?.(state) ?? state.window.options[0] ?? "" }, made.ctx);
      continue;
    }
    const intents = legalIntents(state, made.ctx);
    const response = intents.find((intent) => intent.type === "Trigger" && options.use?.includes(intent.effectId) === true);
    if (response) {
      run = send(run, response as PlayerIntent, made.ctx);
      continue;
    }
    const commit = intents.find((intent) => intent.type === "Commit");
    if (commit && options.stopAtCommit) break;
    if (commit && !committed.has(state.activeSeat)) {
      committed.add(state.activeSeat);
      const own = options.commit ? options.commit.map((code) => idOf(made.state, code)).filter((id) => state.cards[id]?.controller === state.activeSeat) : [...(state.seats[state.activeSeat]?.heroes ?? [])];
      if (own.length > 0) {
        run = send(run, { type: "Commit", cardIds: own }, made.ctx);
        continue;
      }
    }
    const pass = intents.find((intent) => intent.type === "Pass");
    if (!pass) break;
    run = send(run, pass as PlayerIntent, made.ctx);
  }
  return run.state;
}

/** The action of the card is taken now by the first seat; the choices it opens take `pick`. */
function takeAction(made: LayoutTable, effectId: string, pick?: (state: ScenarioState) => string): ScenarioState | undefined {
  const trigger = legalIntents(made.state, made.ctx).find((intent) => intent.type === "Trigger" && intent.effectId === effectId);
  if (!trigger) return undefined;
  return drive(made, send(start(syncConstants(made.state, made.ctx)), trigger as PlayerIntent, made.ctx), (state) => state.window?.kind !== "choose", pick).state;
}

/** The action taken and its state: a test fails on an expectation when it is not offered. */
function taken(made: LayoutTable, effectId: string, pick?: (state: ScenarioState) => string): ScenarioState {
  const done = takeAction(made, effectId, pick);
  expect(done, `${effectId} is offered`).toBeDefined();
  return done as ScenarioState;
}
const SHIRRIFF = "500023~turncoat";

describe("500016 Rouse the Cottons", () => {
  lineSpec("500016:A:1", "while it is the current quest allies cannot commit to the quest, and they can while the main quest is current", (effects) => {
    const stopped = (current: string): { state: ScenarioState; made: LayoutTable } => {
      const made = tableOf(effects)({ seats: 1, phase: "Planning", staging: ["500016"], play: [SCOUT], deck: ["f0", "f0"] });
      return { state: questRound(made, { current, stopAtCommit: true }), made };
    };
    const side = stopped("500016");
    expect(statOf(side.state, side.made.ctx.cards, SCOUT, "cannotQuest")).toBe(1);
    const main = stopped("main");
    expect(statOf(main.state, main.made.ctx.cards, SCOUT, "cannotQuest")).toBe(0);
  });
  // Rouse the Cottons has 6 quest points and 5 progress: the heroes' 4 Willpower defeat it, and Roused Hobbits is revealed in the first player's name.
  const defeated = (effects: readonly Effect[], layout: Layout): ScenarioState => questRound(tableOf(effects)({ seats: 1, phase: "Planning", staging: [{ code: "500016", progress: 5 }], deck: ["f0", "f0", "f0"], ...layout }), { current: "500016" });
  lineSpec("500016:A:2", "when this quest is defeated it flips over and is revealed: Roused Hobbits takes a Shirriff engaged with a player as an ally", (effects) => {
    const done = defeated(effects, { engaged: [{ code: "500023", seat: 0 }] });
    expect(engagedWith(done, 0)).toEqual([]);
    const shirriff = done.cards[idOf(done, SHIRRIFF)];
    expect(shirriff?.zone).toBe("play");
    expect(shirriff?.controller).toBe(0);
    expect(done.cards[idOf(done, "500016")]?.host).toBe(shirriff?.id);
  });
  lineSpec("500016:A:2", "with no Shirriff engaged Roused Hobbits is removed from the game", (effects) => {
    const done = defeated(effects, { engaged: [{ code: "500024", seat: 0 }] });
    expect(["staging", "victory", "attached"]).not.toContain(zoneOf(done, "500016"));
    expect(engagedWith(done, 0)).toEqual(["500024"]);
  });
});

describe("500017 Awake! Fire, Foes! Awake!", () => {
  lineSpec("500017:A:1", "Encounter Action: any player engages a Ruffian from the encounter discard pile", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Quest", staging: ["500017"], discard: ["500024", "500023"], deck: ["f0"] });
    expect(engagedWith(taken(made, "500017:action:1"), 0)).toEqual(["500024"]);
    const none = tableOf(effects)({ seats: 1, phase: "Quest", staging: ["500017"], discard: ["500023"], deck: ["f0"] });
    expect(takeAction(none, "500017:action:1")).toBeUndefined();
  });
  // The first player's heroes (Attack 2 and 2) destroy f0 (Defense 1, 3 hit points).
  const killed = (effects: readonly Effect[], layout: Layout): ScenarioState => {
    const made = tableOf(effects)({ phase: "PlayerAttacks", staging: ["500017"], deck: ["f0"], ...layout });
    const enemy = Object.values(made.state.cards).find((card) => card.code === "f0" && card.zone === "engaged");
    let run = start(syncConstants(made.state, made.ctx));
    const attackers = (made.state.seats[made.state.activeSeat]?.heroes ?? []).filter((id) => legalTargets(made.state, { type: "DeclareAttackers", cardId: id }, made.ctx).includes(enemy?.id ?? ""));
    run = send(run, { type: "DeclareAttackers", enemyId: enemy?.id ?? "", attackerIds: attackers } as PlayerIntent, made.ctx);
    const use = legalIntents(run.state, made.ctx).find((intent) => intent.type === "Trigger" && intent.effectId === "500017:response:1");
    return finish(use ? send(run, use as PlayerIntent, made.ctx) : run, made.ctx).state;
  };
  lineSpec("500017:A:2", "Response: after the first player destroys an enemy, place 2 progress here", (effects) => {
    expect(progressOn(killed(effects, { seats: 1, engaged: [{ code: "f0", seat: 0 }] }), "500017")).toBe(2);
  });
  lineSpec("500017:A:2", "an enemy destroyed by another player's characters places no progress", (effects) => {
    const done = killed(effects, { seats: 2, firstPlayer: 1, engaged: [{ code: "f0", seat: 0 }] });
    expect(zoneOf(done, "f0")).not.toBe("engaged");
    expect(progressOn(done, "500017")).toBe(0);
    const first = killed(effects, { seats: 2, firstPlayer: 0, engaged: [{ code: "f0", seat: 0 }] });
    expect(progressOn(first, "500017")).toBe(2);
  });
  lineSpec("500017:A:3", "when this quest is defeated it flips over and is revealed", (effects) => {
    const done = questRound(tableOf(effects)({ seats: 1, phase: "Planning", staging: [{ code: "500017", progress: 9 }], engaged: [{ code: "500023", seat: 0 }], deck: ["f0", "f0", "f0"] }), { current: "500017" });
    expect(engagedWith(done, 0)).toEqual([]);
    expect(done.cards[idOf(done, "500017")]?.host).toBe(idOf(done, SHIRRIFF));
  });
});

describe("500018 Set up Barriers", () => {
  lineSpec("500018:A:1", "players cannot draw cards", (effects) => {
    const drew = (staging: readonly string[]): number => {
      const done = playedLayout(SID, { stage: "500003", seats: 1, phase: "Combat", staging, deck: ["f0", "f0", "f0", "f0"], deckOf: ["filler", "filler", "filler"] }, [endRound, { act: "answer", id: "stay" }], effects, !effects.some((effect) => effect.lines.includes("500018:A:1")));
      return done.run.state.seats[0]?.hand.length ?? -1;
    };
    expect(drew(["500018"])).toBe(0);
    expect(drew([])).toBe(1);
  });
  lineSpec("500018:A:2", "Action: spend 1 Per Player resources as a group to place 3 progress on it", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Quest", staging: ["500018"], heroResources: 1, deck: ["f0"] });
    const done = taken(made, "500018:action:1", answering("dh2").pick);
    expect(progressOn(done, "500018")).toBe(3);
    const spent = ["dh1", "dh2"].map((code) => done.cards[idOf(done, code)]?.resources);
    expect(spent.reduce((sum: number, value) => sum + (value ?? 0), 0)).toBe(1);
    const dry = tableOf(effects)({ seats: 1, phase: "Quest", staging: ["500018"], heroResources: 0, deck: ["f0"] });
    expect(takeAction(dry, "500018:action:1")).toBeUndefined();
  });
  lineSpec("500018:A:2", "with two players it costs 2 resources, spent among the heroes of both players", (effects) => {
    const made = tableOf(effects)({ seats: 2, phase: "Quest", staging: ["500018"], heroResources: 1, deck: ["f0"] });
    const done = taken(made, "500018:action:2");
    expect(progressOn(done, "500018")).toBe(3);
    const left = Object.values(done.cards).filter((card) => card.code.startsWith("dh")).reduce((sum, card) => sum + (card.resources ?? 0), 0);
    expect(left).toBe(1);
    const one = tableOf(effects)({ seats: 2, phase: "Quest", staging: ["500018"], heroResources: 0, deck: ["f0"] });
    expect(takeAction(one, "500018:action:2")).toBeUndefined();
  });
  lineSpec("500018:A:3", "when this quest is defeated the first player discards all resources from each hero they control", (effects) => {
    const done = questRound(tableOf(effects)({ seats: 2, phase: "Planning", staging: [{ code: "500018", progress: 9 }], heroResources: 2, deck: ["f0", "f0", "f0", "f0"] }), { current: "500018" });
    const resources = (code: string): number | undefined => done.cards[idOf(done, code)]?.resources;
    expect([resources("dh1"), resources("dh2"), resources("dh3")]).toEqual([0, 0, 2]);
  });
});
