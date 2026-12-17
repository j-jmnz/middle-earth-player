// Rules: alep.multiple-stages, alep.west-and-east, alep.moves-west-or-east, alep.revealing-the-siege-of-erebor, alep.abandoning-a-main-quest, rr.forced, rr.response (data/rules/entries.json).
// An audit sample of The Siege of Erebor (502xxx; data/printed/alep-standalone-scenarios.json): each printed line is tested from its printed words and the rule spans, then run again without its records.
import { describe, expect, it } from "vitest";

import type { EngineStep } from "../../../rules/core/intents.ts";
import type { ScenarioState } from "../../../rules/engine/reduce.ts";
import { answer, endRound, quest, respond, reveal } from "../../../../test/harness/card-spec.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { finish, legalIntents, revealFromTop, send, start, type Layout } from "../../../../test/harness/scene-kit.ts";
import { DALE, EASTERN, EREBOR, RIVERLANDS, damageOn, one, play, stagingCodes, stat, table } from "./audit-kit.ts";

describe("502002 The Eastern Defenses", () => {
  lineSpec("502002:B:1", "Response: after the players quest successfully at this stage, each player at this stage may draw 1 card", (effects) => {
    // Seat 0 is at the Eastern Defenses and quests with an empty staging area; seat 1 is at Erebor and does not quest.
    const done = play({ seats: 2, deckOf: ["f0", "f0", "f0"], siege: { at: [EASTERN, EREBOR] } }, [quest("success"), respond("502002"), answer("draw")], effects);
    expect(done.run.state.seats[0]!.hand.length).toBe(1);
    expect(done.run.state.seats[1]!.hand.length).toBe(0);
  });
  it("502002:B:1 is not offered when the players at the stage fail the quest", () => {
    const made = table({ deckOf: ["f0", "f0"], siege: { at: [EASTERN, EASTERN], staging: { [EASTERN]: ["f3", "f3", "f3"] } } });
    const committed = send(start(made.state), { type: "Commit", cardIds: [made.hero, made.hero2] }, made.ctx);
    const resolved = send(committed, { type: "Pass" }, made.ctx);
    expect(resolved.steps.some((step) => step.kind === "quest" && step.willpower < step.threat)).toBe(true);
    expect(legalIntents(resolved.state, made.ctx).some((intent) => intent.type === "Trigger")).toBe(false);
  });
});

