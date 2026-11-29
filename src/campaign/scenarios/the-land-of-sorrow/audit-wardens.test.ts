// Rules: rr.guarded, rr.objective-cards, rr.quest-advancement, rr.travel, rr.staging, rr.forced, rr.response, rr.immune, rr.in-play-and-out-of-play, rr.engaged, rr.defending-player (data/rules/entries.json); ledger lines of data/printed/vengeance-of-mordor.json
// 22118:A:2 22118:A:3 22119:A:2 22119:A:3 22120:A:2 22120:A:3 22121:A:1 22121:A:2 22122:A:1 22122:A:2 22123:A:1 22123:A:2 22124:A:2 22125:A:2 22126:A:2 22127:A:2 22127:A:3 22128:A:1 22128:A:2 22129:A:1 22129:A:2
// 22130:A:1 22130:A:2 22130:A:3 22131:A:2 22131:A:3 22132:A:1 22132:A:2 22133:A:1 22133:A:2 22135:A:1 22135:B:1 22135:B:2 22135:B:3 22136:A:1 22136:B:1 22136:B:2 22136:B:3.
// An audit of The Land of Sorrow (card-audit): each test is built from the printed words, the rule spans and the rulings of docs/scenarios/vengeance-of-mordor/the-land-of-sorrow.md. A line's test runs again without the line's records and must fail there (`lineSpec`).
// The Setup and the Camp moments run on the real deal (`buildStart`), a combat line through a real attack (`fightEnemy`).
import { describe, expect, it } from "vitest";
import type { Effect } from "../../../catalog/boundary.ts";
import { type ScenarioState } from "../../../rules/core/state.ts";
import type { PlayerIntent } from "../../../rules/engine/reduce.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { finish, idOf, legalTargets, opened, send, type Layout } from "../../../../test/harness/scene-kit.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { pick } from "../../../../test/harness/pick.ts";
import { ULWARTH, LORGAN, BORLACH, EDRAHIL, ARADOR, FARIN, STAGE1, LEGOLAS, ARAGORN, tableOf, questPhase, cardOf, atDefense, hurtHero, fought, inHand, DECKS, triggerFor, passAttack } from "./audit-kit.ts";

describe("22118:A:2 22119:A:2 22120:A:2 only the engaged player can declare attackers or defenders against a Warden", () => {
  for (const [line, warden] of [["22118:A:2", ULWARTH], ["22119:A:2", LORGAN], ["22120:A:2", BORLACH]] as const) {
    lineSpec(line, "a Ranged hero of the other player cannot attack the Warden engaged with the first player; the engaged player can, and the other player can attack an ordinary enemy", (effects) => {
      const targetsOf = (enemy: string, seat: 0 | 1, attacker: string): string[] => {
        const made = tableOf(effects)({ seats: 2, phase: "PlayerAttacks", engaged: [{ code: enemy, seat: 0 }], heroes: [{ code: LEGOLAS, seat: 1 }], play: ["ally"] });
        const state = { ...made.state, activeSeat: seat };
        return legalTargets(state, { type: "DeclareAttackers", cardId: idOf(state, attacker) }, made.ctx).map((id) => state.cards[id]?.code ?? "");
      };
      expect(targetsOf("f0", 1, LEGOLAS)).toEqual(["f0"]);
      expect(targetsOf(warden, 1, LEGOLAS)).toEqual([]);
      expect(targetsOf(warden, 0, "dh1")).toEqual([warden]);
    });
    lineSpec(line, "a Sentinel hero of the other player cannot defend against the Warden's attack on the first player; the first player's own characters can, and the Sentinel can defend against an ordinary enemy", (effects) => {
      const defenders = (enemy: string): string[] => {
        const { made, run } = atDefense(effects, enemy, { seats: 2, heroes: [{ code: ARAGORN, seat: 1 }] });
        return legalTargets(run.state, { type: "DeclareDefender" }, made.ctx).map((id) => run.state.cards[id]?.code ?? "").sort();
      };
      expect(defenders("f0")).toEqual(["dh1", "dh2", ARAGORN].sort());
      expect(defenders(warden)).toEqual(["dh1", "dh2"]);
    });
  }
});


