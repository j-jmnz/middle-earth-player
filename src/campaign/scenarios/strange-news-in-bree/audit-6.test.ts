import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { answering, engagedCodes, idOf, idsOf, opened, send, statOf, zoneOf, type Layout } from "../../../../test/harness/scene-kit.ts";
import { COLLECTOR, CROWD, crowdOf, FARAMIR, GANDALF, GUARD, GUARDHOUSE, make, MARKET_Q, mine, ORCEYES, playing, PONY, PRIESTESS, revealed, ROAD, RIOT, RUMORS, SQUARE, TAVERN, threats, town, townOf, WEB, wolves } from "./audit-kit.ts";

// The printed lines of Strange News in Bree where one effect lands in the middle of another (docs/agents/card-audit.md): a flip, an explored location or a turned ally inside an attack, two Last Gasps in a row, considered engaged enemies counted.

const damage = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]!.damage;

/** An attack of the engaged f3 in a real combat phase, `defender` declared, every Response in `triggers` used, up to the players' own attacks. */
function attacked(effects: readonly Effect[], layout: Layout, defender: string, triggers: readonly string[] = []) {
  const made = make(effects, { phase: "Encounter", engaged: ["f3"], ...layout });
  let run = send(opened(made), { type: "DeclineEngage" }, made.ctx);
  run = playing(made, run, (state) => state.window?.kind === "defense");
  run = send(run, { type: "DeclareDefender", defenderId: idOf(run.state, defender) }, made.ctx);
  return { made, ...playing(made, run, (state) => state.window?.kind === "playerAttack" || state.round > 1, triggers) };
}

describe("a location explored or a Response used inside an attack", () => {
  lineSpec("308028:A:1", "explored by Tavern's shadow, offers its Response in the attack and the 2 go on the Town", (effects) => {
    const run = attacked(effects, { staging: [town(3)], active: { code: GUARDHOUSE, progress: 3 }, deck: [TAVERN, "f0"] }, "dh1", ["308028:response:1"]);
    expect(zoneOf(run.state, GUARDHOUSE)).toBe("encounterDiscard");
    // Tavern's 2: 1 explores the Guardhouse, 1 on the Town; then its own 2.
    expect(townOf(run.state).progress).toBe(6);
  });

  lineSpec("308023:B:3", "Tavern's shadow takes the Town to 10 in an attack and the Response flips it there", (effects) => {
    const run = attacked(effects, { staging: [wolves(8), { code: CROWD, upgraded: true }], deck: [TAVERN, "f0"] }, "dh1", ["308023:response:1"]);
    expect([townOf(run.state).face, townOf(run.state).progress]).toEqual(["A", 6]);
    expect(crowdOf(run.state).face).toBe("A");
  });

  lineSpec("308012:A:1", "revealed by the Pony that Tavern's shadow explores, turns the defender in the middle of its defense", (effects) => {
    const run = attacked(effects, { staging: [town(6)], active: { code: PONY, progress: 1 }, setAside: ["308018"], piles: { sideQuestDeck: [WEB] }, play: [mine(FARAMIR)], deck: [TAVERN, COLLECTOR, "f0"] }, FARAMIR);
    const turned = Object.values(run.state.cards).find((card) => card.code.startsWith(`${FARAMIR}~`));
    expect(turned?.zone).toBe("engaged");
    expect(turned?.damage).toBe(0);
    expect(run.state.lost).toBe(false);
  });
});

describe("two Last Gasps one after another", () => {
  lineSpec("308032:A:1", "the first empties the Bree Town, which flips before the second takes from the Wolf-cult's", (effects) => {
    const made = make(effects, { staging: [town(2), CROWD], engaged: [{ code: COLLECTOR }, { code: COLLECTOR }], heroResources: 2, deck: ["f0"] });
    const state = revealed(made, RUMORS);
    expect([townOf(state).face, townOf(state).progress]).toEqual(["B", 2]);
    expect(crowdOf(state).face).toBe("B");
    expect(threats(state)[0]).toBe(28);
  });
});

