// Rules: rr.guarded, rr.objective-cards, rr.quest-advancement, rr.travel, rr.staging, rr.forced, rr.response, rr.immune, rr.in-play-and-out-of-play, rr.engaged, rr.defending-player (data/rules/entries.json); ledger lines of data/printed/vengeance-of-mordor.json
// 22118:A:2 22118:A:3 22119:A:2 22119:A:3 22120:A:2 22120:A:3 22121:A:1 22121:A:2 22122:A:1 22122:A:2 22123:A:1 22123:A:2 22124:A:2 22125:A:2 22126:A:2 22127:A:2 22127:A:3 22128:A:1 22128:A:2 22129:A:1 22129:A:2
// 22130:A:1 22130:A:2 22130:A:3 22131:A:2 22131:A:3 22132:A:1 22132:A:2 22133:A:1 22133:A:2 22135:A:1 22135:B:1 22135:B:2 22135:B:3 22136:A:1 22136:B:1 22136:B:2 22136:B:3.
// An audit of The Land of Sorrow (card-audit): each test is built from the printed words, the rule spans and the rulings of docs/scenarios/vengeance-of-mordor/the-land-of-sorrow.md. A line's test runs again without the line's records and must fail there (`lineSpec`).
// The Setup and the Camp moments run on the real deal (`buildStart`), a combat line through a real attack (`fightEnemy`).
import { describe, expect } from "vitest";
import { updateCard, type ScenarioState } from "../../../rules/core/state.ts";
import { settle } from "../../../rules/engine/machine.ts";
import type { ReduceContext } from "../../../rules/engine/reduce.ts";
import { codesIn, fight, finish, idOf, legalTargets, opening, opened, send, statOf, type Layout } from "../../../../test/harness/scene-kit.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { ULWARTH, LORGAN, BORLACH, BARRACKS, QUARTERS, STOREHOUSE, STAGE1, STAGE2, PLAINS, WARDENS, CAMPS, CAPTIVES, tableOf, dealt, idsIn, hostCode, wardenUnder, zoneOfId, travelledToCamp, codeOf, questPhase, cardOf, exploredCamp, stageCode, twoCaptivesFreed } from "../../../../test/scenarios/the-land-of-sorrow/audit-kit.ts";

describe("22135:A:1 Setup of Captives, Wardens and Camps", () => {
  lineSpec("22135:A:1", "each Camp is in the staging area with one Captive it guards and one Warden faceup under it; every Captive and every Warden is used once", (effects) => {
    for (const seed of [1, 2, 3, 4]) {
      const { state } = dealt(effects, 1, seed);
      expect(codesIn(state, "staging").filter((code) => CAMPS.includes(code)).sort()).toEqual(CAMPS);
      // The Captives are in the staging area, controlled by no player.
      const captives = idsIn(state, "staging", CAPTIVES);
      expect(captives.map((id) => state.cards[id]?.code).sort()).toEqual(CAPTIVES);
      for (const id of captives) expect(state.cards[id]?.controller ?? null).toBeNull();
      // Each Camp guards one Captive: the Camp is attached to it as its guard, and no Captive is guarded twice.
      expect(CAMPS.map((camp) => hostCode(state, idOf(state, camp))).sort()).toEqual(CAPTIVES);
      // Each Warden lies faceup under its own Camp, out of play; no Warden is in play.
      const under = idsIn(state, "under", WARDENS);
      expect(under.map((id) => state.cards[id]?.code).sort()).toEqual(WARDENS);
      expect(under.map((id) => hostCode(state, id)).sort()).toEqual(CAMPS);
      for (const id of under) expect(state.cards[id]?.face).toBe("up");
      expect(codesIn(state, "staging").filter((code) => WARDENS.includes(code))).toEqual([]);
    }
  });
  lineSpec("22135:A:1", "X is 1 less than the players: one player discards no location, two players add one discarded location to the staging area unrevealed", (effects) => {
    for (const seed of [1, 2, 3]) {
      const one = dealt(effects, 1, seed);
      const two = dealt(effects, 2, seed);
      const places = (state: ScenarioState, cards: ReduceContext["cards"]): string[] => codesIn(state, "staging").filter((code) => cards.get(code)?.type === "location" && !CAMPS.includes(code));
      expect(places(one.state, one.ctx.cards)).toEqual([]);
      expect(places(two.state, two.ctx.cards)).toHaveLength(1);
      // The discarded non-locations lie in the encounter discard pile; nothing was revealed (no threat raised by a When Revealed, no card beyond the discards).
      expect(one.state.encounterDiscard).toHaveLength(0);
      expect(two.state.encounterDiscard.every((id) => two.ctx.cards.get(two.state.cards[id]?.code ?? "")?.type !== "location")).toBe(true);
    }
  });
});