describe("22118:A:3 Ulwarth allies", () => {
  lineSpec("22118:A:3", "no ally can be declared as an attacker against Ulwarth or as a defender against its attack; heroes can, and allies can attack and defend against another Warden", (effects) => {
    const attackTargets = (enemy: string): string[] => {
      const made = tableOf(effects)({ phase: "PlayerAttacks", engaged: [{ code: enemy, seat: 0 }], play: ["ally"] });
      return legalTargets(made.state, { type: "DeclareAttackers", cardId: idOf(made.state, "ally") }, made.ctx).map((id) => made.state.cards[id]?.code ?? "");
    };
    expect(attackTargets(LORGAN)).toEqual([LORGAN]);
    expect(attackTargets(ULWARTH)).toEqual([]);
    const defenders = (enemy: string): string[] => {
      const { made, run } = atDefense(effects, enemy, { play: ["ally"] });
      return legalTargets(run.state, { type: "DeclareDefender" }, made.ctx).map((id) => run.state.cards[id]?.code ?? "").sort();
    };
    expect(defenders(LORGAN)).toEqual(["ally", "dh1", "dh2"]);
    expect(defenders(ULWARTH)).toEqual(["dh1", "dh2"]);
  });
});


describe("22119:A:3 Lorgan raises threat after his attack", () => {
  const THREAT: Layout["threat"] = [20, 25];
  lineSpec("22119:A:3", "after Lorgan attacks, each player raises threat by 1 when the attack destroyed no character", (effects) => {
    for (const seats of [1, 2] as const) {
      // A defended attack the hero survives (5 Attack against 2 Defense: 3 damage on 6 hit points), and an undefended one the hero survives (5 damage).
      const defended = fought(effects, LORGAN, { seats, threat: THREAT });
      expect(defended.run.state.seats[0]?.threat).toBe(21);
      if (seats === 2) expect(defended.run.state.seats[1]?.threat).toBe(26);
      const undefended = fought(effects, LORGAN, { seats, threat: THREAT }, { undefended: true });
      expect(undefended.run.state.seats[0]?.threat).toBe(21);
      if (seats === 2) expect(undefended.run.state.seats[1]?.threat).toBe(26);
    }
  });
  lineSpec("22119:A:3", "after Lorgan attacks, each player raises threat by 2 instead when the attack destroyed a character, a defender or the hero an undefended attack landed on, and only once", (effects) => {
    for (const seats of [1, 2] as const) {
      const ally = fought(effects, LORGAN, { seats, threat: THREAT, play: ["ally"] }, { defender: (made) => idOf(made.state, "ally") });
      expect(ally.run.state.cards[idOf(ally.run.state, "ally")]?.zone).not.toBe("play");
      expect(ally.run.state.seats[0]?.threat).toBe(22);
      if (seats === 2) expect(ally.run.state.seats[1]?.threat).toBe(27);
      const hero = fought(effects, LORGAN, { seats, threat: THREAT }, { undefended: true, tweak: hurtHero(5) });
      expect(hero.run.state.cards[idOf(hero.run.state, "dh1")]?.zone).not.toBe("heroes");
      expect(hero.run.state.seats[0]?.threat).toBe(22);
      if (seats === 2) expect(hero.run.state.seats[1]?.threat).toBe(27);
    }
  });
});


describe("22120:A:3 Borlach excess damage", () => {
  const damageOnHeroes = (state: ScenarioState, ...codes: string[]): number => codes.reduce((sum, code) => sum + (state.cards[idOf(state, code)]?.damage ?? 0), 0);
  lineSpec("22120:A:3", "after Borlach's attack destroys a character the defending player assigns the excess damage among the characters he controls, one point at a time, the destroyed one excluded; the other player's characters take none", (effects) => {
    // The ally has 2 hit points and 1 Defense: Borlach's 6 Attack deals 5, so 3 is the excess. The first player is the other seat, and the choice would open on its hero if the card offered it.
    const toOther = (state: ScenarioState): string => {
      const options = state.window?.kind === "choose" ? state.window.options : [];
      return options.find((id) => state.cards[id]?.code === "dh3") ?? options[0] ?? "";
    };
    for (const seats of [1, 2] as const) {
      const done = fought(effects, BORLACH, { seats, firstPlayer: seats === 2 ? 1 : 0, play: ["ally"] }, { defender: (made) => idOf(made.state, "ally"), pick: toOther });
      expect(done.run.state.cards[idOf(done.run.state, "ally")]?.zone).not.toBe("play");
      expect(damageOnHeroes(done.run.state, "dh1", "dh2")).toBe(3);
      if (seats === 2) expect(damageOnHeroes(done.run.state, "dh3")).toBe(0);
    }
    // No excess: a defender that survives takes 4 (6 Attack against 2 Defense), and a hero with 4 hit points left dies of exactly 4; the other hero takes nothing in both.
    const survives = fought(effects, BORLACH, {});
    expect(damageOnHeroes(survives.run.state, "dh1")).toBe(4);
    expect(damageOnHeroes(survives.run.state, "dh2")).toBe(0);
    const exact = fought(effects, BORLACH, {}, { tweak: hurtHero(2) });
    expect(exact.run.state.cards[idOf(exact.run.state, "dh1")]?.zone).not.toBe("heroes");
    expect(damageOnHeroes(exact.run.state, "dh2")).toBe(0);
  });
});