describe("enemies considered engaged", () => {
  lineSpec("308022:B:2", "Bree Crowd counts among the enemies engaged with a player at 35 threat", (effects) => {
    for (const [threat, hurt] of [[35, 2], [34, 1]] as const) {
      const made = make(effects, { phase: "Encounter", threat: [threat, 20], staging: [wolves(4), { code: CROWD, upgraded: true }], engaged: ["f3"], play: [mine(GANDALF)] });
      // Get Off the Road!'s shadow reads the count; its X is what the two heroes and Gandalf take.
      let run = send(opened(make(effects, { phase: "Encounter", threat: [threat, 20], staging: [wolves(4), { code: CROWD, upgraded: true }], engaged: ["f3"], play: [mine(GANDALF)], deck: [ROAD, "f0", "f0"] })), { type: "DeclineEngage" }, made.ctx);
      run = playing(made, run, (now) => now.window?.kind === "defense" || now.window?.kind === "chooseEnemy");
      if (run.state.window?.kind === "chooseEnemy") run = send(run, { type: "ChooseEnemy", enemyId: idOf(run.state, "f3") }, made.ctx);
      run = send(run, { type: "DeclareDefender", defenderId: idOf(run.state, GANDALF) }, made.ctx);
      run = playing(made, run, (now) => now.window?.kind === "defense" || now.window?.kind === "playerAttack");
      expect(damage(run.state, "dh1") + damage(run.state, "dh2") + damage(run.state, GANDALF)).toBe(hurt);
    }
  });

  it("307043:A:1 Orc-eyes counts for Wolf Priestess as a Wolf-cult enemy engaged with the defending player", () => {
    const made = make(EFFECTS, { stage: "308036", phase: "Encounter", staging: [wolves(4), ORCEYES], engaged: [PRIESTESS], deck: ["f0", "f0", "f0"] });
    let run = send(opened(made), { type: "DeclineEngage" }, made.ctx);
    const attacking = () => (run.state.pendingAttack ? run.state.cards[run.state.pendingAttack.enemyId]!.code : "");
    run = playing(made, run, (state) => state.window?.kind === "defense" || state.window?.kind === "chooseEnemy");
    if (run.state.window?.kind === "chooseEnemy") run = send(run, { type: "ChooseEnemy", enemyId: idOf(run.state, PRIESTESS) }, made.ctx);
    expect(attacking()).toBe(PRIESTESS);
    // Printed Attack 3, and 1 for Orc-eyes.
    expect(statOf(run.state, made.ctx.cards, PRIESTESS, "attack")).toBe(4);
  });

  lineSpec("308019:A:2", "at stage 3 an attack on the second player turns his ally, which engages him", (effects) => {
    const made = make(effects, { seats: 2, stage: "308036", phase: "Encounter", staging: [wolves(4), ORCEYES], play: [mine(GUARD, 1)], deck: ["f0", "f0", "f0"] });
    let run = send(opened(made), { type: "DeclineEngage" }, made.ctx);
    run = playing(made, run, (state) => state.window?.kind === "defense" && state.window.seat === 1);
    run = send(run, { type: "DeclareDefender", defenderId: idOf(run.state, GUARD) }, made.ctx);
    run = playing(made, run, (state) => state.window?.kind === "playerAttack" || state.round > 1);
    expect(engagedCodes(run.state, 1).map((code) => code.split("~")[0])).toEqual([GUARD]);
    expect(engagedCodes(run.state, 0)).toEqual([]);
  });
});

describe("Control the Market", () => {
  lineSpec("308013:A:1", "a neutral card's extra resource is paid by any hero", (effects) => {
    const made = make(effects, { phase: "Planning", staging: [town(6), MARKET_Q], hand: [GANDALF], heroResources: 3 });
    const start = opened(made);
    const sent = send(start, { type: "PlayCard", cardId: idOf(start.state, GANDALF), payments: [{ heroId: idOf(start.state, "dh1"), amount: 3 }, { heroId: idOf(start.state, "dh2"), amount: 2 }] }, made.ctx);
    const run = playing(made, sent, (state) => state.window?.kind === "pass", [], answering("resource").pick);
    expect([run.state.cards[idOf(run.state, "dh1")]!.resources, run.state.cards[idOf(run.state, "dh2")]!.resources]).toEqual([0, 0]);
    expect(idsOf(run.state, GANDALF)).toHaveLength(1);
  });
});