describe("22121:A:1 22123:A:1 the Wardens enter play when their Camp becomes active", () => {
  lineSpec("22121:A:1", "when The Barracks becomes the active location its Warden is added to the staging area and cannot take damage this round; the Wardens under the other Camps stay under them", (effects) => {
    for (const seatCount of [1, 2] as const) {
      const { run, ctx, warden } = travelledToCamp(effects, seatCount, 1, BARRACKS);
      const state = run.state;
      expect(state.activeLocation).toBe(idOf(state, BARRACKS));
      expect(zoneOfId(state, warden)).toBe("staging");
      expect(statOf(state, ctx.cards, codeOf(state, warden), "cannotTakeDamage")).toBeGreaterThan(0);
      for (const other of [QUARTERS, STOREHOUSE]) {
        const lying = wardenUnder(state, other);
        expect(zoneOfId(state, lying)).toBe("under");
        expect(statOf(state, ctx.cards, codeOf(state, lying), "cannotTakeDamage")).toBe(0);
      }
    }
  });
  lineSpec("22121:A:1", "the Warden takes damage again from the next round on (until the end of the round)", (effects) => {
    const { run, ctx, warden } = travelledToCamp(effects, 1, 1, BARRACKS);
    expect(statOf(run.state, ctx.cards, codeOf(run.state, warden), "cannotTakeDamage")).toBeGreaterThan(0);
    const next = fight({ ctx }, run, (state) => state.round >= 2);
    expect(next.state.round).toBeGreaterThanOrEqual(2);
    expect(statOf(next.state, ctx.cards, codeOf(next.state, warden), "cannotTakeDamage")).toBe(0);
  });
  lineSpec("22123:A:1", "when The Storehouse becomes the active location its Warden is added to the staging area with +3 Attack and -30 engagement cost this round; the other Wardens stay under their Camps", (effects) => {
    for (const seatCount of [1, 2] as const) {
      const { before, run, ctx, warden } = travelledToCamp(effects, seatCount, 2, STOREHOUSE);
      const state = run.state;
      expect(state.activeLocation).toBe(idOf(state, STOREHOUSE));
      expect(zoneOfId(state, warden)).toBe("staging");
      const code = codeOf(state, warden);
      expect(statOf(state, ctx.cards, code, "attack")).toBe(statOf(before, ctx.cards, code, "attack") + 3);
      expect(statOf(state, ctx.cards, code, "engagementCost")).toBe(statOf(before, ctx.cards, code, "engagementCost") - 30);
      for (const other of [BARRACKS, QUARTERS]) expect(zoneOfId(state, wardenUnder(state, other))).toBe("under");
    }
  });
  lineSpec("22123:A:1", "the Warden has its printed Attack and engagement cost again from the next round on", (effects) => {
    const { before, run, ctx, warden } = travelledToCamp(effects, 1, 2, STOREHOUSE);
    const code = codeOf(run.state, warden);
    expect(statOf(run.state, ctx.cards, code, "attack")).toBe(statOf(before, ctx.cards, code, "attack") + 3);
    const next = fight({ ctx }, run, (state) => state.round >= 2);
    expect(next.state.round).toBeGreaterThanOrEqual(2);
    expect(statOf(next.state, ctx.cards, code, "attack")).toBe(statOf(before, ctx.cards, code, "attack"));
    expect(statOf(next.state, ctx.cards, code, "engagementCost")).toBe(statOf(before, ctx.cards, code, "engagementCost"));
  });
});


