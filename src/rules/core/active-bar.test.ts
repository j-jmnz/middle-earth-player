import { describe, expect, it } from "vitest";

import { fixtureDefinition, hero } from "./test-fixture.ts";
import { definePrinted } from "./printed.ts";
import { blankScenario, type ScenarioState } from "./state.ts";
import { moveCard, spawn } from "./zones.ts";
import type { Instruction } from "../../catalog/boundary.ts";
import { runInstruction, type ReduceContext } from "../interpret/interpret.ts";
import { travelBlocked } from "../interpret/restrictions.ts";
import { makeActiveIn } from "../families/south/locations.ts";
import { travelTo } from "../quest/quest.ts";

// Rules: rr.active-location, rr.cannot (data/rules/entries.json); ledger lines 307092:A:2, 309073:B:1, 310103:A:1. A location that "cannot become the active location" stays where it is by every way a location becomes active.

const cards = new Map([
  definePrinted({ code: "stage", name: "Stage", type: "quest", questPoints: 9 }),
  definePrinted({ code: "here", name: "Here", type: "location", threat: 1, questPoints: 4 }),
  definePrinted({ code: "there", name: "There", type: "location", threat: 1, questPoints: 4 }),
  definePrinted({ code: "309060", name: "Girdley Island", type: "location", threat: 1, questPoints: 4 }),
  hero("sam", "leadership", 8, 2),
].map((card) => [card.code, card] as const));
const ctx: ReduceContext = { effects: [], cards };

/** "There" is the active location; the card `code` lies in the zone and holds the bar, or the table holds it for every location. */
function table(code: string, zone: "staging" | "setAside" = "staging", byTable = false) {
  let state: ScenarioState = { ...blankScenario({ seatCount: 1, seed: 7, definition: fixtureDefinition(["stage"]) }), phase: "Quest", boundaryPhase: "Quest" };
  state = spawn(state, "sam", { zone: "heroes", seat: 0 }).state;
  state = spawn(state, "stage", { zone: "questStage" }, "B").state;
  const old = spawn(state, "there", { zone: "activeLocation" });
  const made = spawn(old.state, code, { zone });
  const holder = byTable ? "table" : made.id;
  const bar = { instanceId: holder, sourceId: made.id, stat: "cannotBecomeActive", amount: 1, until: "endOfGame" } as const;
  return { id: made.id, old: old.id, state: { ...made.state, modifiers: [...made.state.modifiers, bar] } };
}

const run = (state: ScenarioState, instruction: Instruction, sourceId: string | null = null): ScenarioState => runInstruction(state, instruction, { seat: 0, sourceId }, ctx, []);

// Each way, run on the barred card: what it returns must leave the card where it was and the active location as it was.
const WAYS: readonly (readonly [string, "staging" | "setAside", (state: ScenarioState, id: string) => ScenarioState])[] = [
  ["a move to the active location slot", "staging", (state, id) => moveCard(state, id, { zone: "activeLocation" })],
  ["the reader that replaces the active location", "staging", makeActiveIn],
  ["an effect that makes a staging location active (MakeActive)", "staging", (state, id) => run(state, { verb: "MakeActive", target: "self" }, id)],
  ["an encounter card that moves it there (MoveEncounterCard)", "staging", (state, id) => run(state, { verb: "MoveEncounterCard", card: "self", to: "activeLocation" }, id)],
  ["a set-aside location made active (MakeSetAsideActive)", "setAside", (state) => run(state, { verb: "MakeSetAsideActive", code: "here" })],
];

describe("cannot become the active location", () => {
  it.each(WAYS)("holds against %s", (_name, zone, way) => {
    const { state, id, old } = table("here", zone);
    const after = way(state, id);
    expect([after.cards[id]?.zone, after.activeLocation, after.cards[old]?.zone]).toEqual([zone, old, "activeLocation"]);
  });

  it("holds against travel: travel is refused, and a travel that resolves no refusal moves nothing", () => {
    const { state, id, old } = table("here");
    const free = moveCard(state, old, { zone: "staging" });
    expect(travelBlocked(free, ctx, id)).toBe(true);
    expect(travelTo(free, id, cards)).toBeNull();
  });

  it.each(WAYS)("held by the table (309073:B:1) holds against %s", (_name, zone, way) => {
    const { state, id, old } = table("here", zone, true);
    const after = way(state, id);
    expect([after.cards[id]?.zone, after.activeLocation]).toEqual([zone, old]);
  });

  it("held by the table lets Girdley Island become active", () => {
    const { state, id } = table("309060", "staging", true);
    expect(travelBlocked(state, ctx, id)).toBe(false);
    expect(makeActiveIn(state, id).activeLocation).toBe(id);
  });
});
