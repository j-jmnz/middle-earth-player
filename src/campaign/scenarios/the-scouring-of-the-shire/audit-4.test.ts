// Rules: rr.quest-advancement, rr.step-3-4, rr.forced, rr.travel, faq.progress-without-advancing, alep.sharkey-deck, alep.errata.500003 (data/rules/entries.json); ledger lines 500001:A:1, 500001:B:1, 500001:B:2, 500002:A:1, 500002:B:1, 500002:B:2, 500002:B:3, 500003:A:1, 500003:B:1, 500003:B:2, 500008:A:2, 500009:A:1, 500009:A:2 (docs/scenarios/alep-standalone-scenarios/the-scouring-of-the-shire.md)
// An audit of The Scouring of the Shire, the stages 1 to 3 and the two locations of the Shire: each test is built from the printed words, the rule spans and the readings of the scenario's file, on the smallest table of the scene kit, and runs again without its line's records.
import { describe, expect } from "vitest";

import { answer as answerOf, endRound } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { answering, drive, idOf, legalIntents, resolveRecords, send, start, tableFromLayout, type Layout, type LayoutTable } from "../../../../test/harness/scene-kit.ts";
import type { Effect } from "../../../catalog/boundary.ts";
import { pileOf } from "../../../rules/core/piles.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import type { PlayerIntent } from "../../../rules/engine/reduce.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";

const SID = "the-scouring-of-the-shire";
const SCOUT = "01016";
const ARNOR = "01015";
const tableOf = (effects: readonly Effect[]) => (layout: Layout): LayoutTable => tableFromLayout(SID, { stage: "500003", ...layout }, { effects, extra: [SCOUT, ARNOR] });
const threatOf = (state: ScenarioState, seat = 0): number => state.seats[seat]?.threat ?? -1;
const codeOf = (state: ScenarioState, id: string): string => state.cards[id]?.code ?? "";
const zoneOf = (state: ScenarioState, code: string): string | undefined => state.cards[idOf(state, code)]?.zone;
const stageCode = (state: ScenarioState): string => codeOf(state, state.questStage ?? "");
const stageOf = (state: ScenarioState): ScenarioState["cards"][string] | undefined => state.cards[state.questStage ?? ""];
const inStaging = (state: ScenarioState): string[] => state.staging.map((id) => codeOf(state, id));
const engagedWith = (state: ScenarioState, seat: number): string[] => (state.seats[seat]?.engaged ?? []).map((id) => codeOf(state, id));

/**
 * The round is played from the layout's phase (Planning) to the end of the quest phase: the first player chooses `current` (the main quest when absent) when asked, both hero stand-ins (and `more`) commit, and
 * the other choices take `pick`. Stops once the quest phase is over.
 */