describe("502004 Dale and 502005 Erebor", () => {
  lineSpec("502004:B:2", "During the quest phase, characters at this stage get +1 Attack", (effects) => {
    const quest2 = table({ seats: 2, siege: { at: [DALE, EREBOR] } }, effects);
    expect(stat(quest2, quest2.hero, "attack")).toBe(3);
    expect(stat(quest2, quest2.seat1Hero!, "attack")).toBe(2);
    const combat = table({ seats: 2, phase: "Combat", siege: { at: [DALE, EREBOR] } }, effects);
    expect(stat(combat, combat.hero, "attack")).toBe(2);
  });
  lineSpec("502005:B:2", "During the quest phase, characters at this stage get +1 Defense", (effects) => {
    const quest2 = table({ seats: 2, siege: { at: [DALE, EREBOR] } }, effects);
    expect(stat(quest2, quest2.seat1Hero!, "defense")).toBe(3);
    expect(stat(quest2, quest2.hero, "defense")).toBe(2);
    const combat = table({ seats: 2, phase: "Combat", siege: { at: [DALE, EREBOR] } }, effects);
    expect(stat(combat, combat.seat1Hero!, "defense")).toBe(2);
  });
  lineSpec("502004:B:3", "Response: deal 4 damage to an enemy at this stage", (effects) => {
    const layout: Layout = { siege: { at: [DALE, DALE], staging: { [DALE]: ["502014"], [EASTERN]: ["502016"] } } };
    const done = play(layout, [quest("success"), respond("502004"), answer("here")], effects);
    expect(one(done.run.state, "502014").damage).toBe(4);
    expect(one(done.run.state, "502016").damage).toBe(0);
  });
  lineSpec("502004:B:3", "Response: or deal 2 damage to an enemy at any stage", (effects) => {
    const layout: Layout = { siege: { at: [DALE, DALE], staging: { [DALE]: ["502014"], [EASTERN]: ["502016"] } } };
    const done = play(layout, [quest("success"), respond("502004"), answer("anywhere"), answer("502016")], effects);
    expect(one(done.run.state, "502016").damage).toBe(2);
    expect(one(done.run.state, "502014").damage).toBe(0);
  });
  lineSpec("502010:A:3", "Response: when Dale Besieger is destroyed, remove it from the game and heal 1 damage from the main quest of its stage", (effects) => {
    // 4 damage already on the Besieger (6 hit points): the Dale Response deals the 4 that destroys it.
    const done = play({ siege: { at: [DALE, DALE], damage: { [DALE]: 3 }, staging: { [DALE]: [{ code: "502010", damage: 4 }] } } }, [quest("success"), respond("502004"), answer("here"), respond("502010")], effects);
    expect(one(done.run.state, "502010").zone).toBe("removed");
    expect(damageOn(done.run.state, DALE)).toBe(2);
  });
  lineSpec("502005:B:3", "Response: add Gate of Erebor to this stage's staging area", (effects) => {
    const done = play({ setAside: ["502009"], siege: { at: [EREBOR, EREBOR] } }, [quest("success"), respond("502005")], effects);
    expect(stagingCodes(done.run.state, EREBOR)).toContain("502009");
  });
  lineSpec("502009:A:1", "Response: after an enemy enters this stage's staging area, deal 1 damage to that enemy", (effects) => {
    // Wainriders is marked for the eastmost stage; Gate of Erebor lies in that staging area (an objective is at the stage of its staging area).
    const at = play({ phase: "Encounter", siege: { at: [EREBOR, EREBOR], staging: { [EASTERN]: ["502009"] } } }, [reveal("502013"), respond("502009")], effects);
    expect(stagingCodes(at.run.state, EASTERN)).toContain("502013");
    expect(one(at.run.state, "502013").damage).toBe(1);
    // An enemy that enters another stage's staging area takes nothing.
    const elsewhere = play({ phase: "Encounter", siege: { at: [EREBOR, EREBOR], staging: { [EREBOR]: ["502009"] } } }, [reveal("502013")], effects);
    expect(stagingCodes(elsewhere.run.state, EASTERN)).toContain("502013");
    expect(one(elsewhere.run.state, "502013").damage).toBe(0);
  });
  lineSpec("502009:A:2", "Response: when X damage would be dealt to Erebor, deal X damage to 1 hero you control instead", (effects) => {
    // Fight or Flight deals 1 damage to the main quest of the stage of the player, Erebor.
    const done = play({ phase: "Encounter", siege: { at: [EREBOR, EREBOR], staging: { [EREBOR]: ["502009"] } } }, [reveal("502031"), answer("quest"), respond("502009")], effects);
    expect(damageOn(done.run.state, EREBOR)).toBe(0);
    const heroes = done.run.state.seats[0]!.heroes.map((id) => done.run.state.cards[id]!.damage);
    expect(heroes.reduce((sum, value) => sum + value, 0)).toBe(1);
  });
});

