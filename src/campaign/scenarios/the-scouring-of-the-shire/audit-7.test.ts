// Rules: emce.side-quests-in-play, rr.quest-advancement, rr.step-3-4, rr.action, rr.response, rr.forced, rr.lasting-effects, alep.turncoat-enemies, mec109.saga-staging-rules (data/rules/entries.json); ledger lines 500019:A:1, 500019:A:2, 500020:A:1, 500020:A:2, 500021:A:1, 500021:A:2, 500022:A:1, 500022:A:2, 500022:A:3, and the lines of the back of 500016 to 500022 (docs/scenarios/alep-standalone-scenarios/the-scouring-of-the-shire.md)
// An audit of The Scouring of the Shire, the encounter side quests Muster the Tooks, Ambush Sharkey's Men, Find the Gaffer and Watch the East Road, and Roused Hobbits (the back of each side quest): each test is built from the printed words, the errata and the readings of the scenario's file, on the smallest table of the scene kit, and runs again without its line's records.
import { describe, expect, it } from "vitest";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { answering, drive, finish, idOf, legalIntents, legalTargets, revealFromTop, send, start, statOf, tableFromLayout, type Layout, type LayoutTable } from "../../../../test/harness/scene-kit.ts";
import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import type { PlayerIntent } from "../../../rules/engine/reduce.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";

const SID = "the-scouring-of-the-shire";
const SCOUT = "01016";
const TOOK = "01043";
const SHIRRIFF = "500023~turncoat";
const tableOf = (effects: readonly Effect[]) => (layout: Layout): LayoutTable => tableFromLayout(SID, { stage: "500003", ...layout }, { effects, extra: [SCOUT, TOOK] });
const codeOf = (state: ScenarioState, id: string): string => state.cards[id]?.code ?? "";
const zoneOf = (state: ScenarioState, code: string): string | undefined => state.cards[idOf(state, code)]?.zone;
const inStaging = (state: ScenarioState): string[] => state.staging.map((id) => codeOf(state, id));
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

/** The action of the card is taken now by the first seat; the choices it opens take `pick`. Undefined when it is not offered. */
function takeAction(made: LayoutTable, effectId: string, pick?: (state: ScenarioState) => string): ScenarioState | undefined {
  let run = start(syncConstants(made.state, made.ctx));
  // The Travel phase's action window opens once the players decline to travel.
  if (run.state.window?.kind === "travel") run = send(run, { type: "DeclineTravel" }, made.ctx);
  const trigger = legalIntents(run.state, made.ctx).find((intent) => intent.type === "Trigger" && intent.effectId === effectId);
  if (!trigger) return undefined;
  return drive(made, send(run, trigger as PlayerIntent, made.ctx), (state) => state.window?.kind !== "choose", pick).state;
}
/** The Shirriff a Roused Hobbits turned into an ally: an expectation fails when there is none. */
function shirriffId(state: ScenarioState): string {
  const card = Object.values(state.cards).find((one) => one.code === SHIRRIFF);
  expect(card, "a Shirriff turned into an ally").toBeDefined();
  return card?.id ?? "";
}
function taken(made: LayoutTable, effectId: string, pick?: (state: ScenarioState) => string): ScenarioState {
  const done = takeAction(made, effectId, pick);
  expect(done, `${effectId} is offered`).toBeDefined();
  return done as ScenarioState;
}

/** The first seat's heroes destroy the engaged enemy with `code` (Attack 4 against its Defense). */
function attackEnemy(made: LayoutTable, code: string): ScenarioState {
  const enemy = Object.values(made.state.cards).find((card) => card.code === code && card.zone === "engaged");
  const attackers = (made.state.seats[made.state.activeSeat]?.heroes ?? []).filter((id) => legalTargets(made.state, { type: "DeclareAttackers", cardId: id }, made.ctx).includes(enemy?.id ?? ""));
  const run = send(start(syncConstants(made.state, made.ctx)), { type: "DeclareAttackers", enemyId: enemy?.id ?? "", attackerIds: attackers } as PlayerIntent, made.ctx);
  return finish(run, made.ctx).state;
}

describe("500019 Muster the Tooks", () => {
  lineSpec("500019:A:1", "X is 4 Per Player quest points, and while it is the current quest heroes cannot commit to the quest", (effects) => {
    const one = tableOf(effects)({ seats: 1, staging: ["500019"] });
    const two = tableOf(effects)({ seats: 2, staging: ["500019"] });
    expect([statOf(one.state, one.ctx.cards, "500019", "questPoints"), statOf(two.state, two.ctx.cards, "500019", "questPoints")]).toEqual([4, 8]);
    const stopped = (current: string): { state: ScenarioState; made: LayoutTable } => {
      const made = tableOf(effects)({ seats: 1, phase: "Planning", staging: ["500019"], play: [TOOK], deck: ["f0", "f0"] });
      return { state: questRound(made, { current, stopAtCommit: true }), made };
    };
    const side = stopped("500019");
    expect([statOf(side.state, side.made.ctx.cards, "dh1", "cannotQuest"), statOf(side.state, side.made.ctx.cards, TOOK, "cannotQuest")]).toEqual([1, 0]);
    const main = stopped("main");
    expect(statOf(main.state, main.made.ctx.cards, "dh1", "cannotQuest")).toBe(0);
  });
});

