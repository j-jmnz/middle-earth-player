import { describe, expect, it } from "vitest";

import { cardMap, fixtureDefinition, hero } from "../../../core/test-fixture.ts";
import { definePrinted } from "../../../core/printed.ts";
import { runInstruction } from "../../../interpret/interpret.ts";
import { blankScenario, type ScenarioState } from "../../../core/state.ts";
import { spawn } from "../../../core/zones.ts";
import { freeSlot } from "../../south/locations.ts";
import { mirrorActiveOf, mirrorTravelNext } from "./active.ts";

// Rules: alep.the-mirror-of-galadriel-active-location, alep.the-mirror-of-galadriel-retreat (data/rules/entries.json); ledger lines 505053:A:3, 505047:A:2.
// Each player's active location in a shared staging area, and Retreat X.

const stage = definePrinted({ code: "stage-1", name: "Stage", type: "quest", questPoints: 9 });
const hill = definePrinted({ code: "hill", name: "Hill", type: "location", threat: 0, questPoints: 2 });
const vale = definePrinted({ code: "vale", name: "Vale", type: "location", threat: 0, questPoints: 5 });
const cards = cardMap([hero("sam", "leadership", 8, 2), hero("pip", "lore", 8, 2), stage, hill, vale]);

function table(seats: 1 | 2): ScenarioState {
  let state = blankScenario({ seatCount: seats, seed: 5, definition: fixtureDefinition(["stage-1"]) });
  state = spawn(state, "sam", { zone: "heroes", seat: 0 }).state;
  if (seats === 2) state = spawn(state, "pip", { zone: "heroes", seat: 1 }).state;
  state = spawn(state, "stage-1", { zone: "questStage" }, "B").state;
  return { ...state, mirror: { modules: {} } };
}
const idOf = (state: ScenarioState, code: string) => Object.values(state.cards).find((card) => card.code === code)?.id ?? "";

describe("each player's active location (505019:A:1)", () => {
  it("takes the slot of the traveling player and leaves the other free", () => {
    const state = table(2);
    expect(freeSlot({ ...state, activeSeat: 0 })).toBe("activeLocation");
    expect(freeSlot({ ...state, activeSeat: 1 })).toBe("secondActiveLocation");
    const first = spawn(state, "hill", { zone: "activeLocation" });
    expect(freeSlot({ ...first.state, activeSeat: 0 })).toBeNull();
    expect(freeSlot({ ...first.state, activeSeat: 1 })).toBe("secondActiveLocation");
  });

  it("reads the traveler from the Travel frame, not from the window another player's reveal opened", () => {
    const state = table(2);
    const frame = { id: "f1", frame: "travel" as const, cardId: null, seat: 1, peril: false, step: 1, data: { kind: "none" as const } };
    expect(freeSlot({ ...state, activeSeat: 0, stack: [frame] })).toBe("secondActiveLocation");
  });

  it("gives each player without an active location an opportunity, in turn order from the first player", () => {
    let state: ScenarioState = { ...table(2), firstPlayer: 1 };
    expect(mirrorTravelNext(state)).toBe(1);
    state = { ...state, travelDone: [1] };
    expect(mirrorTravelNext(state)).toBe(0);
    state = spawn({ ...state, travelDone: [1] }, "hill", { zone: "activeLocation" }).state;
    expect(mirrorTravelNext(state)).toBe("done");
    expect(mirrorActiveOf(state, 0)).toBe(idOf(state, "hill"));
    expect(mirrorActiveOf(state, 1)).toBeNull();
  });
});

describe("Retreat X (505047:A:2)", () => {
  const retreat = (state: ScenarioState, seat: number, amount: number) => runInstruction(state, { verb: "Retreat", amount }, { seat, sourceId: null }, { effects: [], cards }, []);

  it("fills the retreating player's active location and puts the excess on the quest, past the other player's", () => {
    let state = spawn(table(2), "hill", { zone: "activeLocation" }).state;
    state = spawn(state, "vale", { zone: "secondActiveLocation" }).state;
    const after = retreat(state, 0, 3);
    expect(after.cards[idOf(state, "hill")]?.zone).toBe("encounterDiscard");
    expect(after.cards[idOf(after, "vale")]?.progress).toBe(0);
    expect(after.cards[after.questStage ?? ""]?.progress).toBe(1);
  });

  it("puts all of it on the quest when the player has no active location", () => {
    const state = spawn(table(2), "vale", { zone: "secondActiveLocation" }).state;
    const after = retreat(state, 0, 3);
    expect(after.cards[idOf(after, "vale")]?.progress).toBe(0);
    expect(after.cards[after.questStage ?? ""]?.progress).toBe(3);
  });
});
