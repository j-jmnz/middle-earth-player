import { describe, expect } from "vitest";

import type { ScenarioState } from "../../../rules/core/state.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { answering, idOf, idsOf, opened, send, statOf, zoneOf } from "../../../../test/harness/scene-kit.ts";
import { ARNOR, attack, COLLECTOR, DRAWING, EAVES, endRound, FARAMIR, GANDALF, GUARD, HARBINGER, make, mine, playing, PRIESTESS, revealed, RETREAT, ROAD, STALKER, strike, THIEF, threats, town, townOf, type Made } from "./audit-kit.ts";

// Audit of the printed lines of the Drawing Attention (307024 to 307027) and Wolf-cult (307040 to 307043) sets this scenario deals, from data/printed/fell-summer.json and docs/scenarios/fell-summer.md.

const damage = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]!.damage;
const total = (state: ScenarioState, ...codes: string[]): number => codes.reduce((sum, code) => sum + damage(state, code), 0);
const held = (state: ScenarioState, seat: number): number => state.seats[seat]!.hand.length;

describe("307024 Drawing Attention", () => {
  lineSpec("307024:A:1", "each player raises threat by 6 minus the tens digit of their threat", (effects) => {
    const made = make(effects, { seats: 2, threat: [9, 41], staging: [town(6)] });
    expect(threats(revealed(made, DRAWING))).toEqual([15, 43]);
  });

  lineSpec("307024:A:2", "raises 1, then 1 more only under 40", (effects) => {
    for (const [from, to] of [[28, 30], [38, 40], [39, 40]] as const) {
      const run = attack(effects, DRAWING, "f3", { staging: [town(6)], threat: [from, 20] });
      expect(run.during.seats[0]!.threat).toBe(to);
    }
  });
});

describe("307025 Get Off the Road!", () => {
  lineSpec("307025:A:1", "each player deals the tens digit of their threat in damage among their own characters", (effects) => {
    const made = make(effects, { seats: 2, threat: [19, 31], staging: [town(6)], play: [mine(GANDALF, 1)] });
    const state = revealed(made, ROAD);
    expect(total(state, "dh1", "dh2")).toBe(1);
    expect(total(state, "dh3", GANDALF)).toBe(3);
  });

  lineSpec("307025:A:2", "deals damage equal to the enemies engaged with you", (effects) => {
    const made = make(effects, { seats: 2, phase: "Encounter", staging: [town(6)], engaged: [{ code: "f3", seat: 0 }, { code: "f0", seat: 0 }, { code: "f0", seat: 1 }], play: [mine(GANDALF)], deck: [ROAD, "f0", "f0", "f0"] });
    let run = send(opened(made), { type: "DeclineEngage" }, made.ctx);
    run = playing(made, run, (state) => state.window?.kind === "defense" || state.window?.kind === "chooseEnemy");
    if (run.state.window?.kind === "chooseEnemy") run = send(run, { type: "ChooseEnemy", enemyId: idOf(run.state, "f3") }, made.ctx);
    run = send(run, { type: "DeclareDefender", defenderId: idOf(run.state, GANDALF) }, made.ctx);
    run = playing(made, run, (state) => state.window?.kind === "defense" || state.window?.kind === "chooseEnemy");
    // Two enemies are engaged with the first player; Gandalf takes nothing from the attack itself.
    expect(total(run.state, "dh1", "dh2", GANDALF)).toBe(2);
    expect(damage(run.state, "dh3")).toBe(0);
  });
});