describe("22122:A:1 Slave Quarters", () => {
  lineSpec("22122:A:1", "after Slave Quarters becomes the active location its Warden engages the first player and makes an immediate attack on them, and stays engaged", (effects) => {
    for (const [seatCount, first] of [[1, 0], [2, 0], [2, 1]] as const) {
      const { run, warden } = travelledToCamp(effects, seatCount, 3, QUARTERS, first);
      const state = run.state;
      expect(state.activeLocation).toBe(idOf(state, QUARTERS));
      expect(zoneOfId(state, warden)).toBe("engaged");
      expect(state.seats[first]?.engaged).toContain(warden);
      // The attack is on the first player, and it is not a staging Warden: the engaged Warden attacks at once, in the travel phase.
      expect(state.pendingAttack?.enemyId).toBe(warden);
      expect(state.pendingAttack?.seat).toBe(first);
      // Another Camp becoming active makes no such attack: its Warden only joins the staging area.
      const other = travelledToCamp(effects, seatCount, 3, STOREHOUSE, first);
      expect(other.run.state.pendingAttack).toBeFalsy();
      expect(zoneOfId(other.run.state, other.warden)).toBe("staging");
    }
  });
});


describe("22121:A:2 22122:A:2 22123:A:2 a Camp explored gives its Captive to the first player", () => {
  const ROWS: [string, string, number][] = [
    ["22121:A:2", BARRACKS, 1],
    ["22122:A:2", QUARTERS, 2],
    ["22123:A:2", STOREHOUSE, 3],
  ];
  for (const [line, camp, seed] of ROWS) {
    lineSpec(line, "when the Camp is explored the first player gains control of the Captive it guarded, faceup and ready in his play area; the other Captives stay guarded", (effects) => {
      for (const [seatCount, first] of [[1, 0], [2, 0], [2, 1]] as const) {
        const { state, captive, before } = exploredCamp(effects, seatCount, seed, camp, first);
        expect(zoneOfId(before, idOf(before, captive))).toBe("staging");
        expect(state.cards[idOf(state, camp)]?.zone).toBe("victory");
        const card = cardOf(state, captive);
        expect(card.zone).toBe("play");
        expect(card.controller).toBe(first);
        expect(card.exhausted).not.toBe(true);
        for (const other of CAPTIVES.filter((code) => code !== captive)) expect(cardOf(state, other).zone).toBe("staging");
        expect(state.lost).toBeFalsy();
      }
    });
  }
  lineSpec("22121:A:2", "a Camp that is not explored gives no Captive: one progress short of explored, the Captive stays guarded", (effects) => {
    const travelled = travelledToCamp(effects, 1, 1, BARRACKS);
    const active = travelled.run.state.activeLocation ?? "";
    const captive = hostCode(travelled.run.state, active) ?? "";
    const points = travelled.ctx.cards.get(BARRACKS)?.questPoints ?? 1;
    // The quest places 4 progress minus the staging threat; the Camp holds so few points left that it is explored by this quest, so the one short case is a quest with no commitment.
    const ready = { ...updateCard(travelled.run.state, active, { progress: points - 1 }), encounterDeck: [], encounterDiscard: [] };
    const idle = questPhase(travelled.ctx, ready, { commit: false });
    expect(cardOf(idle.state, captive).zone).toBe("staging");
    expect(idle.state.cards[active]?.zone).toBe("activeLocation");
    const done = questPhase(travelled.ctx, ready);
    expect(cardOf(done.state, captive).zone).toBe("play");
  });
});


describe("22136 Lead the Revolt stage 2B", () => {
  lineSpec("22136:B:1", "the stage has its printed 10 quest points and 10 more for each player", (effects) => {
    for (const seats of [1, 2] as const) {
      const made = tableOf(effects)({ seats, stage: STAGE2 });
      expect(statOf(made.state, made.ctx.cards, STAGE2, "questPoints")).toBe(10 + 10 * seats);
    }
  });
  lineSpec("22136:B:3", "the stage cannot be defeated while a Warden enemy is in play (engaged or in the staging area); with none in play it is defeated and the players win", (effects) => {
    for (const [seats, where] of [[1, "engaged"], [2, "staging"]] as const) {
      const points = 10 + 10 * seats;
      const layout = (warden: Layout): Layout => ({ seats, stage: STAGE2, progress: points - 1, ...warden });
      // A Warden in the victory display or set aside is not in play: the stage is defeated.
      const free = tableOf(effects)(layout({ victory: [ULWARTH], setAside: [LORGAN] }));
      const won = questPhase(free.ctx, free.state);
      expect(won.state.stageCleared).toBe(true);
      expect(won.state.lost).toBeFalsy();
      const held = tableOf(effects)(layout(where === "engaged" ? { engaged: [{ code: LORGAN, seat: 0 }] } : { staging: [BORLACH] }));
      const kept = questPhase(held.ctx, held.state);
      expect(kept.state.stageCleared).toBe(false);
      expect(stageCode(kept.state)).toBe(STAGE2);
      expect(kept.state.cards[idOf(kept.state, STAGE2)]?.progress).toBeGreaterThanOrEqual(points);
    }
  });
});