describe("what follows a turned ally", () => {
  lineSpec("308012:A:1", "a turned ally that is destroyed goes to its owner's discard pile", (effects) => {
    const made = make(effects, { staging: [town(6)], setAside: ["308018"], play: [mine(FARAMIR), mine(GANDALF)] });
    // Gandalf (cost 5) is the costliest, so he turns; he is then worn to his last hit point and attacked.
    const state = revealed(made, WEB);
    const turned = Object.values(state.cards).find((card) => card.code.startsWith(`${GANDALF}~`))!;
    expect(turned).toBeDefined();
    expect([turned.zone, zoneOf(state, FARAMIR)]).toEqual(["engaged", "play"]);
    const worn = { ...state, mode: "playerAttacks" as const, phase: "Combat" as const, boundaryPhase: "Combat" as const, window: { kind: "playerAttack" as const }, cards: { ...state.cards, [turned.id]: { ...turned, damage: 3 } } };
    const run = playing(made, send(opened(made, worn), { type: "DeclareAttackers", enemyId: turned.id, attackerIds: [idOf(worn, "dh1"), idOf(worn, "dh2"), idOf(worn, FARAMIR)] }, made.ctx), (now) => now.window?.kind === "playerAttack" || now.phase !== "Combat");
    const after = run.state.cards[turned.id]!;
    expect([after.zone, after.code]).toEqual(["discard", GANDALF]);
  });

  lineSpec("308036:B:2", "a turned non-unique ally is a non-unique enemy: its player draws nothing", (effects) => {
    const made = make(effects, { seats: 2, stage: "308036", phase: "Encounter", staging: [wolves(4), ORCEYES], play: [mine(GUARD, 1)], deck: ["f0", "f0", "f0", COLLECTOR, COLLECTOR] });
    let run = send(opened(made), { type: "DeclineEngage" }, made.ctx);
    run = playing(made, run, (state) => state.window?.kind === "defense" && state.window.seat === 1);
    run = send(run, { type: "DeclareDefender", defenderId: idOf(run.state, GUARD) }, made.ctx);
    run = playing(made, run, (state) => state.round > 1 && state.window?.kind !== "choose");
    expect(engagedCodes(run.state, 1).map((code) => code.split("~")[0])).toEqual([GUARD]);
    expect(engagedCodes(run.state, 0)).toEqual([COLLECTOR]);
  });
});

describe("Riot! and the Pony", () => {
  lineSpec("308031:A:1", "a shadow of its first attack explores the Pony, and the second attack still comes", (effects) => {
    const made = make(effects, { seats: 2, staging: [town(6), CROWD], active: { code: PONY, progress: 1 }, piles: { sideQuestDeck: [WEB] }, setAside: ["308018"], play: [mine(FARAMIR)], deck: [TAVERN, "f0", COLLECTOR, PRIESTESS] });
    const state = revealed(made, RIOT);
    expect(zoneOf(state, PONY)).toBe("victory");
    expect(zoneOf(state, TAVERN)).toBe("staging");
    expect([zoneOf(state, WEB), zoneOf(state, COLLECTOR), zoneOf(state, PRIESTESS)]).toEqual(["staging", "staging", "staging"]);
    // The second player's attack is made and lands on his hero.
    expect(damage(state, "dh3")).toBe(2);
  });
});

describe("Riot! with two players", () => {
  for (const [shadow, option, name] of [[SQUARE, "town", "Town Square's choice"], [TAVERN, "", "Tavern's shadow"]] as const) {
    it(`308031:A:1 the first player's attack still lands after ${name}`, () => {
      const made = make(EFFECTS, { seats: 2, staging: [town(6), CROWD], deck: [shadow, "f0", "f0", "f0"] });
      const state = revealed(made, RIOT, answering(option).pick);
      // Bree Crowd (2 Attack), undefended both times, on each player's first hero.
      expect([damage(state, "dh1"), damage(state, "dh3")]).toEqual([2, 2]);
    });
  }
});
