import { describe, expect } from "vitest";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { engagedCodes, idOf, legalIntents, legalTargets, opened, send, statOf, finish } from "../../../../test/harness/scene-kit.ts";
import { attack, CROWD, crowdOf, endRound, make, MARKET, PLAN, PONY, threats, town, townOf, travel, wolves, revealed, RIOT, VIGILANTE } from "./audit-kit.ts";

// Audit of the printed lines of Control the Town (308023) and Bree Crowd (308022), from data/printed/fell-summer.json and docs/scenarios/fell-summer/strange-news-in-bree.md.

describe("308023 Control the Town, Bree side", () => {
  lineSpec("308023:A:1", "keeps at most 10 progress: a 5 placed on 8 stops at 10 and the rest is lost", (effects) => {
    // Tavern's shadow places 2 on a Town holding 9: 10, not 11.
    const run = attack(effects, "308030", "f3", { staging: [town(9)] });
    expect(townOf(run.run.state).progress).toBe(10);
    expect(townOf(run.run.state).face).not.toBe("B");
  });

  lineSpec("308023:A:2", "flips with Bree Crowd the moment a shadow takes its last progress in an attack, and the rest of the removal is lost", (effects) => {
    const run = attack(effects, PLAN, "f3", { staging: [town(1), CROWD] });
    const state = run.run.state;
    expect([townOf(state).face, townOf(state).progress]).toEqual(["B", 4]);
    expect(crowdOf(state).face).toBe("B");
    expect(threats(state)[0]).toBe(28);
  });

  lineSpec("308023:B:1", "takes 6 again when it flips back to Bree, and 4 when the Wolf-cult takes it", (effects) => {
    const run = attack(effects, PLAN, "f3", { staging: [town(2), CROWD] });
    expect(townOf(run.run.state).progress).toBe(4);
    expect(townOf(run.run.state).face).toBe("B");
  });

  lineSpec("308023:B:2", "a removal asking for more than it holds raises each player's threat by 1, once; an exact one raises nothing", (effects) => {
    // The Prancing Pony removes 2 at the end of the round.
    const short = make(effects, { seats: 2, phase: "Combat", active: PONY, staging: [wolves(1)], threat: [20, 30] });
    const after = endRound(short);
    expect(townOf(after).progress).toBe(0);
    expect(townOf(after).face).toBe("B");
    // +1 for the shortfall and +1 for the refresh phase.
    expect(threats(after)).toEqual([22, 32]);
    const exact = make(effects, { seats: 2, phase: "Combat", active: PONY, staging: [wolves(2)], threat: [20, 30] });
    expect(threats(endRound(exact))).toEqual([21, 31]);
  });

  lineSpec("308023:B:3", "offers its Response when progress makes it 10, then loses all and flips to the Bree side with 6; at 9 nothing is offered", (effects) => {
    for (const [held, flips] of [[9, true], [8, false]] as const) {
      const made = make(effects, { phase: "Travel", staging: [wolves(held), { code: CROWD, upgraded: true }, MARKET], play: [], heroResources: 1 });
      const run = travel(made, MARKET, ["308027:response:1", "308023:response:1"]);
      expect([townOf(run.state).face, townOf(run.state).progress]).toEqual(flips ? ["A", 6] : ["B", 9]);
      expect(crowdOf(run.state).face).toBe(flips ? "A" : "B");
      expect(run.offered.includes("308023:response:1")).toBe(flips);
    }
  });
});

describe("308022 Bree Crowd", () => {
  lineSpec("308022:A:1", "Nervous side: threat is the number of players, and it takes no damage and stays in the staging area", (effects) => {
    for (const seats of [1, 2] as const) {
      const made = make(effects, { seats, staging: [town(6), CROWD] });
      expect(statOf(made.state, made.ctx.cards, CROWD, "threat")).toBe(seats);
    }
    const met = make(effects, { phase: "Encounter", staging: [town(6), CROWD], threat: [50, 50] });
    expect(legalTargets(opened(met).state, { type: "Engage" }, met.ctx)).not.toContain(idOf(met.state, CROWD));
    // Bree Vigilante's shadow deals 1 to the attacker of a Riot! attack: the Crowd keeps none.
    const hit = revealed(make(effects, { staging: [town(6), CROWD], deck: [VIGILANTE, "f0"] }), RIOT);
    expect(hit.cards[idOf(hit, CROWD)]!.damage).toBe(0);
  });

  lineSpec("308022:B:1", "Panicked side: threat is twice the number of players", (effects) => {
    for (const seats of [1, 2] as const) {
      const made = make(effects, { seats, staging: [wolves(4), { code: CROWD, upgraded: true }] });
      expect(statOf(made.state, made.ctx.cards, "308022~back", "threat")).toBe(seats * 2);
    }
  });

  lineSpec("308022:B:2", "attacks each player at 35 threat or higher and no one at 34, with two players", (effects) => {
    const made = make(effects, { seats: 2, phase: "Encounter", staging: [wolves(4), { code: CROWD, upgraded: true }], threat: [34, 35], deck: ["f0", "f0", "f0"] });
    const attacked: number[] = [];
    let run = opened(made);
    for (let guard = 0; guard < 60 && run.state.phase !== "Refresh" && run.state.round === 1; guard += 1) {
      const window = run.state.window;
      if (window?.kind === "defense") {
        attacked.push(window.seat);
        run = send(run, { type: "Undefended", heroId: run.state.seats[window.seat]!.heroes[0]! }, made.ctx);
      } else if (window?.kind === "choose") run = finish(run, made.ctx);
      else if (window?.kind === "chooseEnemy") run = send(run, { type: "ChooseEnemy", enemyId: window.options[0]! }, made.ctx);
      else {
        const intent = legalIntents(run.state, made.ctx).find((one) => one.type === "Pass" || one.type === "DeclineEngage" || one.type === "DeclineAttack");
        if (!intent) break;
        run = send(run, intent as never, made.ctx);
      }
    }
    expect(attacked).toEqual([1]);
    expect(engagedCodes(run.state, 1)).toEqual([]);
  });
});