describe("22124:A:2 Edrahil", () => {
  lineSpec("22124:A:2", "after the players quest successfully with Edrahil committed, his controller (the first player) chooses a player, himself included, who draws 1 card", (effects) => {
    for (const first of [0, 1] as const) {
      const layout: Layout = { seats: 2, firstPlayer: first, stage: STAGE1, deckOf: DECKS, play: [{ code: EDRAHIL, seat: first }] };
      const made = tableOf(effects)(layout);
      const offered = questPhase(made.ctx, made.state, { also: [EDRAHIL], trigger: EDRAHIL });
      // Edrahil quested: he is exhausted by the commitment, and the quest placed progress.
      expect(offered.state.cards[idOf(offered.state, EDRAHIL)]?.exhausted).toBe(true);
      // The first player is asked, and draws nothing until he answers.
      expect(inHand(offered.state, 0) + inHand(offered.state, 1)).toBe(0);
      const options = offered.state.window?.kind === "choose" ? offered.state.window.options : [];
      expect(options).toHaveLength(2);
      expect(offered.state.window?.kind === "choose" ? offered.state.window.seat : -1).toBe(first);
      for (const seat of [0, 1]) {
        const answered = finish(offered, made.ctx, pick(`seat:${seat}`));
        expect(inHand(answered.state, seat)).toBe(1);
        expect(inHand(answered.state, 1 - seat)).toBe(0);
      }
    }
  });
  lineSpec("22124:A:2", "no Response is offered when Edrahil did not commit, or the quest was not successful", (effects) => {
    const base: Layout = { seats: 2, stage: STAGE1, deckOf: DECKS, play: [{ code: EDRAHIL, seat: 0 }] };
    const made = tableOf(effects)(base);
    const idle = questPhase(made.ctx, made.state, { trigger: EDRAHIL });
    expect(inHand(idle.state, 0) + inHand(idle.state, 1)).toBe(0);
    expect(idle.state.window?.kind).not.toBe("choose");
    // Edrahil commits, but the staging area's threat beats the Willpower: no progress, no Response.
    const failing = tableOf(effects)({ ...base, staging: Array.from({ length: 11 }, () => "f3") });
    const lost = questPhase(failing.ctx, failing.state, { also: [EDRAHIL], trigger: EDRAHIL });
    expect(lost.state.window?.kind).not.toBe("choose");
    // The same table with Edrahil committed on a successful quest does open the choice.
    const ok = questPhase(made.ctx, made.state, { also: [EDRAHIL], trigger: EDRAHIL });
    expect(ok.state.window?.kind).toBe("choose");
  });
});