describe("307026 Hasty Retreat", () => {
  const retreat = (effects: Parameters<typeof make>[0], threat: number) => {
    const made = make(effects, { seats: 2, firstPlayer: 1, threat: [50 - 1, threat], staging: [town(6)], play: [mine(FARAMIR, 0), mine(GUARD, 1), mine(ARNOR, 1)] });
    return revealed(made, RETREAT);
  };
  const gone = (state: ScenarioState) => [FARAMIR, GUARD, ARNOR].filter((code) => zoneOf(state, code) === "discard");

  lineSpec("307026:A:1", "the first player discards cards of printed cost adding to his threat's tens digit, and no one else's", (effects) => {
    // X = 2: one card of cost 2 or 3 is enough.
    expect(gone(retreat(effects, 25))).toHaveLength(1);
    expect(gone(retreat(effects, 25))).not.toContain(FARAMIR);
    // X = 4: both are needed.
    expect(gone(retreat(effects, 45))).toEqual([GUARD, ARNOR]);
  });
});

describe("307027 Droppin' Eaves", () => {
  lineSpec("307027:A:2", "raises each threat by 1 and takes 1 progress at the end of the round", (effects) => {
    const made = make(effects, { seats: 2, phase: "Combat", threat: [20, 30], staging: [town(6), EAVES] });
    const state = endRound(made);
    expect(state.cards[idOf(state, EAVES)]!.progress).toBe(1);
    // +1 from the refresh phase too.
    expect(threats(state)).toEqual([22, 32]);
  });

  lineSpec("307027:A:2", "defeated this way raises 3 more and goes to the discard pile, not the victory display", (effects) => {
    const made = make(effects, { seats: 2, phase: "Combat", threat: [20, 30], staging: [town(6), { code: EAVES, progress: 2 }] });
    const state = endRound(made);
    expect(zoneOf(state, EAVES)).toBe("encounterDiscard");
    expect(threats(state)).toEqual([25, 35]);
    // Defeated by the players it is not defeated "this way": the victory display, and only the refresh phase's 1.
    const beaten = make(effects, { phase: "Planning", threat: [20, 20], staging: [town(6), { code: EAVES, progress: 2 }], deck: ["f0"] });
    const before = opened(beaten);
    const choosing = playing(beaten, before, (state) => state.mode === "questCommit" && state.window?.kind === "pass", [], (state) => (state.window?.kind === "choose" ? (state.window.options.find((option) => state.cards[option]?.code === EAVES) ?? state.window.options[0]!) : ""));
    const sent = send(choosing, { type: "Commit", cardIds: [idOf(choosing.state, "dh1"), idOf(choosing.state, "dh2")] }, beaten.ctx);
    const quested = playing(beaten, sent, (state) => state.round > 1 && state.window?.kind !== "choose");
    expect(zoneOf(quested.state, EAVES)).toBe("victory");
    // Only the refresh phase's 1.
    expect(quested.state.seats[0]!.threat).toBe(21);
  });
});

describe("307040 Twilight Harbinger", () => {
  const slay = (effects: Parameters<typeof make>[0], deck: string[], options: string[] = []) => {
    const made = make(effects, { phase: "PlayerAttacks", staging: [town(8)], engaged: [{ code: HARBINGER }], deck, heroResources: 1 });
    const answers = answering(...options);
    return { run: strike(made, HARBINGER, ["dh1", "dh2"], answers.pick), asked: answers.asked };
  };

  lineSpec("307040:A:1", "raises 1 threat, discards 3 and resolves one chosen Last Gasp among them", (effects) => {
    const { run, asked } = slay(effects, [STALKER, COLLECTOR, "f0", "f0"], [COLLECTOR]);
    expect(run.state.seats[0]!.threat).toBeGreaterThanOrEqual(29);
    expect(asked[0]).toHaveLength(2);
    expect(townOf(run.state).progress).toBe(6);
    expect(total(run.state, "dh1", "dh2")).toBe(0);
    expect([STALKER, COLLECTOR].map((code) => zoneOf(run.state, code))).toEqual(["encounterDiscard", "encounterDiscard"]);
  });

  lineSpec("307040:A:1", "with no Last Gasp among the 3 only the threat rises", (effects) => {
    const { run, asked } = slay(effects, ["f0", "f0", "f0", COLLECTOR]);
    expect(asked).toEqual([]);
    expect(townOf(run.state).progress).toBe(8);
    expect(zoneOf(run.state, COLLECTOR)).toBe("encounterDeck");
    expect(run.state.encounterDiscard.length).toBe(4);
  });

  lineSpec("307040:A:1", "a discarded Harbinger's Last Gasp discards 3 more", (effects) => {
    const made = make(effects, { phase: "PlayerAttacks", staging: [town(8)], engaged: [{ code: HARBINGER }], deck: [HARBINGER, "f0", "f0", COLLECTOR, "f0", "f0"], heroResources: 1 });
    const start = opened(made);
    const engaged = start.state.seats[0]!.engaged[0]!;
    const sent = send(start, { type: "DeclareAttackers", enemyId: engaged, attackerIds: [idOf(start.state, "dh1"), idOf(start.state, "dh2")] }, made.ctx);
    const state = playing(made, sent, (now) => now.window?.kind === "playerAttack" || now.phase !== "Combat").state;
    expect(townOf(state).progress).toBe(6);
  });
});