describe("500020 Ambush Sharkey's Men", () => {
  const ambush = (effects: readonly Effect[], target: string): ScenarioState => attackEnemy(tableOf(effects)({ seats: 1, phase: "PlayerAttacks", staging: ["500020"], engaged: [{ code: target, seat: 0, damage: target === "500026" ? 7 : 2 }, { code: "500023", seat: 0 }], deck: ["f0"] }), target);
  lineSpec("500020:A:1", "after a Gang of Ruffians is defeated this card flips over and is revealed", (effects) => {
    const done = ambush(effects, "500026");
    expect(zoneOf(done, "500026")).not.toBe("engaged");
    expect(done.cards[idOf(done, "500020")]?.host).toBe(shirriffId(done));
  });
  lineSpec("500020:A:1", "another enemy defeated does not flip it", (effects) => {
    const gang = ambush(effects, "500026");
    expect(inStaging(gang)).not.toContain("500020");
    const other = ambush(effects, "f0");
    expect(inStaging(other)).toContain("500020");
    expect(engagedWith(other, 0)).toEqual(["500023"]);
  });
  lineSpec("500020:A:2", "at the end of the quest phase with no progress placed on it, a Ruffian from the encounter deck or discard pile is added to the staging area", (effects) => {
    const deck = questRound(tableOf(effects)({ seats: 1, phase: "Planning", staging: ["500020"], deck: ["f0", "f0", "500024", "f0"] }));
    expect(inStaging(deck)).toContain("500024");
    const discard = questRound(tableOf(effects)({ seats: 1, phase: "Planning", staging: ["500020"], deck: ["f0", "f0", "f0"], discard: ["500025"] }));
    expect(inStaging(discard)).toContain("500025");
  });
});

describe("500021 Find the Gaffer", () => {
  lineSpec("500021:A:1", "Travel Action: exhaust a hero you control to place 2 progress here; you cannot declare defenders or attackers this round", (effects) => {
    const made = tableOf(effects)({ seats: 2, phase: "Travel", staging: ["500021"], engaged: [{ code: "500024", seat: 0 }, { code: "500025", seat: 1 }], deck: ["f0"] });
    const done = taken(made, "500021:action:1", answering("dh1").pick);
    expect(progressOn(done, "500021")).toBe(2);
    expect(done.cards[idOf(done, "dh1")]?.exhausted).toBe(true);
    const attackers = (state: ScenarioState, code: string): readonly string[] => legalTargets({ ...state, phase: "Combat" as never }, { type: "DeclareAttackers", cardId: idOf(state, code) }, made.ctx);
    expect(attackers(made.state, "dh1")).toContain(idOf(made.state, "500024"));
    expect(attackers(done, "dh1")).toEqual([]);
    expect(attackers(done, "dh2")).toEqual([]);
    const early = tableOf(effects)({ seats: 1, phase: "Quest", staging: ["500021"], deck: ["f0"] });
    expect(takeAction(early, "500021:action:1")).toBeUndefined();
  });
  // FAULT: the card prints "Forced: When this quest is defeated, flip this card over and reveal it"; the engine sends a side quest defeated by progress from an Action to the encounter discard pile unflipped, and Roused Hobbits is not revealed.
  it.fails("500021:A:2 when this quest is defeated by an Action it flips over and is revealed", () => {
    const effects = EFFECTS;
    const made = tableOf(effects)({ seats: 1, phase: "Travel", staging: [{ code: "500021", progress: 6 }], engaged: [{ code: "500023", seat: 0 }], deck: ["f0"] });
    const done = taken(made, "500021:action:1", answering("dh1").pick);
    expect(engagedWith(done, 0)).toEqual([]);
    expect(done.cards[idOf(done, "500021")]?.host).toBe(shirriffId(done));
  });
});

