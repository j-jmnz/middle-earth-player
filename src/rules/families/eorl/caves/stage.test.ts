import { describe, expect, it } from "vitest";

import { choose, openCaves, optionsOf, runRecordSettled } from "../../../../../test/harness/caves/caves-kit.ts";
import { idOf, legalIntents, send } from "../../../../../test/harness/scene-kit.ts";
import { syncConstants } from "../../../interpret/constants.ts";
import { settle } from "../../../engine/machine.ts";
import type { EngineStep } from "../../../core/intents.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { asCurrentQuest } from "../../sidequests/fixture.ts";
import { placeQuestProgress } from "../../../quest/quest.ts";

// Rules: rr.replacement-effects, rr.first-player, alep.caves-movement, alep.search-this-cave, rr.quest-advancement; ledger lines 304142:B:1 to B:3, 304143:A:1, 304143:B:1, 304143:B:2 (docs/scenarios/oaths-of-the-rohirrim/the-glittering-caves.md, The Caves Map, Progress).
const settled = (layout: Record<string, unknown>, extra: readonly string[] = []) => {
  const table = openCaves({ deck: ["304113", "304113"], ...layout }, { extra });
  return { table, state: settle({ ...syncConstants(table.state, table.ctx), window: null, mode: "stopped" }, table.ctx, []) };
};
// Progress of a successful quest (a framework step, not a card effect: the stage's `noEffectProgress` bars only the card effects).
const place = (table: ReturnType<typeof openCaves>, state: ScenarioState, amount: number): ScenarioState => {
  const steps: EngineStep[] = [];
  return settle({ ...placeQuestProgress(state, amount, table.cards, steps, () => false), window: null, mode: "stopped" }, table.ctx, steps);
};
const progress = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.progress ?? 0;

describe("stage 1B progress", () => {
  it("places the progress that would go on the stage on the one cave with a token, and the stage keeps none", () => {
    const { table, state } = settled({ caves: { at: ["304135"] } });
    const done = place(table, state, 3);
    expect([progress(done, "304142"), progress(done, "304135")]).toEqual([0, 3]);
  });

  it("asks the first player to split it among the caves with a token, one point at a time", () => {
    const { table, state } = settled({ seats: 2, firstPlayer: 1, caves: { at: ["304135", "304136"] } });
    const open = place(table, state, 2);
    expect(open.window?.kind).toBe("choose");
    expect(open.window?.kind === "choose" ? open.window.seat : -1).toBe(1);
    expect(optionsOf(open)).toEqual([idOf(state, "304135"), idOf(state, "304136")]);
    const second = choose(table, open, idOf(state, "304136"));
    const done = choose(table, second, idOf(state, "304136"));
    expect([progress(done, "304135"), progress(done, "304136"), progress(done, "304142")]).toEqual([0, 2, 0]);
  });

  it("places it on one cave when both players are at it, with no question", () => {
    const { table, state } = settled({ seats: 2, caves: { at: ["304135", "304135"] } });
    const done = place(table, state, 4);
    expect(done.window).toBeNull();
    expect(progress(done, "304135")).toBe(4);
  });
});

describe("stage 2B progress", () => {
  it("is distributed among any caves, tokens or not", () => {
    const { table, state } = settled({ stage: "304143", caves: { at: ["304135"] } });
    const open = place(table, state, 1);
    expect(optionsOf(open)).toHaveLength(12);
    const done = choose(table, open, idOf(state, "304141"));
    expect(progress(done, "304141")).toBe(1);
    expect(progress(done, "304143")).toBe(0);
  });
});

