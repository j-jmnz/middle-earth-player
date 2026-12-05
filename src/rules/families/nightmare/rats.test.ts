// Rules: rr.forced, rr.in-play-and-out-of-play (data/rules/entries.json). Brown Water Rats of the Journey Along the Anduin Nightmare deck, run with
// its real records (src/effects/authored/nightmare/) on fixture cards under their codes, for the ledger line 900204:A:2 (data/printed/nightmare.json).
import { expect, it } from "vitest";

import { AUTHORED_EFFECTS as ANDUIN } from "../../../effects/authored/nightmare/mirkwood-paths/journey-along-the-anduin.ts";

import { destroyCard } from "../../core/destroy.ts";
import { definePrinted } from "../../core/printed.ts";
import { updateCard, type ScenarioState } from "../../core/state.ts";
import { cardMap, hero, idleScenario } from "../../core/test-fixture.ts";
import { moveCard, spawn } from "../../core/zones.ts";
import { settle } from "../../engine/machine.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { leavePlay } from "../encounter/moves.ts";

const cards = cardMap([
  definePrinted({ code: "900202", name: "Marshland Outlaws", type: "enemy", traits: ["Marshland"], engagementCost: 21, threat: 2, attack: 2, defense: 2, health: 8 }),
  definePrinted({ code: "900204", name: "Brown Water Rats", type: "enemy", traits: ["Creature", "Rat"], engagementCost: 1, threat: 1, attack: 1, defense: 1, health: null }),
  definePrinted({ code: "01082", name: "Hill Troll", type: "enemy", traits: ["Troll"], engagementCost: 30, threat: 1, attack: 6, defense: 3, health: 9 }),
  definePrinted({ code: "s1", name: "To the River...", type: "quest", questPoints: 8 }),
  definePrinted({ code: "s2", name: "Anduin Passage", type: "quest", questPoints: 16 }),
  definePrinted({ code: "s3", name: "Ambush on the Shore", type: "quest", questPoints: 0 }),
  hero("frodo", "spirit", 8, 2),
]);
const ctx: ReduceContext = { effects: ANDUIN, cards };

// Stage `code` in play, a hero, a copy of the Rats in the staging area and one engaged, Marshland Outlaws engaged and a Hill Troll in the staging area.
function table(code: "s2" | "s3") {
  const base: ScenarioState = { ...idleScenario(1), stages: [{ code: "s1" }, { code: "s2" }, { code: "s3" }], firstPlayer: 0 };
  const stage = spawn(base, code, { zone: "questStage" });
  const frodo = spawn(updateCard(stage.state, stage.id, { face: "B" }), "frodo", { zone: "heroes", seat: 0 });
  const staged = spawn(frodo.state, "900204", { zone: "staging" });
  const engaged = spawn(staged.state, "900204", { zone: "engaged", seat: 0 });
  const outlaws = spawn(engaged.state, "900202", { zone: "engaged", seat: 0 });
  const troll = spawn(outlaws.state, "01082", { zone: "staging" });
  const zones = (state: ScenarioState) => [staged.id, engaged.id].map((id) => state.cards[id]?.zone);
  return { state: settle(troll.state, ctx, []), outlaws: outlaws.id, troll: troll.id, zones };
}
const destroy = (state: ScenarioState, id: string) => settle(destroyCard(state, id, cards, [], false, true), ctx, []);

it("discards every Brown Water Rats on stage 3 when the last other enemy leaves play (900204:A:2, leftPlay)", () => {
  const { state, outlaws, troll, zones } = table("s3");
  // An enemy without the Rat trait is left: the Rats stay.
  const one = destroy(state, troll);
  expect(zones(one)).toEqual(["staging", "engaged"]);
  // The last one is destroyed: each copy is discarded, in the staging area and engaged.
  expect(zones(destroy(one, outlaws))).toEqual(["encounterDiscard", "encounterDiscard"]);
});

it("keeps Brown Water Rats in play on stage 2 with only Rats left (900204:A:2, onStage)", () => {
  const { state, outlaws, troll, zones } = table("s2");
  expect(zones(destroy(destroy(state, troll), outlaws))).toEqual(["staging", "engaged"]);
});

it("announces once an enemy an effect moves out of play, and discards the Rats (900204:A:2, MoveEncounterCard)", () => {
  const { state, outlaws, troll, zones } = table("s3");
  const one = destroy(state, troll);
  const moved = moveCard(leavePlay(one, outlaws, ctx, []), outlaws, { zone: "encounterDiscard" });
  expect((moved.pendingEvents ?? []).filter((event) => event.trigger === "leftPlay")).toHaveLength(1);
  expect(zones(settle(moved, ctx, []))).toEqual(["encounterDiscard", "encounterDiscard"]);
});