describe("22125:A:2 Arador", () => {
  lineSpec("22125:A:2", "after Arador is declared as a defender he readies, once each round; no other defender gives the Response", (effects) => {
    const layout: Layout = { play: [ARADOR], engaged: [{ code: "f0", seat: 0 }, { code: "f0", seat: 0 }] };
    const first = atDefense(effects, "f0", layout);
    const { made } = first;
    // Another defender gives no Response.
    const other = send(first.run, { type: "DeclareDefender", defenderId: idOf(first.run.state, "dh1") }, made.ctx);
    expect(triggerFor(other.state, made.ctx, ARADOR)).toBeUndefined();
    // Arador defends: he is exhausted, then readies by the Response.
    const defended = send(first.run, { type: "DeclareDefender", defenderId: idOf(first.run.state, ARADOR) }, made.ctx);
    expect(cardOf(defended.state, ARADOR).exhausted).toBe(true);
    const response = triggerFor(defended.state, made.ctx, ARADOR);
    expect(response).toBeDefined();
    const readied = send(defended, response as PlayerIntent, made.ctx);
    expect(cardOf(readied.state, ARADOR).exhausted).toBe(false);
    // The second attack of the round: Arador defends again, but the limit is used, so he stays exhausted.
    const second = passAttack(readied, made.ctx);
    expect(second.state.window?.kind).toBe("defense");
    const again = send(second, { type: "DeclareDefender", defenderId: idOf(second.state, ARADOR) }, made.ctx);
    expect(cardOf(again.state, ARADOR).exhausted).toBe(true);
    expect(triggerFor(again.state, made.ctx, ARADOR)).toBeUndefined();
  });
});


describe("22126:A:2 Farin", () => {
  const damageOf = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.damage ?? 0;
  /** Farin is declared as the only attacker against f0 (engaged with the first seat) and gives his Response; the choice takes the enemy with the code. */
  function farinHits(effects: readonly Effect[], layout: Layout, target: string): ScenarioState {
    const made = tableOf(effects)({ phase: "PlayerAttacks", play: [FARIN], engaged: [{ code: "f0", seat: 0 }], ...layout });
    const declared = send(opened(made), { type: "DeclareAttackers", enemyId: idOf(made.state, "f0"), attackerIds: [idOf(made.state, FARIN)] }, made.ctx);
    const response = triggerFor(declared.state, made.ctx, FARIN);
    expect(response).toBeDefined();
    const sent = send(declared, response as PlayerIntent, made.ctx);
    const options = sent.state.window?.kind === "choose" ? sent.state.window.options : sent.state.window?.kind === "chooseEnemy" ? sent.state.window.options : [];
    expect(options.map((id) => made.state.cards[id]?.code ?? "")).toContain(target);
    const chosen = options.find((id) => made.state.cards[id]?.code === target) ?? "";
    const end = sent.state.window?.kind === "chooseEnemy" ? send(sent, { type: "ChooseEnemy", enemyId: chosen }, made.ctx) : send(sent, { type: "Choose", optionId: chosen }, made.ctx);
    return end.state;
  }
  lineSpec("22126:A:2", "after Farin is declared as an attacker, 1 damage is dealt to an enemy engaged with any player, one engaged with another player included", (effects) => {
    const layout: Layout = { seats: 2, engaged: [{ code: "f0", seat: 0 }, { code: "f3", seat: 1 }, { code: LORGAN, seat: 1 }] };
    const other = farinHits(effects, layout, "f3");
    expect(damageOf(other, "f3")).toBe(1);
    expect(damageOf(other, LORGAN)).toBe(0);
  });
  // FAULT: Farin is an encounter card, so his Response is no player card effect and deals 1 damage to a Warden (which is immune only to player card effects); the engine offers the Warden as a choice and then deals no damage.
  it.fails("22126:A:2 the 1 damage can be dealt to a Warden engaged with a player", () => {
    const layout: Layout = { seats: 2, engaged: [{ code: "f0", seat: 0 }, { code: "f3", seat: 1 }, { code: LORGAN, seat: 1 }] };
    const warden = farinHits(EFFECTS, layout, LORGAN);
    expect(damageOf(warden, LORGAN)).toBe(1);
    expect(damageOf(warden, "f3")).toBe(0);
  });
  lineSpec("22126:A:2", "an enemy in the staging area is no target", (effects) => {
    const made = tableOf(effects)({ phase: "PlayerAttacks", play: [FARIN], engaged: [{ code: "f0", seat: 0 }], staging: ["f3"] });
    const declared = send(opened(made), { type: "DeclareAttackers", enemyId: idOf(made.state, "f0"), attackerIds: [idOf(made.state, FARIN)] }, made.ctx);
    const response = triggerFor(declared.state, made.ctx, FARIN);
    expect(response).toBeDefined();
    const sent = send(declared, response as PlayerIntent, made.ctx);
    const options = sent.state.window?.kind === "chooseEnemy" || sent.state.window?.kind === "choose" ? sent.state.window.options : [];
    expect(options.map((id) => made.state.cards[id]?.code ?? "")).not.toContain("f3");
  });
});