function questRound(made: LayoutTable, options: { current?: string; commit?: readonly string[]; pick?: (state: ScenarioState) => string; use?: readonly string[]; until?: (state: ScenarioState) => boolean } = {}): ScenarioState {
  let run = start(syncConstants(made.state, made.ctx));
  const committed = new Set<number>();
  for (let guard = 0; guard < 60 && !run.state.lost && !run.state.stageCleared; guard += 1) {
    const state = run.state;
    if (options.until?.(state) === true || (state.phase !== "Planning" && state.phase !== "Quest" && state.window?.kind !== "choose")) break;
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

describe("500001 Many Partings", () => {
  lineSpec("500001:A:1", "Setup: every set-aside Sharkey card goes into the Sharkey deck, a second encounter deck, and the other set-aside cards stay set aside", (effects) => {
    const made = tableOf(effects)({ stage: "500001", side: "A", setAside: ["500007", "500010", "500011", "500012"], deck: ["f0", "f0"] });
    const done = resolveRecords(made.state, made.ctx, "500001", "setup", idOf(made.state, "500001")).state;
    expect(pileOf(done, "sharkeyDeck").map((id) => codeOf(done, id)).sort()).toEqual(["500010", "500011", "500012"]);
    expect(zoneOf(done, "500007")).toBe("setAside");
  });
  const action = (state: ScenarioState, made: LayoutTable): PlayerIntent | undefined => legalIntents(state, made.ctx).find((intent) => intent.type === "Trigger" && intent.effectId === "500001:action:1") as PlayerIntent | undefined;
  lineSpec("500001:B:1", "Action: exhaust a non-Fellowship hero and discard a resource from its pool, then add 2 tokens to the set-aside Saruman", (effects) => {
    const made = tableOf(effects)({ stage: "500001", phase: "Quest", setAside: ["500007"], heroResources: 2, deck: ["f0"] });
    const trigger = action(made.state, made);
    expect(trigger).toBeDefined();
    const done = drive(made, send(start(syncConstants(made.state, made.ctx)), trigger as PlayerIntent, made.ctx), (state) => state.window?.kind !== "choose", answering("dh1").pick).state;
    expect(done.cards[idOf(done, "dh1")]).toMatchObject({ exhausted: true, resources: 1 });
    expect(done.cards[idOf(done, "dh2")]).toMatchObject({ exhausted: false, resources: 2 });
    expect(done.cards[idOf(done, "500007")]?.resources).toBe(2);
  });
  lineSpec("500001:B:1", "a hero with no resource, an exhausted hero or Frodo Baggins (a Fellowship hero) cannot pay", (effects) => {
    const ready = tableOf(effects)({ stage: "500001", phase: "Quest", setAside: ["500007"], heroResources: 1, deck: ["f0"] });
    expect(action(ready.state, ready)).toBeDefined();
    const empty = tableOf(effects)({ stage: "500001", phase: "Quest", setAside: ["500007"], heroResources: 0, sagaHero: { resources: 3 }, deck: ["f0"] });
    expect(action(empty.state, empty)).toBeUndefined();
    const tired = tableOf(effects)({ stage: "500001", phase: "Quest", setAside: ["500007"], heroResources: 1, exhaustedCards: ["dh1", "dh2"], deck: ["f0"] });
    expect(action(tired.state, tired)).toBeUndefined();
  });
  lineSpec("500001:B:2", "at the end of the planning phase the stage advances", (effects) => {
    const made = tableOf(effects)({ stage: "500001", phase: "Planning", setAside: ["500007"], deck: ["f0", "f0"] });
    const done = drive(made, start(syncConstants(made.state, made.ctx)), (state) => state.phase !== "Planning");
    expect(stageCode(done.state)).toBe("500002");
  });
});

describe("500002 Escorted Prisoners", () => {
  lineSpec("500002:A:1", "When Revealed: Brandywine Gate becomes the active location (a location active returns to the staging area) and Three-farthing Stone joins the staging area", (effects) => {
    const made = tableOf(effects)({ stage: "500002", side: "A", setAside: ["500008", "500009"], active: "place", deck: ["f0"] });
    const done = resolveRecords(made.state, made.ctx, "500002", "whenRevealed", idOf(made.state, "500002")).state;
    expect(zoneOf(done, "500008")).toBe("activeLocation");
    expect(inStaging(done)).toEqual(expect.arrayContaining(["500009", "place"]));
  });
  // The stage holds the printed 12 quest points; Three-farthing Stone (Threat 1) in the staging area holds it from advancing.
  const quested = (effects: readonly Effect[], layout: Layout, options: { commit?: readonly string[]; pick?: (state: ScenarioState) => string } = {}): ScenarioState => questRound(tableOf(effects)({ stage: "500002", seats: 1, phase: "Planning", deck: ["f0", "f0", "f0", "f0"], ...layout }), options);
  lineSpec("500002:B:1", "the stage cannot have more than 12 progress tokens on it", (effects) => {
    const done = quested(effects, { progress: 10, staging: ["500009"] });
    expect(stageOf(done)?.progress).toBe(12);
  });
  lineSpec("500002:B:3", "the players cannot advance while Three-farthing Stone is in play, and advance once it is not", (effects) => {
    const held = quested(effects, { progress: 10, staging: ["500009"] });
    expect(stageCode(held)).toBe("500002");
    const free = quested(effects, { progress: 10 });
    expect(stageCode(free)).toBe("500003");
  });
  lineSpec("500002:B:2", "at the end of the quest phase with no progress placed by questing, the first player raises their threat by 3", (effects) => {
    const none = quested(effects, { seats: 2, firstPlayer: 1 }, { commit: [] });
    expect([threatOf(none, 0), threatOf(none, 1)]).toEqual([28, 31]);
    const some = quested(effects, { seats: 2, firstPlayer: 1 });
    expect(threatOf(some, 1)).toBe(28);
  });
  lineSpec("500002:B:2", "with more than 3 progress placed by questing a player engaged with 2 Shirriff may discard 1 of them", (effects) => {
    const done = quested(effects, { engaged: [{ code: "500023", seat: 0 }, { code: "500023", seat: 0 }] }, { pick: answering("discard").pick });
    expect(engagedWith(done, 0)).toHaveLength(1);
    expect(threatOf(done)).toBe(28);
  });
});

describe("500003 Raise the Shire", () => {
  lineSpec("500003:A:1", "When Revealed: 3 of the set-aside non-Doom side quests are put into play (never Gríma's Choice)", (effects) => {
    const made = tableOf(effects)({ stage: "500003", side: "A", setAside: ["500015", "500016", "500017", "500018", "500019"], deck: ["f0"] });
    const done = resolveRecords(made.state, made.ctx, "500003", "whenRevealed", idOf(made.state, "500003")).state;
    const quests = inStaging(done).filter((code) => /^5000(1[5-9]|2[0-2])$/.test(code));
    expect(quests).toHaveLength(3);
    expect(quests).not.toContain("500015");
    const few = tableOf(effects)({ stage: "500003", side: "A", setAside: ["500015", "500016"], deck: ["f0"] });
    expect(inStaging(resolveRecords(few.state, few.ctx, "500003", "whenRevealed", idOf(few.state, "500003")).state)).toEqual(["500016"]);
  });
  // Rouse the Cottons (6 quest points) holds 5 progress: the heroes' 4 willpower defeat it.
  const defeated = (effects: readonly Effect[], layout: Layout): ScenarioState => questRound(tableOf(effects)({ stage: "500003", seats: 1, phase: "Planning", staging: [{ code: "500016", progress: 5 }], ...layout }), { current: "500016" });
  lineSpec("500003:B:1", "after a side quest is defeated, a Shirriff from the encounter deck is added to the staging area", (effects) => {
    const done = defeated(effects, { deck: ["f0", "f0", "500023", "f0"] });
    expect(inStaging(done)).toContain("500023");
  });
  lineSpec("500003:B:1", "the Shirriff may come from the discard pile", (effects) => {
    const done = defeated(effects, { deck: ["f0", "f0", "f0", "f0"], discard: ["500023"] });
    expect(inStaging(done)).toContain("500023");
  });
  const roundEnd = (effects: readonly Effect[], seats: 1 | 2, answer: string, rounds = 1): ScenarioState => {
    const acts = Array.from({ length: rounds }, () => [endRound, answerOf(answer)]).flat();
    return playedLayout(SID, { stage: "500003", seats, phase: "Combat", deck: ["f0", "f0", "f0", "f0", "f0", "f0"] }, acts, effects, !effects.some((effect) => effect.lines.includes("500003:B:2"))).run.state;
  };
  lineSpec("500003:B:2", "at the end of the round 1 token goes on the stage and each player raises their threat by the total; the players may stay", (effects) => {
    const done = roundEnd(effects, 2, "stay");
    expect(stageOf(done)?.resources).toBe(1);
    expect([threatOf(done, 0), threatOf(done, 1)]).toEqual([30, 30]);
    expect(stageCode(done)).toBe("500003");
  });
  lineSpec("500003:B:2", "or advance to the next stage", (effects) => {
    expect(["500004", "500005"]).toContain(stageCode(roundEnd(effects, 1, "advance")));
  });
});

describe("500008 Brandywine Gate and 500009 Three-farthing Stone", () => {
  lineSpec("500008:A:2", "after Brandywine Gate is explored each player searches the encounter deck for a Feather-capped Shirriff and engages it", (effects) => {
    const made = tableOf(effects)({ stage: "500002", seats: 2, phase: "Planning", active: { code: "500008", progress: 0 }, deck: ["f0", "f0", "500023", "500023", "f0"] });
    const done = questRound(made);
    expect([engagedWith(done, 0), engagedWith(done, 1)]).toEqual([["500023"], ["500023"]]);
  });
  lineSpec("500009:A:1", "the players cannot travel to it unless there are 12 progress tokens on Escorted Prisoners", (effects) => {
    const travels = (progress: number): boolean => {
      const made = tableOf(effects)({ stage: "500002", seats: 1, phase: "Travel", progress, staging: ["500009"] });
      return legalIntents(made.state, made.ctx).some((intent) => intent.type === "Travel");
    };
    expect(travels(12)).toBe(true);
    expect(travels(11)).toBe(false);
  });
  lineSpec("500009:A:2", "after it is explored each player reduces their threat by 3", (effects) => {
    const made = tableOf(effects)({ stage: "500002", seats: 2, phase: "Planning", active: { code: "500009", progress: 5 }, deck: ["f0", "f0", "f0", "f0"] });
    const done = questRound(made, { use: ["500009:response:1"] });
    expect([threatOf(done, 0), threatOf(done, 1)]).toEqual([25, 25]);
  });
});