describe("500022 Watch the East Road", () => {
  lineSpec("500022:A:1", "cannot be chosen as the current quest; X is 1 plus 1 Per Player", (effects) => {
    const one = tableOf(effects)({ seats: 1, staging: ["500022"] });
    const two = tableOf(effects)({ seats: 2, staging: ["500022"] });
    expect([statOf(one.state, one.ctx.cards, "500022", "questPoints"), statOf(two.state, two.ctx.cards, "500022", "questPoints")]).toEqual([2, 3]);
    const made = tableOf(effects)({ seats: 1, phase: "Planning", staging: ["500022", "500016"], deck: ["f0", "f0"] });
    const asked = drive(made, start(syncConstants(made.state, made.ctx)), (state) => state.window?.kind === "choose").state;
    const options = asked.window?.kind === "choose" ? asked.window.options.map((id) => (id === "main" ? id : codeOf(asked, id))) : [];
    expect(options).toEqual(expect.arrayContaining(["main", "500016"]));
    expect(options).not.toContain("500022");
  });
  lineSpec("500022:A:2", "Response at the beginning of the staging step: the first player places any number of progress here and reveals an equal number of encounter cards", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Planning", staging: ["500022"], deck: ["f0", "f0", "f0", "f0", "f0"] });
    const done = questRound(made, { use: ["500022:response:1"], pick: (state) => (state.window?.kind === "choose" ? (state.window.options.find((option) => option === "1") ?? state.window.options[0] ?? "") : "") });
    expect(progressOn(done, "500022")).toBe(1);
    // The staging step reveals 1 card for the player and 1 more for the progress placed.
    expect(done.encounterDeck.length).toBe(3);
  });
  // FAULT: the card prints "Forced: When this quest is defeated, flip this card over and reveal it"; the engine sends a side quest defeated by progress from a Response to the encounter discard pile unflipped, and the engaged Shirriff stays engaged.
  it.fails("500022:A:3 when this quest is defeated by a Response it flips over and is revealed", () => {
    const effects = EFFECTS;
    const made = tableOf(effects)({ seats: 1, phase: "Planning", staging: [{ code: "500022", progress: 1 }], engaged: [{ code: "500023", seat: 0 }], deck: ["f0", "f0", "f0", "f0", "f0"] });
    const done = questRound(made, { use: ["500022:response:1"], pick: (state) => (state.window?.kind === "choose" ? (state.window.options.find((option) => option === "1") ?? state.window.options[0] ?? "") : "") });
    expect(engagedWith(done, 0)).toEqual([]);
    expect(done.cards[idOf(done, "500022")]?.host).toBe(shirriffId(done));
  });
});

describe("500016:B:1 500016:B:2 Roused Hobbits", () => {
  const defeated = (effects: readonly Effect[], engaged: Layout["engaged"], seats: 1 | 2 = 1): ScenarioState =>
    questRound(tableOf(effects)({ seats, phase: "Planning", staging: [{ code: "500016", progress: 5 }], engaged, deck: ["f0", "f0", "f0", "f0"] }), { current: "500016" });
  lineSpec("500016:B:2", "When Revealed: the first player chooses a player to take control of a Shirriff engaged with them and Roused Hobbits is attached to it", (effects) => {
    const done = defeated(effects, [{ code: "500023", seat: 1 }], 2);
    const shirriff = done.cards[shirriffId(done)];
    expect(shirriff?.controller).toBe(1);
    expect(engagedWith(done, 1)).toEqual([]);
    expect(done.cards[idOf(done, "500016")]).toMatchObject({ zone: "attached", host: shirriff?.id });
  });
  lineSpec("500016:B:2", "with no engaged Shirriff Roused Hobbits is removed from the game", (effects) => {
    const done = defeated(effects, [{ code: "500024", seat: 0 }]);
    expect(done.cards[idOf(done, "500016")]?.zone).not.toBe("staging");
    expect(done.cards[idOf(done, "500016")]?.zone).not.toBe("victory");
    expect(done.cards[idOf(done, "500016")]?.zone).not.toBe("attached");
  });
  // FAULT: the card prints "if either attached card would leave play, both cards are removed from the game"; when Voice of Saruman discards the Shirriff, the Shirriff is removed but Roused Hobbits goes to a discard pile.
  it.fails("500016:B:1 if either attached card would leave play, both cards are removed from the game", () => {
    const effects = EFFECTS;
    const done = defeated(effects, [{ code: "500023", seat: 0 }], 2);
    // Voice of Saruman discards the only ally of the player: the Shirriff.
    const ally = shirriffId(done);
    expect(done.cards[ally]?.zone).toBe("play");
    const steps: Parameters<typeof revealFromTop>[3] = [];
    const struck = finish({ state: revealFromTop({ ...done, phase: "Encounter" }, tableOf(effects)({ seats: 1 }).ctx, "500012", steps).state, steps }, tableOf(effects)({ seats: 1 }).ctx, answering("dh1").pick).state;
    expect([struck.cards[ally]?.zone, struck.cards[idOf(struck, "500016")]?.zone]).toEqual(["removed", "removed"]);
  });
});