describe("the stage Travel Action", () => {
  it("is offered to a player at a cave with 4 progress and a connected cave, in the Travel phase, and removes 4 to move", () => {
    const { table, state } = settled({ phase: "Travel", caves: { at: ["304130"], progress: { "304130": 5 } } });
    const ready = { ...state, phase: "Travel" as const, window: { kind: "pass" } as never, mode: "travel" as const };
    const trigger = legalIntents(ready, table.ctx).find((intent) => intent.type === "Trigger" && intent.cardId === idOf(ready, "304142"));
    expect(trigger).toBeDefined();
    const after = send({ state: ready, steps: [] }, { type: "Trigger", cardId: idOf(ready, "304142"), effectId: "304142:action:1" } as never, table.ctx);
    const asked = after.state;
    expect([...optionsOf(asked)].sort()).toEqual([idOf(ready, "304131"), idOf(ready, "304134")].sort());
    const done = choose(table, asked, idOf(ready, "304134"));
    expect(done.caves?.at[0]).toBe(idOf(ready, "304134"));
    expect(progress(done, "304130")).toBe(1);
  });

  it("is not offered with fewer than 4 progress on the cave", () => {
    const { table, state } = settled({ caves: { at: ["304130"], progress: { "304130": 3 } } });
    const ready = { ...state, phase: "Travel" as const, window: { kind: "pass" } as never, mode: "travel" as const };
    expect(legalIntents(ready, table.ctx).some((intent) => intent.type === "Trigger" && intent.cardId === idOf(ready, "304142"))).toBe(false);
  });
});

describe("stage 1B advance and stage 2A", () => {
  it("advances to stage 2 when a search leaves exactly 1 undamaged cave, and the Horn is attached to it", () => {
    const damaged = Array.from({ length: 12 }, (_, at) => String(304130 + at)).filter((code) => code !== "304139" && code !== "304141");
    const { table, state } = settled({ setAside: ["304111"], caves: { at: ["304130"], damage: damaged, clues: { "304130": "304124" } } });
    const done = runRecordSettled(table, [{ verb: "SearchThisCave" }] as never, { state });
    expect(done.questStage != null ? done.cards[done.questStage]?.code : null).toBe("304143");
    const horn = done.cards[idOf(done, "304111")];
    expect([horn?.zone, horn?.host, done.caves?.horn]).toEqual(["under", idOf(done, "304141"), idOf(done, "304141")]);
  });
});

describe("progress from a player card under stage 1B", () => {
  const scene = () => settled({ active: "304114", caves: { at: ["304135"] } });

  it("puts a player card's progress on the active location (a hero's Pick and PlaceProgressOn, the record of Snowbourn Scout)", () => {
    const { table, state } = scene();
    const done = runRecordSettled(table, [{ verb: "Pick", pick: { type: "location", control: "any" } }, { verb: "PlaceProgressOn", amount: 1, target: "picked" }], { state, code: "dh1" });
    expect(progress(done, "304114")).toBe(1);
  });

  it("puts a player card's progress on the current quest on the active location first and drops what would reach the stage (a hero's ProgressQuest)", () => {
    const { table, state } = scene();
    const quest = state.cards[idOf(state, "304114")];
    expect(quest?.progress).toBe(0);
    const done = runRecordSettled(table, [{ verb: "ProgressQuest", amount: 2 }], { state, code: "dh1" });
    expect([progress(done, "304114"), progress(done, "304142"), progress(done, "304135")]).toEqual([2, 0, 0]);
  });

  it("drops the share that reaches the stage once the active location is full", () => {
    const { table, state } = settled({ active: { code: "304114", progress: 0 }, caves: { at: ["304135"] } });
    const points = table.cards.get("304114")?.questPoints ?? 0;
    const done = runRecordSettled(table, [{ verb: "ProgressQuest", amount: points + 3 }], { state, code: "dh1" });
    expect([progress(done, "304114"), progress(done, "304142"), progress(done, "304135")]).toEqual([points, 0, 0]);
  });

  it("puts a player card's progress on a player side quest that is the current quest, and drops the stage's share (mec108.side-quests-in-play)", () => {
    const { table, state } = settled({ staging: [{ code: "10058" }], caves: { at: ["304135"] } }, ["10058"]);
    const quest = idOf(state, "10058");
    const current = asCurrentQuest({ ...state, sideQuests: true }, quest);
    const done = runRecordSettled(table, [{ verb: "ProgressQuest", amount: 2 }], { state: current, code: "dh1" });
    expect([progress(done, "10058"), progress(done, "304142"), progress(done, "304135")]).toEqual([2, 0, 0]);
  });

  it("still places an encounter card's progress on the stage on the caves", () => {
    const { table, state } = settled({ caves: { at: ["304135"] } });
    const done = runRecordSettled(table, [{ verb: "ProgressQuest", amount: 2 }], { state, code: "304142" });
    expect([progress(done, "304142"), progress(done, "304135")]).toEqual([0, 2]);
  });
});
