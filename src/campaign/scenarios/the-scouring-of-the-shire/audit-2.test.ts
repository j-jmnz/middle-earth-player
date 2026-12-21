// Rules: rr.damage, rr.shadow-effects, rr.lasting-effects, rr.when-revealed, mec109.saga-staging-rules (data/rules/entries.json); ledger lines 500033:A:2, 500034:A:1, 500034:A:2, 500035:A:1, 500035:A:2, 500036:A:1, 500036:A:2 (docs/scenarios/alep-standalone-scenarios/the-scouring-of-the-shire.md)
// An audit of The Scouring of the Shire, the encounter treacheries: each test is built from the printed words and the readings of the scenario's file, on the smallest table of the scene kit, and runs again without its line's records.
import { describe, expect } from "vitest";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { answering, fightEnemy, finish, idOf, revealFromTop, statOf, tableFromLayout, type Layout, type LayoutTable } from "../../../../test/harness/scene-kit.ts";
import type { Effect } from "../../../catalog/boundary.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { stagingThreat } from "../../../rules/quest/quest.ts";

const SID = "the-scouring-of-the-shire";
const SCOUT = "01016";
const ARNOR = "01015";
const TOOK = "01043";
const BEORN = "01031";
const tableOf = (effects: readonly Effect[]) => (layout: Layout): LayoutTable => tableFromLayout(SID, { stage: "500003", ...layout }, { effects, extra: [SCOUT, ARNOR, TOOK, BEORN] });
const threatOf = (state: ScenarioState, seat = 0): number => state.seats[seat]?.threat ?? -1;
const damageOf = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.damage ?? -1;
const zoneOf = (state: ScenarioState, code: string): string | undefined => state.cards[idOf(state, code)]?.zone;
const exhaustedOf = (state: ScenarioState, code: string): boolean => state.cards[idOf(state, code)]?.exhausted === true;
const inStaging = (state: ScenarioState): string[] => state.staging.map((id) => state.cards[id]?.code ?? "");

/** The card is revealed from the top of the encounter deck by the first player and the choices it opens are answered. */
function revealWith(made: LayoutTable, code: string, pick?: (state: ScenarioState) => string): ScenarioState {
  const steps: EngineStep[] = [];
  return finish({ state: revealFromTop(made.state, made.ctx, code, steps).state, steps }, made.ctx, pick).state;
}

describe("500033 Once Beloved Place", () => {
  lineSpec("500033:A:2", "each location gets +1 Threat until the end of the round, the location it adds too", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Encounter", staging: ["place"], deck: ["f0", "f0"] });
    const done = revealWith(made, "500033");
    expect(stagingThreat(done, made.ctx.cards)).toBe(3);
    expect(done.encounterDiscard.map((id) => done.cards[id]?.code)).not.toContain("f0");
  });
  lineSpec("500033:A:2", "with fewer than 1 Per Player locations in the staging area, cards are discarded until a location is discarded and added to the staging area", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Encounter", deck: ["f0", "place", "f0"] });
    const done = revealWith(made, "500033");
    // The surge of the card then reveals the next f0.
    expect(inStaging(done)).toEqual(["place", "f0"]);
    expect(done.encounterDiscard.map((id) => done.cards[id]?.code)).toContain("f0");
    expect(stagingThreat(done, made.ctx.cards)).toBe(3);
  });
  lineSpec("500033:A:2", "with two players it adds a location until there are 2 in the staging area", (effects) => {
    const made = tableOf(effects)({ seats: 2, phase: "Encounter", staging: ["place"], deck: ["f0", "place", "f0"] });
    expect(inStaging(revealWith(made, "500033")).filter((code) => code === "place")).toHaveLength(2);
    const full = tableOf(effects)({ seats: 2, phase: "Encounter", staging: ["place", "place"], deck: ["f0", "place", "f0"] });
    expect(inStaging(revealWith(full, "500033")).filter((code) => code === "place")).toHaveLength(2);
  });
});

describe("500034 Against the Rules", () => {
  lineSpec("500034:A:1", "each character with 3 or more printed Attack exhausts, and a player who exhausted none by this effect must choose and exhaust 1 character", (effects) => {
    const strong = revealWith(tableOf(effects)({ seats: 1, phase: "Encounter", deck: ["f0"], play: [BEORN, ARNOR] }), "500034", answering("dh2").pick);
    expect([exhaustedOf(strong, BEORN), exhaustedOf(strong, "dh1"), exhaustedOf(strong, "dh2"), exhaustedOf(strong, ARNOR)]).toEqual([true, false, false, false]);
    const weak = revealWith(tableOf(effects)({ seats: 1, phase: "Encounter", deck: ["f0"], play: [ARNOR] }), "500034", answering("dh2").pick);
    expect([exhaustedOf(weak, "dh1"), exhaustedOf(weak, "dh2"), exhaustedOf(weak, ARNOR)]).toEqual([false, true, false]);
  });
  lineSpec("500034:A:1", "a character with 3 or more Attack that was exhausted already does not count: that player must choose a ready character", (effects) => {
    const done = revealWith(tableOf(effects)({ seats: 1, phase: "Encounter", deck: ["f0"], play: [BEORN], exhaustedCards: [BEORN] }), "500034", answering("dh1").pick);
    expect([exhaustedOf(done, "dh1"), exhaustedOf(done, "dh2")]).toEqual([true, false]);
  });
  lineSpec("500034:A:1", "with two players each player is held to it: the player with no strong character exhausts one of their own", (effects) => {
    const done = revealWith(tableOf(effects)({ seats: 2, phase: "Encounter", deck: ["f0"], play: [BEORN] }), "500034");
    const exhausted = Object.values(done.cards).filter((card) => card.zone !== "heroes" || card.exhausted === true).filter((card) => card.exhausted === true);
    expect(exhausted.map((card) => card.controller).sort()).toEqual([0, 1]);
    expect(exhaustedOf(done, BEORN)).toBe(true);
  });
});