describe("502006 Hold the North", () => {
  lineSpec("502006:A:1", "Forced: at the end of the round deal damage to each main quest equal to its staging enemies, then 2 to the eastmost and place 1 progress here", (effects) => {
    const done = play({ phase: "Combat", siege: { at: [EREBOR, EREBOR], north: 0, staging: { [EREBOR]: ["f0", "f0"], [DALE]: ["f0"] } } }, [endRound], effects);
    const state = done.run.state;
    expect([0, 1, 2, 3].map((stage) => damageOn(state, stage))).toEqual([2, 1, 0, 2]);
    expect(one(state, "502006").progress).toBe(1);
  });
  lineSpec("502006:A:2", "If there are at least 8 progress tokens here and fewer enemies in play than remaining stages, the players win the game", (effects) => {
    // Three enemies in play against four stages: the 8th token wins (Hold the North's own Forced effect places it).
    let won: ReturnType<typeof play> | undefined;
    // Without the record the engine never settles the held win, so the round does not end.
    expect(() => {
      won = play({ phase: "Combat", siege: { at: [EREBOR, EREBOR], north: 7, staging: { [DALE]: ["f0", "f0", "f0"] } } }, [endRound], effects);
    }).not.toThrow();
    expect(won!.run.state.stageCleared).toBe(true);
  });
  it("502006:A:2 does not win with as many enemies as stages", () => {
    const held = play({ phase: "Combat", siege: { at: [EREBOR, EREBOR], north: 7, staging: { [DALE]: ["f0", "f0", "f0", "f0"] } } }, [endRound]);
    expect(held.run.state.stageCleared).toBe(false);
    expect(one(held.run.state, "502006").progress).toBe(8);
  });
});

describe("502007 Eastern Assault and abandoning a main quest", () => {
  // The River Running (When Revealed: 1 damage to The Riverlands) puts the last point on a main quest.
  const riverlandsGone = (state: ScenarioState): boolean => state.siege!.stages[RIVERLANDS]!.gone === true;
  lineSpec("502007:A:2", "If a main quest has at least 8+1 Per Player damage on it, abandon it", (effects) => {
    const solo = play({ phase: "Encounter", siege: { at: [EREBOR, EREBOR], assault: "A", damage: { [RIVERLANDS]: 8 } } }, [reveal("502021")], effects);
    expect(riverlandsGone(solo.run.state)).toBe(true);
    expect(one(solo.run.state, "502003").zone).toBe("victory");
    // 7 damage and the 1 the card deals make 8: one short of 8+1 for one player.
    const short = play({ phase: "Encounter", siege: { at: [EREBOR, EREBOR], assault: "A", damage: { [RIVERLANDS]: 7 } } }, [reveal("502021")], effects);
    expect(riverlandsGone(short.run.state)).toBe(false);
    // Two players: 8+2 is 10.
    const pair = play({ phase: "Encounter", seats: 2, siege: { at: [EREBOR, EREBOR], assault: "A", damage: { [RIVERLANDS]: 8 } } }, [reveal("502021")], effects);
    expect(riverlandsGone(pair.run.state)).toBe(false);
    const pairOver = play({ phase: "Encounter", seats: 2, siege: { at: [EREBOR, EREBOR], assault: "A", damage: { [RIVERLANDS]: 9 } } }, [reveal("502021")], effects);
    expect(riverlandsGone(pairOver.run.state)).toBe(true);
  });
  lineSpec("502007:A:2", "abandons in order: enemies move west by engagement cost, locations are discarded and raise threat, players move west", (effects) => {
    // Dale Besieger puts the 9th damage on Dale at the end of the round. Dale holds the Besieger (engagement 40), the Vanguard (30), City Walls in its staging area and City Gates as its active location.
    const layout: Layout = { phase: "Combat", siege: { at: [DALE, DALE], assault: "A", damage: { [DALE]: 8 }, staging: { [DALE]: ["502010", "502012", "502019"] }, active: { [DALE]: "502024" } } };
    const done = play(layout, [endRound], effects);
    const state = done.run.state;
    expect(state.siege!.stages[DALE]!.gone).toBe(true);
    expect(stagingCodes(state, EREBOR)).toEqual(["502012", "502010"]);
    expect(["502019", "502024"].map((code) => one(state, code).zone)).toEqual(["encounterDiscard", "encounterDiscard"]);
    // 28, +2 for the two locations, +1 for the refresh phase before the end of the round.
    expect(state.seats[0]!.threat).toBe(31);
    expect(state.siege!.at[0]).toBe(EREBOR);
  });
  lineSpec("502007:B:2", "Easy side: if a main quest has at least 10+1 Per Player damage on it, abandon it", (effects) => {
    const short = play({ phase: "Encounter", siege: { at: [EREBOR, EREBOR], assault: "B", damage: { [RIVERLANDS]: 8 } } }, [reveal("502021")], effects);
    expect(riverlandsGone(short.run.state)).toBe(false);
    const solo = play({ phase: "Encounter", siege: { at: [EREBOR, EREBOR], assault: "B", damage: { [RIVERLANDS]: 10 } } }, [reveal("502021")], effects);
    expect(riverlandsGone(solo.run.state)).toBe(true);
  });
  lineSpec("502003:B:2", "Forced: after The Riverlands is added to the victory display, each player discards the ally they control with the highest printed cost", (effects) => {
    // Seat 0 controls Squire of the Citadel (cost 1) and Guardian of Arnor (cost 3); seat 1 controls Squire only.
    const layout: Layout = { phase: "Encounter", seats: 2, play: ["06108", "10116", { code: "06108", seat: 1 }], siege: { at: [EREBOR, EREBOR], assault: "A", damage: { [RIVERLANDS]: 9 } } };
    const made = table(layout, effects, ["06108", "10116"]);
    const steps: EngineStep[] = [];
    const done = finish({ state: revealFromTop(made.state, made.ctx, "502021", steps).state, steps }, made.ctx);
    expect(riverlandsGone(done.state)).toBe(true);
    expect(one(done.state, "10116").zone).toBe("discard");
    const squires = Object.values(done.state.cards).filter((card) => card.code === "06108").map((card) => card.zone);
    expect(squires).toEqual(["play", "discard"]);
  });
  lineSpec("502004:B:4", "Forced: after Dale is added to the victory display, each player discards 1 hero they control", (effects) => {
    // Seat 0 keeps dh1 and discards dh2; seat 1 has the one hero dh3.
    const done = play({ phase: "Encounter", seats: 2, siege: { at: [EREBOR, EREBOR], assault: "A", damage: { [DALE]: 9 } } }, [reveal("502025"), answer("dh2")], effects);
    const state = done.run.state;
    expect(state.siege!.stages[DALE]!.gone).toBe(true);
    expect(one(state, "dh2").zone).toBe("discard");
    expect(one(state, "dh1").zone).toBe("heroes");
    expect(one(state, "dh3").zone).toBe("discard");
  });
  lineSpec("502005:B:4", "Forced: when Erebor is abandoned, the players lose the game", (effects) => {
    // Fight or Flight puts the last damage on Erebor, the stage of the player.
    const done = play({ phase: "Encounter", siege: { at: [EREBOR, EREBOR], assault: "A", damage: { [EREBOR]: 8 } } }, [reveal("502031"), answer("quest")], effects);
    expect(done.run.state.lost).toBe(true);
  });
});

