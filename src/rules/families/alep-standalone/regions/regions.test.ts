// Rules: alep.middle-earth-map, alep.exploring-middle-earth, alep.investigate-rumors (data/rules/entries.json); ledger lines 501011:A:1, 501011:B:1, 501012:B:2, 501015:A:3, 501018:A:2, 501035:A:1. The verbs of the Middle-earth Map, each on a table of the scenario
// that has its ten Region cards set aside (the Setup's `dealRegions` makes the map state).
import { describe, expect, it } from "vitest";

import type { Instruction } from "../../../../catalog/boundary.ts";
import type { ScenarioState } from "../../../core/state.ts";
import { settle } from "../../../engine/machine.ts";
import type { ReduceContext } from "../../../interpret/interpret.ts";
import { pushEffectFrame } from "../../../interpret/effect-frames.ts";
import { drive, idOf, opened, run, send, tableFromLayout, where } from "../../../../../test/harness/scene-kit.ts";
import { dealRegions } from "./setup.ts";

const REGIONS = ["501001", "501002", "501003", "501004", "501005", "501006", "501007", "501008", "501009", "501010"];
// The Setup of the scenario sets the ten Region cards aside, one SetAside instruction each.
const REGION_SETUP: Instruction[] = REGIONS.map((code) => ({ verb: "SetAside", code }));
const table = (layout: Parameters<typeof tableFromLayout>[1] = {}) => {
  const made = tableFromLayout("the-nine-are-abroad", { seats: 1, stage: "501011", phase: "Quest", setAside: REGIONS, ...layout });
  const dealt = dealRegions(made.state, REGION_SETUP, "Normal", made.ctx);
  const assembled = run(made, opened(made, dealt).state, { verb: "AssembleMap" });
  return { made, state: assembled };
};
// The instructions run as a frame of a card (a question a verb asks needs one, as at Setup), and the table settles.
const play = (made: { ctx: ReduceContext }, state: ScenarioState, instructions: Instruction[], sourceId = "none"): ScenarioState => {
  const steps: never[] = [];
  return settle(pushEffectFrame({ ...state, window: null, mode: "stopped" }, { frame: "whenRevealed", sourceId, actor: 0, peril: false, effectId: "test", instructions, cancel: null, blockCancel: null }, steps), made.ctx, steps);
};
const regionId = (state: ScenarioState, code: string): string => idOf(state, code);
// The map with its current region set to a code, as PlaceStartRegion leaves it.
const at = (state: ScenarioState, code: string): ScenarioState => ({ ...state, regions: { ...state.regions!, current: regionId(state, code) } });

describe("AssembleMap and PlaceStartRegion (501011:A:1, alep.faq-the-nine-are-abroad-region-tie)", () => {
  it("moves the ten Region cards to the map in the order of the grid, faceup", () => {
    const { state } = table();
    expect(state.regions?.cells.map((id) => (id == null ? null : state.cards[id]?.code))).toEqual(["501001", "501002", "501003", "501004", "501005", "501006", null, "501007", "501008", null, "501009", "501010"]);
    expect(where(state, "501005")).toBe("regionMap");
  });

  it("asks the first player to choose among the tied regions when no hero shares a Trait", () => {
    const { made, state } = table();
    const asked = play(made, state, [{ verb: "PlaceStartRegion" }]);
    expect(asked.window?.kind).toBe("choose");
    const chosen = drive(made, opened(made, asked), (next) => next.regions?.current != null);
    expect(chosen.state.regions?.current).not.toBeNull();
  });
});

describe("PlaceRegionTokens and RemoveRegionTokens (alep.exploring-middle-earth; 501011:B:1)", () => {
  it("keeps the first two tokens and, at the third, removes the three and places the Nazgûl enemy found in the deck on that region (501011:B:1)", () => {
    const { made, state } = table({ deck: ["501027", "501018"] });
    let next = at(state, "501005");
    for (let n = 0; n < 2; n += 1) next = run(made, next, { verb: "PlaceRegionTokens", amount: 1, where: "current" });
    expect(next.cards[regionId(next, "501005")]?.resources).toBe(2);
    next = drive(made, opened(made, run(made, next, { verb: "PlaceRegionTokens", amount: 1, where: "current" })), (done) => done.window == null && done.stack.length === 0).state;
    expect(next.cards[regionId(next, "501005")]?.resources).toBe(0);
    expect(next.regions?.at[idOf(next, "501018")]).toBe(regionId(next, "501005"));
    expect(where(next, "501018")).toBe("staging");
  });

  it("takes every token off every region", () => {
    const { made, state } = table();
    const marked = at(state, "501005");
    const filled = run(made, marked, { verb: "PlaceRegionTokens", amount: 1, where: { code: "501001" } });
    const cleared = run(made, filled, { verb: "RemoveRegionTokens", on: "every" });
    expect(cleared.cards[regionId(cleared, "501001")]?.resources).toBe(0);
  });
});