describe("307041 Shire Stalker", () => {
  const attacks = (effects: Parameters<typeof make>[0], how: "engage" | "check") => {
    const made = make(effects, { phase: "Encounter", staging: [town(6), STALKER], threat: [how === "engage" ? 20 : 30, 20], deck: ["f0", "f0", "f0"] });
    let run = send(opened(made), how === "engage" ? { type: "Engage", enemyId: idOf(made.state, STALKER) } : { type: "DeclineEngage" }, made.ctx);
    let defences = 0;
    run = playing(made, run, (state) => {
      if (state.window?.kind === "defense") defences += 1;
      return state.phase === "Refresh" || state.round > 1 || state.window?.kind === "playerAttack";
    });
    return { run, defences };
  };

  lineSpec("307041:A:1", "optionally engaged it attacks at once, and again in the combat phase; engaged by the check only once", (effects) => {
    expect(attacks(effects, "engage").defences).toBe(2);
    expect(attacks(effects, "check").defences).toBe(1);
  });

  lineSpec("307041:A:2", "destroyed, deals 2 damage to a hero of the engaged player", (effects) => {
    const made = make(effects, { seats: 2, phase: "PlayerAttacks", staging: [town(6)], engaged: [{ code: STALKER, seat: 1 }], play: [mine(GANDALF, 1)] });
    const state = strike({ ...made, state: { ...made.state, activeSeat: 1 } }, STALKER, [GANDALF]).state;
    expect(zoneOf(state, STALKER)).toBe("encounterDiscard");
    expect([total(state, "dh1", "dh2"), damage(state, "dh3")]).toEqual([0, 2]);
  });

  lineSpec("307041:A:3", "the attacking enemy attacks again at the end of the combat phase", (effects) => {
    const run = attack(effects, STALKER, "f3", { staging: [town(6)] }, { undefended: true });
    const after = playing({ state: run.run.state, ctx: run.ctx } as Made, run.run, (state) => state.round > 1);
    expect(damage(after.state, "dh1")).toBe(2);
    // The same shadow on an enemy destroyed before the end of the phase: no second attack.
    const slain = make(effects, { phase: "Encounter", staging: [town(6)], engaged: [{ code: "f3", damage: 2 }], deck: [STALKER, "f0"], play: [mine(GANDALF)] });
    let later = send(opened(slain), { type: "DeclineEngage" }, slain.ctx);
    later = playing(slain, later, (state) => state.window?.kind === "defense");
    later = send(later, { type: "Undefended", heroId: idOf(later.state, "dh1") }, slain.ctx);
    later = playing(slain, later, (state) => state.window?.kind === "playerAttack");
    later = send(later, { type: "DeclareAttackers", enemyId: idOf(later.state, "f3"), attackerIds: [idOf(later.state, GANDALF)] }, slain.ctx);
    later = playing(slain, later, (state) => state.round > 1);
    expect(zoneOf(later.state, "f3")).toBe("encounterDiscard");
    expect(damage(later.state, "dh1")).toBe(1);
  });
});

