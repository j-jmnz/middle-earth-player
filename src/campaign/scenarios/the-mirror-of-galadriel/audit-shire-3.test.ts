import { describe, expect, it } from "vitest";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { idOf, resolveRecords, statOf, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { timeLimit } from "../../../rules/families/angmar/time.ts";
import { flagged, type ScenarioState } from "../../../rules/core/state.ts";


// The third part of the audit of The Mirror of Galadriel written from the printed lines: the quest stages 505005 to 505008. Each test plays the stage's own records and again without them, where it must fail.
const ID = "the-mirror-of-galadriel";
const table = (effects: readonly Effect[], layout: Layout, extra: readonly string[] = []) => tableFromLayout(ID, layout, { effects, extra });
const zoneOf = (state: ScenarioState, code: string) => Object.values(state.cards).filter((card) => card.code === code).map((card) => card.zone);
const withModule = (state: ScenarioState, wave: "wave1" | "wave2" | "villain", code: string): ScenarioState => ({ ...state, mirror: { ...state.mirror!, modules: { ...state.mirror!.modules, [wave]: idOf(state, code) } } });
// The answer: the first of the wanted options the window offers, else its first option.
const prefer = (...wanted: string[]) => (state: ScenarioState): string => {
  const options = state.window?.kind === "choose" ? state.window.options : [];
  const named = (option: string): string => state.cards[option]?.code ?? option;
  return options.find((option) => wanted.includes(option) || wanted.includes(named(option))) ?? options[0] ?? "";
};
const stageOf = (state: ScenarioState): string | undefined => (state.questStage ? state.cards[state.questStage]?.code : undefined);

describe("505005 Things that Yet May Be", () => {
  lineSpec("505005:B:1", "sets the boons aside, lets each player put logged boons into play, then advances to the next stage", (effects) => {
    // Seat 0 logged the Tier 1 boon 505011 (5 copies); it is put into play from the log, the other copies stay set aside.
    const made = table(effects, { stage: "505005", mirror: { log: [["505011"]] }, staging: [] });
    const done = resolveRecords(made.state, made.ctx, "505005", "whenRevealed", idOf(made.state, "505005"), prefer("505011"));
    const copies = zoneOf(done.state, "505011");
    expect([copies.filter((zone) => zone === "setAside").length, copies.length, stageOf(done.state)]).toEqual([4, 5, "505006"]);
  });
});

describe("505005 setup", () => {
  lineSpec("505005:A:1", "before Player Setup the players choose a Scenario, a Villain, a Wave 1 and a Wave 2 objective and remove the unchosen objectives", (effects) => {
    const made = table(effects, { stage: "505005", setAside: ["505020", "505043", "505021", "505022", "505036", "505037"], staging: [] });
    const state: ScenarioState = { ...made.state, mirror: { modules: {}, begun: true } as ScenarioState["mirror"] };
    const done = resolveRecords(state, made.ctx, "505005", "setup", idOf(state, "505005"), prefer("505021", "505036"));
    const modules = Object.fromEntries(Object.entries(done.state.mirror?.modules ?? {}).map(([name, id]) => [name, done.state.cards[id as string]?.code]));
    expect([modules.scenario, modules.villain, modules.wave1, modules.wave2, zoneOf(done.state, "505022"), zoneOf(done.state, "505037")]).toEqual(["505020", "505043", "505021", "505036", ["removed"], ["removed"]]);
  });
});

describe("505006 The First Wave", () => {
  lineSpec("505006:A:1", "reveals a Wall location from the encounter deck, shuffles, reveals the Wave 1 objective and makes its deck current", (effects) => {
    const made = table(effects, { stage: "505006", side: "A", mirror: {}, setAside: ["505021"], deck: ["505045", "treachery"], staging: [] }, ["505045"]);
    const state = withModule(made.state, "wave1", "505021");
    const done = resolveRecords(state, made.ctx, "505006", "whenRevealed", idOf(state, "505006"));
    expect([zoneOf(done.state, "505045"), zoneOf(done.state, "505021").includes("setAside"), done.state.mirror?.current]).toEqual([["staging"], false, "wave1"]);
  });

  it("505006:A:1 reveals only one Wall location with two players", () => {
    const made = table(EFFECTS, { seats: 2, stage: "505006", side: "A", mirror: {}, setAside: ["505021"], deck: ["505045", "506076"], staging: [] }, ["505045", "506076"]);
    const state = withModule(made.state, "wave1", "505021");
    const done = resolveRecords(state, made.ctx, "505006", "whenRevealed", idOf(state, "505006"));
    expect([...zoneOf(done.state, "505045"), ...zoneOf(done.state, "506076")].filter((zone) => zone === "staging")).toHaveLength(1);
  });

  lineSpec("505006:B:1", "has Defense and Time 2", (effects) => {
    const made = table(effects, { stage: "505006" });
    const synced = syncConstants(made.state, made.ctx);
    expect([flagged(synced, idOf(synced, "505006"), "defenseKeyword"), timeLimit(synced, made.ctx, "505006")]).toEqual([true, 2]);
  });

  lineSpec("505006:B:2", "when the last time counter is removed, distribute damage equal to the progress here among the characters, then advance", (effects) => {
    const made = table(effects, { stage: "505006", progress: 2, timeCounters: 1 });
    const done = resolveRecords(made.state, made.ctx, "505006", "forced", idOf(made.state, "505006"), prefer("decline"));
    const damage = ["dh1", "dh2", "dh3"].reduce((sum, code) => sum + (Object.values(done.state.cards).find((card) => card.code === code)?.damage ?? 0), 0);
    expect([damage, stageOf(done.state)]).toEqual([2, "505007"]);
  });
});

// A Wave 2 Commander: the title 505035 attached to Captain Sahír (11076).
const COMMANDER: Layout = { staging: ["11076"], attached: [{ code: "505035", to: "11076" }] };
const EASY: ScenarioState["modifiers"][number] = { instanceId: "table", sourceId: "table", stat: "easyMode", amount: 1, until: "endOfRound" };
const earned = (state: ScenarioState): number => state.mirror?.log?.[0]?.length ?? 0;

describe("The earned boons", () => {
  lineSpec("505005:B:1", "in Easy mode each player may earn a random Tier 1 boon", (effects) => {
    const made = table(effects, { stage: "505005", staging: [] });
    const easy: ScenarioState = { ...made.state, mirror: { modules: {}, begun: true, resolved: true } as ScenarioState["mirror"], modifiers: [...made.state.modifiers, EASY] };
    const taken = resolveRecords(easy, made.ctx, "505005", "whenRevealed", idOf(easy, "505005"), prefer("earn"));
    const declined = resolveRecords(easy, made.ctx, "505005", "whenRevealed", idOf(easy, "505005"), prefer("decline"));
    const plain = resolveRecords({ ...easy, modifiers: made.state.modifiers }, made.ctx, "505005", "whenRevealed", idOf(easy, "505005"), prefer("earn"));
    expect([earned(taken.state), earned(declined.state), earned(plain.state)]).toEqual([1, 0, 0]);
  });

  const closing = (effects: readonly Effect[], code: string, layout: Layout, ...choice: string[]): ScenarioState => {
    const made = table(effects, { stage: code, timeCounters: 1, mirror: {}, setAside: ["505011", "505012", "505015"], ...layout }, ["505035", "11076"]);
    return resolveRecords(made.state, made.ctx, code, "forced", idOf(made.state, code), prefer(...choice)).state;
  };
  lineSpec("505006:B:2", "a player may earn a random Tier 1 boon when X is less than 5 Per Player and no Wave 1 Commander is in play", (effects) => {
    expect([earned(closing(effects, "505006", { progress: 4 }, "earn")), earned(closing(effects, "505006", { progress: 4 }, "decline")), earned(closing(effects, "505006", { progress: 5 }, "earn"))]).toEqual([1, 0, 0]);
  });
  lineSpec("505007:B:3", "a player may earn a Tier 1 or Tier 2 boon of their choice when X is less than 5 Per Player and no Wave 2 Commander is in play", (effects) => {
    const chosen = closing(effects, "505007", { progress: 4 }, "earn", "505015");
    expect([earned(chosen), chosen.mirror?.log?.[0]?.[0], earned(closing(effects, "505007", { progress: 5 }, "earn", "505015")), earned(closing(effects, "505007", { progress: 4, ...COMMANDER }, "earn", "505015"))]).toEqual([1, "505015", 0, 0]);
  });
  lineSpec("505007:B:3", "distributes the progress here as damage among the characters and advances to The Villain", (effects) => {
    const done = closing(effects, "505007", { progress: 3 }, "decline");
    const damage = Object.values(done.cards).filter((card) => card.code.startsWith("dh")).reduce((sum, card) => sum + card.damage, 0);
    expect([damage, stageOf(done)]).toEqual([3, "505008"]);
  });
});

describe("505007 The Second Wave and 505008 The Villain", () => {
  lineSpec("505007:A:1", "shuffles the Wave 1 deck and the discard pile into the encounter deck, reveals the Wave 2 objective and makes its deck current", (effects) => {
    const made = table(effects, { stage: "505007", side: "A", mirror: { current: "wave1" }, setAside: ["505036"], piles: { wave1Deck: ["505045"] }, discard: ["treachery"], deck: [], staging: [] }, ["505045"]);
    const state = withModule(made.state, "wave2", "505036");
    const done = resolveRecords(state, made.ctx, "505007", "whenRevealed", idOf(state, "505007"));
    expect([zoneOf(done.state, "505045"), zoneOf(done.state, "treachery"), zoneOf(done.state, "505036").includes("setAside"), done.state.mirror?.current]).toEqual([["encounterDeck"], ["encounterDeck"], false, "wave2"]);
  });

  lineSpec("505007:B:1", "has Defense and Time 2", (effects) => {
    const made = table(effects, { stage: "505007" });
    const synced = syncConstants(made.state, made.ctx);
    expect([flagged(synced, idOf(synced, "505007"), "defenseKeyword"), timeLimit(synced, made.ctx, "505007")]).toEqual([true, 2]);
  });

  lineSpec("505007:B:2", "Commander enemies are immune to player card effects, other enemies are not", (effects) => {
    const made = table(effects, { stage: "505007", ...COMMANDER, engaged: ["f3"] }, ["505035", "11076"]);
    const synced = syncConstants(made.state, made.ctx);
    expect([flagged(synced, idOf(synced, "11076"), "immuneToPlayerCards"), flagged(synced, idOf(synced, "f3"), "immuneToPlayerCards")]).toEqual([true, false]);
  });

  lineSpec("505008:A:1", "shuffles the Wave 2 deck and the discard pile into the encounter deck, reveals the Villain objective and makes its deck current", (effects) => {
    const made = table(effects, { stage: "505008", side: "A", mirror: { current: "wave2" }, setAside: ["505043"], piles: { wave2Deck: ["505045"] }, discard: ["treachery"], deck: [], staging: [] }, ["505045"]);
    const state = withModule(made.state, "villain", "505043");
    const done = resolveRecords(state, made.ctx, "505008", "whenRevealed", idOf(state, "505008"));
    expect([zoneOf(done.state, "505045"), zoneOf(done.state, "treachery"), done.state.mirror?.current]).toEqual([["encounterDeck"], ["encounterDeck"], "villain"]);
  });

  lineSpec("505008:B:1", "has Defense and Time 2", (effects) => {
    const made = table(effects, { stage: "505008" });
    const synced = syncConstants(made.state, made.ctx);
    expect([flagged(synced, idOf(synced, "505008"), "defenseKeyword"), timeLimit(synced, made.ctx, "505008")]).toEqual([true, 2]);
  });

  lineSpec("505008:B:2", "its quest points are 10 Per Player", (effects) => {
    const one = table(effects, { stage: "505008" });
    const two = table(effects, { stage: "505008", seats: 2 });
    expect([statOf(syncConstants(one.state, one.ctx), one.ctx.cards, "505008", "questPoints"), statOf(syncConstants(two.state, two.ctx), two.ctx.cards, "505008", "questPoints")]).toEqual([10, 20]);
  });

  lineSpec("505008:B:2", "while any Commander enemy is in play the Villain enemy cannot take damage", (effects) => {
    const check = (layout: Layout): boolean => {
      const made = table(effects, { stage: "505008", ...layout }, ["505035", "11076", "505057"]);
      const synced = syncConstants(made.state, made.ctx);
      return flagged(synced, idOf(synced, "505057"), "cannotTakeDamage");
    };
    expect([check({ staging: ["505057", "11076"], attached: [{ code: "505035", to: "11076" }] }), check({ staging: ["505057", "f3"] })]).toEqual([true, false]);
  });

  lineSpec("505008:B:3", "when the last time counter is removed the players lose", (effects) => {
    const made = table(effects, { stage: "505008", timeCounters: 1 });
    const done = resolveRecords(made.state, made.ctx, "505008", "forced", idOf(made.state, "505008"));
    expect(done.state.lost === true || done.state.failure != null).toBe(true);
  });
});