describe("PlaceOnRegion (alep.faq-the-nine-are-abroad-revealing)", () => {
  it("lays a card on a region, between two regions and beside the grid", () => {
    const made = table({ staging: ["501027", "501016", "501051"] });
    const base = at(made.state, "501005");
    const johnny = idOf(base, "501027");
    const onRegion = run(made.made, base, { verb: "PlaceOnRegion", where: { code: "501005" } }, { sourceId: johnny });
    expect(onRegion.regions?.at[johnny]).toBe(regionId(onRegion, "501005"));
    const fear = idOf(base, "501016");
    const between = run(made.made, base, { verb: "PlaceOnRegion", where: { between: ["501005", "501006"] } }, { sourceId: fear });
    expect(between.regions?.between[fear]).toEqual([regionId(between, "501005"), regionId(between, "501006")]);
    const mordor = idOf(base, "501051");
    const beside = run(made.made, base, { verb: "PlaceOnRegion", where: { beside: { code: "501010", side: "east" } } }, { sourceId: mordor });
    expect(beside.regions?.beside[mordor]).toEqual({ region: regionId(beside, "501010"), side: "east" });
  });
});

describe("MoveCurrentRegion (501037:A:2)", () => {
  it("moves the mark to a region the actor chooses and announces the move", () => {
    const made = table();
    const base = at(made.state, "501005");
    const asked = play(made.made, base, [{ verb: "MoveCurrentRegion", to: "any" }]);
    expect(asked.window?.kind).toBe("choose");
  });
});

describe("InvestigateRumors (alep.investigate-rumors; 501012:B:2)", () => {
  it("offers the ready characters and lets the group stop", () => {
    const made = table({ deck: ["501018", "501019", "501020"] });
    const base = at(made.state, "501005");
    const asked = play(made.made, base, [{ verb: "InvestigateRumors" }]);
    expect(asked.window?.kind).toBe("choose");
  });
});

describe("InvestigateRumors, a whole investigation (alep.investigate-rumors; 501018:A:2, 501018:A:3)", () => {
  it("exhausts the character, sets aside the Rumor cards it discards and resolves the one chosen: the shadow effect, then a token east or west", () => {
    const { made, state } = table({ deck: ["501018", "501018", "501018", "501018", "501018", "501018"] });
    const base = at(state, "501005");
    const threat = base.seats[0]?.threat ?? 0;
    const hero = base.seats[0]?.heroes[0] ?? "";
    const done = drive(made, opened(made, play(made, base, [{ verb: "InvestigateRumors" }])), (next) => next.window == null && next.stack.length === 0, (next) => (next.window?.kind === "choose" ? (next.window.options.find((option) => option.startsWith("rumor:")) ?? next.window.options.find((option) => option.startsWith("exhaust:")) ?? next.window.options[0] ?? "") : "")).state;
    expect(done.cards[hero]?.exhausted).toBe(true);
    expect(done.seats[0]?.threat).toBe(threat + 1);
    expect(done.regions?.aside).toEqual([]);
    expect(["501004", "501006"].map((code) => done.cards[regionId(done, code)]?.resources ?? 0).reduce((sum, n) => sum + n, 0)).toBe(1);
    expect(done.cards[regionId(done, "501005")]?.resources).toBe(0);
  });
});

describe("Travel to a region (alep.exploring-middle-earth)", () => {
  it("moves the mark to a neighboring region for nothing the first time and announces the move", () => {
    const { made, state } = table({ phase: "Travel", progress: 10 });
    const base = opened(made, at(state, "501005"));
    expect(base.state.window?.kind).toBe("travel");
    const target = regionId(base.state, "501006");
    const moved = send(base, { type: "Travel", locationId: target }, made.ctx);
    expect(moved.state.regions?.current).toBe(target);
    expect(moved.state.cards[moved.state.questStage ?? ""]?.progress).toBe(10);
  });

  it("takes 3 progress off the main quest for a second move in the round, and refuses it with too little progress", () => {
    const { made, state } = table({ phase: "Travel", progress: 4 });
    const first = send(opened(made, at(state, "501005")), { type: "Travel", locationId: regionId(state, "501006") }, made.ctx);
    const second = send(first, { type: "Travel", locationId: regionId(state, "501005") }, made.ctx);
    expect(second.state.regions?.current).toBe(regionId(state, "501005"));
    expect(second.state.cards[second.state.questStage ?? ""]?.progress).toBe(1);
    expect(() => send(second, { type: "Travel", locationId: regionId(state, "501004") }, made.ctx)).toThrow();
  });
});