describe("502008 Iron Hills Reinforcements", () => {
  // Any player at any stage may trigger it: the player is at The Eastern Defenses, the card in Dale's staging area.
  const layout: Layout = { siege: { at: [EASTERN, EASTERN], damage: { [DALE]: 3 }, staging: { [DALE]: ["502008"] } } };
  lineSpec("502008:A:2", "Action: exhaust to heal 1 damage from the main quest at this stage", (effects) => {
    const done = play(layout, [respond("502008"), answer("heal")], effects);
    expect(damageOn(done.run.state, DALE)).toBe(2);
    expect(one(done.run.state, "502008").exhausted).toBe(true);
  });
  lineSpec("502008:A:2", "Action: or place 2 progress on a location at this stage", (effects) => {
    const withWalls: Layout = { siege: { at: [EASTERN, EASTERN], staging: { [DALE]: ["502008", "502019"], [EREBOR]: ["502025"] } } };
    const done = play(withWalls, [respond("502008"), answer("progress")], effects);
    expect(one(done.run.state, "502019").progress).toBe(2);
    expect(one(done.run.state, "502025").progress).toBe(0);
  });
  lineSpec("502008:A:2", "Action: or move east or west", (effects) => {
    const east = play(layout, [respond("502008"), answer("east")], effects);
    expect(stagingCodes(east.run.state, RIVERLANDS)).toContain("502008");
    const west = play(layout, [respond("502008"), answer("west")], effects);
    expect(stagingCodes(west.run.state, EREBOR)).toContain("502008");
  });
});