describe("500034:A:2 and 500035:A:2 the Shadow effect of Against the Rules and Take Him, Lads!", () => {
  // Thieving Ruffian: engagement cost 25, Attack 3; the hero stand-in defends with Defense 2.
  for (const [line, shadow] of [["500034:A:2", "500034"], ["500035:A:2", "500035"]] as const) {
    lineSpec(line, "with the defending player's threat higher than the attacker's engagement cost, it gets +2 Attack", (effects) => {
      const done = fightEnemy(tableOf(effects), shadow, "500024", { seats: 1 });
      expect([damageOf(done.run.state, "dh1"), threatOf(done.run.state)]).toEqual([3, 28]);
    });
    lineSpec(line, "with the threat equal to the engagement cost the player raises their threat by 2 instead", (effects) => {
      const done = fightEnemy(tableOf(effects), shadow, "500024", { seats: 1, threat: [25, 25] });
      expect([damageOf(done.run.state, "dh1"), threatOf(done.run.state)]).toEqual([1, 27]);
    });
  }
});

describe("500035 Take Him, Lads!", () => {
  lineSpec("500035:A:1", "raise each player's threat by 4, then each player discards an ally and reduces their threat by its printed cost", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Encounter", deck: ["f0"], play: [ARNOR] });
    const done = revealWith(made, "500035");
    expect(threatOf(done)).toBe(29);
    expect(zoneOf(done, ARNOR)).toBe("discard");
  });
  lineSpec("500035:A:1", "the player chooses the ally of 2, and a player with no ally takes the 4 with no reduction", (effects) => {
    const chosen = revealWith(tableOf(effects)({ seats: 2, phase: "Encounter", deck: ["f0"], play: [SCOUT, ARNOR] }), "500035", answering(SCOUT).pick);
    expect([threatOf(chosen, 0), threatOf(chosen, 1)]).toEqual([31, 32]);
    expect([zoneOf(chosen, SCOUT), zoneOf(chosen, ARNOR)]).toEqual(["discard", "play"]);
  });
});

describe("500036 Sharkey's Men", () => {
  const attackOf = (made: LayoutTable, state: ScenarioState, code: string): number => statOf(state, made.ctx.cards, code, "attack");
  lineSpec("500036:A:1", "each enemy in play gets +1 Attack until the end of the round, an enemy staged already too", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Encounter", engaged: [{ code: "500025", seat: 0 }], staging: ["500023"], deck: ["f0", "f0", "f0"] });
    const done = revealWith(made, "500036");
    expect([attackOf(made, done, "500025"), attackOf(made, done, "500023")]).toEqual([5, 3]);
  });
  lineSpec("500036:A:1", "the Ruffian it adds to the staging area gets the +1 Attack too (an encounter card's lasting effect, rr.lasting-effects), and with 1 Per Player Ruffian enemies in play nothing is added", (effects) => {
    const made = tableOf(effects)({ seats: 1, phase: "Encounter", deck: ["f0", "500024", "f0"] });
    const done = revealWith(made, "500036");
    expect(inStaging(done)).toContain("500024");
    expect(attackOf(made, done, "500024")).toBe(4);
    const held = tableOf(effects)({ seats: 1, phase: "Encounter", engaged: [{ code: "500025", seat: 0 }], deck: ["f0", "500024", "f0"] });
    const same = revealWith(held, "500036");
    expect(inStaging(same)).not.toContain("500024");
    expect(attackOf(held, same, "500025")).toBe(5);
  });
  lineSpec("500036:A:1", "with two players it adds a Ruffian until there are 2 Ruffian enemies in play", (effects) => {
    const made = tableOf(effects)({ seats: 2, phase: "Encounter", engaged: [{ code: "500025", seat: 0 }], deck: ["f0", "500024", "f0"] });
    expect(inStaging(revealWith(made, "500036"))).toEqual(["500024"]);
    const full = tableOf(effects)({ seats: 2, phase: "Encounter", engaged: [{ code: "500025", seat: 0 }, { code: "500024", seat: 1 }], deck: ["f0", "500024", "f0"] });
    expect(inStaging(revealWith(full, "500036"))).toEqual([]);
  });
  // An undefended attack: Thieving Ruffian deals its Attack 3 each time, so the damage on the hero counts the attacks.
  lineSpec("500036:A:2", "Shadow: an attacking Ruffian makes an additional attack, an enemy that is not a Ruffian makes none", (effects) => {
    const ruffian = fightEnemy(tableOf(effects), "500036", "500024", { seats: 1 }, { undefended: true });
    expect(ruffian.run.state.cards[idOf(ruffian.run.state, "dh1")]?.zone).toBe("discard");
    const other = fightEnemy(tableOf(effects), "500036", "500023", { seats: 1 }, { undefended: true });
    expect(threatOf(other.run.state)).toBe(31);
  });
  lineSpec("500036:A:2", "the defending player may discard an ally they control to cancel the additional attack", (effects) => {
    const asked = answering("cancel");
    const done = fightEnemy(tableOf(effects), "500036", "500024", { seats: 1, play: [SCOUT] }, { undefended: true, pick: asked.pick });
    expect(asked.asked[0]).toEqual(expect.arrayContaining(["cancel", "allow"]));
    expect(zoneOf(done.run.state, SCOUT)).toBe("discard");
    expect(damageOf(done.run.state, "dh1")).toBe(3);
  });
});