describe("22135:B:3 stage 1B cannot be defeated unless the players control all 3 Captives", () => {
  lineSpec("22135:B:3", "with full progress and only two Captives controlled the stage is not defeated; it is defeated at once when the third Captive is gained from its explored Camp", (effects) => {
    for (const seatCount of [1, 2] as const) {
      const { state, ctx } = twoCaptivesFreed(effects, seatCount, 1, STOREHOUSE);
      expect(CAPTIVES.filter((code) => state.cards[idOf(state, code)]?.zone === "play")).toHaveLength(2);
      // The quest phase with the Captives' count at 2: the progress is full, the stage stays.
      const stays = questPhase(ctx, { ...state, encounterDeck: [], encounterDiscard: [] });
      expect(stays.state.stageCleared).toBe(false);
      expect(stageCode(stays.state)).toBe(STAGE1);
      // The third Camp is explored: the Captive it guarded is gained and the stage goes on at once.
      const travelled = send(opened({ state: { ...state, ...opening("Travel") }, ctx }), { type: "Travel", locationId: idOf(state, STOREHOUSE) }, ctx);
      const active = travelled.state.activeLocation ?? "";
      const ready = { ...updateCard(finish(travelled, ctx).state, active, { progress: 3 }), encounterDeck: [], encounterDiscard: [] };
      const done = questPhase(ctx, ready);
      expect(CAPTIVES.filter((code) => done.state.cards[idOf(done.state, code)]?.controller === 0)).toHaveLength(3);
      expect(stageCode(done.state)).toBe(STAGE2);
    }
  });
});


describe("22135:B:1 22135:B:2 stage 1B", () => {
  lineSpec("22135:B:2", "at the end of the round each player raises threat by 1 for each Camp in the staging area; a Camp that is active or in the victory display adds nothing", (effects) => {
    for (const seats of [1, 2] as const) {
      const made = tableOf(effects)({ seats, stage: STAGE1, phase: "Refresh", threat: [20, 25], staging: [BARRACKS, QUARTERS], active: STOREHOUSE });
      // The refresh phase itself raises each player's threat by 1; the Forced effect adds 1 for each of the 2 Camps in the staging area.
      const end = settle(made.state, made.ctx, []);
      expect(end.seats[0]?.threat).toBe(20 + 1 + 2);
      if (seats === 2) expect(end.seats[1]?.threat).toBe(25 + 1 + 2);
      const none = tableOf(effects)({ seats, stage: STAGE1, phase: "Refresh", threat: [20, 25], staging: [PLAINS], victory: [BARRACKS], active: STOREHOUSE });
      const quiet = settle(none.state, none.ctx, []);
      expect(quiet.seats[0]?.threat).toBe(20 + 1);
      if (seats === 2) expect(quiet.seats[1]?.threat).toBe(25 + 1);
    }
  });
  lineSpec("22135:B:1", "players cannot travel to a Camp while a Warden enemy is in play, and can travel to a Camp when none is; another location is not held back", (effects) => {
    const travelTargets = (layout: Layout): string[] => {
      const made = tableOf(effects)({ stage: STAGE1, phase: "Travel", staging: [BARRACKS, PLAINS], ...layout });
      return legalTargets(made.state, { type: "Travel" }, made.ctx).map((id) => made.state.cards[id]?.code ?? "");
    };
    expect(travelTargets({}).sort()).toEqual([PLAINS, BARRACKS]);
    for (const warden of [{ staging: [BARRACKS, PLAINS, ULWARTH] }, { engaged: [{ code: LORGAN, seat: 0 }] }]) {
      expect(travelTargets(warden).sort()).toEqual([PLAINS]);
    }
    // A Warden in the victory display is out of play.
    expect(travelTargets({ victory: [BORLACH] }).sort()).toEqual([PLAINS, BARRACKS]);
  });
});