describe("307042 Barrow-thief", () => {
  const slay = (effects: Parameters<typeof make>[0], top: string) => {
    const made = make(effects, { phase: "PlayerAttacks", staging: [town(6)], engaged: [{ code: THIEF }], play: [mine(FARAMIR), mine(GUARD), mine(GANDALF)], deckOf: [top] });
    return strike(made, THIEF, [GANDALF]).state;
  };

  lineSpec("307042:A:1", "discards the top card of the deck and a card in play of the same printed cost", (effects) => {
    const state = slay(effects, FARAMIR);
    expect(zoneOf(state, THIEF)).toBe("encounterDiscard");
    expect([idsOf(state, FARAMIR).map((id) => state.cards[id]!.zone), zoneOf(state, GUARD), zoneOf(state, GANDALF)]).toEqual([["discard", "discard"], "play", "play"]);
    const none = slay(effects, ARNOR);
    expect([zoneOf(none, ARNOR), zoneOf(none, FARAMIR), zoneOf(none, GUARD)]).toEqual(["discard", "play", "play"]);
  });

  lineSpec("307042:A:2", "still in play at the end of the combat phase, takes a random card of the defending player's hand", (effects) => {
    const run = attack(effects, THIEF, "f3", { staging: [town(6)], hand: [GUARD, ARNOR] });
    const after = playing({ state: run.run.state, ctx: run.ctx } as Made, run.run, (state) => state.round > 1);
    expect(held(after.state, 0)).toBe(1);
    const made = make(effects, { phase: "Encounter", staging: [town(6)], engaged: [{ code: "f3", damage: 2 }], deck: [THIEF, "f0"], play: [mine(GANDALF)], hand: [GUARD, ARNOR] });
    let dead = send(opened(made), { type: "DeclineEngage" }, made.ctx);
    dead = playing(made, dead, (state) => state.window?.kind === "playerAttack");
    dead = send(dead, { type: "DeclareAttackers", enemyId: idOf(dead.state, "f3"), attackerIds: [idOf(dead.state, GANDALF)] }, made.ctx);
    dead = playing(made, dead, (state) => state.round > 1);
    expect(held(dead.state, 0)).toBe(2);
  });
});

describe("307043 Wolf Priestess", () => {
  lineSpec("307043:A:1", "+1 Attack for each other Wolf-cult enemy engaged with the defending player", (effects) => {
    const run = attack(effects, "f0", PRIESTESS, { seats: 2, staging: [town(6), COLLECTOR], engaged: [{ code: PRIESTESS, seat: 0 }, { code: STALKER, seat: 0 }, { code: "f3", seat: 0 }, { code: COLLECTOR, seat: 1 }] }, {
      pick: (state) => (state.window?.kind === "choose" ? state.window.options[0]! : ""),
      defender: (made) => made.hero,
    });
    expect(statOf(run.during, run.ctx.cards, PRIESTESS, "attack")).toBe(4);
  });

  lineSpec("307043:A:2", "destroyed, reveals an encounter card", (effects) => {
    const made = make(effects, { phase: "PlayerAttacks", staging: [town(6)], engaged: [{ code: PRIESTESS }], play: [mine(GANDALF)], deck: ["place"] });
    const state = strike(made, PRIESTESS, [GANDALF]).state;
    expect(zoneOf(state, PRIESTESS)).toBe("encounterDiscard");
    expect(zoneOf(state, "place")).toBe("staging");
  });

  lineSpec("307043:A:2", "destroyed with two players, one card is revealed", (effects) => {
    const made = make(effects, { seats: 2, phase: "PlayerAttacks", staging: [town(6)], engaged: [{ code: PRIESTESS }], play: [mine(GANDALF)], deck: ["place", "f0"] });
    const state = strike(made, PRIESTESS, [GANDALF]).state;
    expect([zoneOf(state, "place"), zoneOf(state, "f0")]).toEqual(["staging", "encounterDeck"]);
  });
});
