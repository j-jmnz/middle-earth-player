import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../../effects/index.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { answering, finish, idOf, idsOf, legalTargets, opened, send, statOf, zoneOf } from "../../../../test/harness/scene-kit.ts";
import { ALLEY, attack, COLLECTOR, CROWD, crowdOf, GANDALF, GUARD, GUARDHOUSE, HARBINGER, make, MARKET, mine, PLAN, playing, PONY, revealed, RIOT, RUMORS, SQUARE, strike, TAVERN, threats, town, townOf, travel, VIGILANTE, WEB, wolves } from "./audit-kit.ts";

// Audit of the printed lines of the encounter cards 308024 to 308033, from data/printed/fell-summer.json and docs/scenarios/fell-summer/strange-news-in-bree.md.

const damage = (state: Parameters<typeof idOf>[0], code: string): number => state.cards[idOf(state, code)]!.damage;

describe("308024 Bree Vigilante", () => {
  const engage = (effects: Parameters<typeof make>[0], option: string, engaged: string[] = []) => {
    const made = make(effects, { phase: "Encounter", staging: [town(6), VIGILANTE], engaged, play: [mine(GANDALF)] });
    let run = send(opened(made), { type: "Engage", enemyId: idOf(made.state, VIGILANTE) }, made.ctx);
    run = finish(run, made.ctx, (state) => {
      const options = state.window?.kind === "choose" ? state.window.options : [];
      return options.includes(option) ? option : (options.find((one) => state.cards[one]?.code === (option === "enemy" ? HARBINGER : GANDALF)) ?? options[0]!);
    });
    return run.state;
  };

  lineSpec("308024:A:2", "deals 2 damage to a Wolf-cult enemy engaged with you, or to a character you control", (effects) => {
    const hit = engage(effects, "enemy", [COLLECTOR]);
    expect(zoneOf(hit, COLLECTOR)).toBe("encounterDiscard");
    const own = engage(effects, "character");
    expect(damage(own, GANDALF)).toBe(2);
  });

  lineSpec("308024:A:3", "deals 1 damage to the attacker and 1 to the defender", (effects) => {
    const run = attack(effects, VIGILANTE, "f3", { staging: [town(6)], play: [mine(GANDALF)] }, { defender: (made) => idOf(made.state, GANDALF) });
    expect(damage(run.run.state, "f3")).toBe(1);
    expect(damage(run.run.state, GANDALF)).toBe(1);
  });

  lineSpec("308024:A:3", "an undefended attack has no defending character: the hero takes only the attack's damage", (effects) => {
    const run = attack(effects, VIGILANTE, "f3", { staging: [town(6)] }, { undefended: true });
    expect(damage(run.run.state, "f3")).toBe(1);
    expect(damage(run.run.state, "dh1")).toBe(1);
  });
});

describe("308025 Shady Collector", () => {
  lineSpec("308025:A:1", "the engaged player discards 1 resource of a hero and the Town loses 2", (effects) => {
    const made = make(effects, { seats: 2, phase: "PlayerAttacks", staging: [town(8)], engaged: [{ code: COLLECTOR, seat: 1, damage: 1 }], heroResources: 2 });
    const state = strike({ ...made, state: { ...made.state, activeSeat: 1 } }, COLLECTOR, ["dh3"]).state;
    expect(zoneOf(state, COLLECTOR)).toBe("encounterDiscard");
    expect(townOf(state).progress).toBe(6);
    expect([state.cards[idOf(state, "dh1")]!.resources, state.cards[idOf(state, "dh3")]!.resources]).toEqual([2, 1]);
  });

  lineSpec("308025:A:1", "removes the progress from the Town with no resource to discard", (effects) => {
    const made = make(effects, { phase: "PlayerAttacks", staging: [town(8)], engaged: [{ code: COLLECTOR, damage: 1 }] });
    expect(townOf(strike(made, COLLECTOR, ["dh1"]).state).progress).toBe(6);
  });
});

describe("308026 Dark Alleyway", () => {
  lineSpec("308026:A:1", "places 1 on the Town, past the active location, for a Wolf-cult enemy destroyed while it is active only", (effects) => {
    for (const [active, held] of [[ALLEY, 7], [undefined, 6]] as const) {
      const made = make(effects, { phase: "PlayerAttacks", staging: [town(6), ...(active ? [] : [ALLEY])], active, engaged: [{ code: COLLECTOR, damage: 1 }] });
      const state = strike(made, COLLECTOR, ["dh1"]).state;
      // The Collector's Last Gasp takes 2.
      expect(townOf(state).progress).toBe(held - 2);
      if (active) expect(state.cards[idOf(state, ALLEY)]!.progress).toBe(0);
    }
  });

  lineSpec("308026:A:2", "travelling discards a card for each player and stages the enemies among them", (effects) => {
    const made = make(effects, { seats: 2, phase: "Travel", staging: [town(6), ALLEY], deck: [COLLECTOR, "place", "f0"] });
    const state = travel(made, ALLEY).state;
    expect([zoneOf(state, COLLECTOR), zoneOf(state, "place"), zoneOf(state, "f0")]).toEqual(["staging", "encounterDiscard", "encounterDeck"]);
  });

  lineSpec("308026:A:3", "either raises threat by 3 or removes 1 from the Town", (effects) => {
    for (const [option, threat, held] of [["threat", 31, 6], ["town", 28, 5]] as const) {
      const run = attack(effects, ALLEY, "f3", { staging: [town(6)] }, { pick: () => option });
      expect([threats(run.run.state)[0], townOf(run.run.state).progress]).toEqual([threat, held]);
    }
  });
});

describe("308027 Bree Market", () => {
  lineSpec("308027:A:1", "places 1 per player on the Town after travel", (effects) => {
    for (const seats of [1, 2] as const) {
      const made = make(effects, { seats, phase: "Travel", staging: [town(3), MARKET], heroResources: 1 });
      const run = travel(made, MARKET, ["308027:response:1"]);
      expect(townOf(run.state).progress).toBe(3 + seats);
      expect(run.state.cards[idOf(run.state, MARKET)]!.progress).toBe(0);
    }
  });

  lineSpec("308027:A:2", "each player pays 1, and nobody travels when one cannot", (effects) => {
    const made = make(effects, { seats: 2, phase: "Travel", staging: [town(3), MARKET], heroResources: 1 });
    const run = travel(made, MARKET);
    expect(run.state.activeLocation).toBe(idOf(run.state, MARKET));
    const paid = ["dh1", "dh2", "dh3"].map((code) => run.state.cards[idOf(run.state, code)]!.resources);
    // Each hero started with 1 and the next resource phase adds 1: the first player paid 1 of his 4, the second 1 of his 2.
    expect([paid[0]! + paid[1]!, paid[2]]).toEqual([3, 1]);
    const poor = make(effects, { seats: 2, phase: "Travel", staging: [town(3), MARKET] });
    const rich = { ...poor.state, cards: { ...poor.state.cards, [idOf(poor.state, "dh1")]: { ...poor.state.cards[idOf(poor.state, "dh1")]!, resources: 3 } } };
    expect(legalTargets(opened(poor, rich).state, { type: "Travel" }, poor.ctx)).not.toContain(idOf(poor.state, MARKET));
  });
});

describe("308028 Bree Guardhouse", () => {
  lineSpec("308028:A:1", "explored by the quest, places 2 on the Town", (effects) => {
    const made = make(effects, { staging: [town(3)], active: { code: GUARDHOUSE, progress: 3 }, deck: ["place"] });
    const start = opened(made);
    const sent = send(start, { type: "Commit", cardIds: [idOf(start.state, "dh1"), idOf(start.state, "dh2")] }, made.ctx);
    const run = playing(made, sent, (state) => state.phase !== "Quest" && state.window?.kind !== "choose", ["308028:response:1"]);
    expect(zoneOf(run.state, GUARDHOUSE)).toBe("encounterDiscard");
    // Willpower 4 against Threat 2 (the place): 1 explores the Guardhouse and 1 goes on the quest card.
    expect(townOf(run.state).progress).toBe(5);
  });

  lineSpec("308028:A:2", "the defender gets +1 Defense", (effects) => {
    const run = attack(effects, GUARDHOUSE, "f3", { staging: [town(6)] });
    expect(damage(run.run.state, "dh1")).toBe(0);
    expect(statOf(run.during, run.ctx.cards, "dh1", "defense")).toBe(3);
  });
});

describe("308029 Town Square", () => {
  lineSpec("308029:A:1", "in the staging area gives Wolf-cult enemies +1 Threat and +1 Attack, once with two copies, none while active", (effects) => {
    const made = make(effects, { staging: [town(6), COLLECTOR, SQUARE, SQUARE, "f3"] });
    expect([statOf(made.state, made.ctx.cards, COLLECTOR, "threat"), statOf(made.state, made.ctx.cards, COLLECTOR, "attack"), statOf(made.state, made.ctx.cards, "f3", "attack")]).toEqual([3, 4, 1]);
    const active = make(effects, { staging: [town(6), COLLECTOR], active: SQUARE });
    const resynced = opened(active).state;
    expect(statOf(resynced, active.ctx.cards, COLLECTOR, "attack")).toBe(3);
    const one = make(effects, { staging: [town(6), COLLECTOR, SQUARE] });
    expect(statOf(one.state, one.ctx.cards, COLLECTOR, "attack")).toBe(4);
  });

  lineSpec("308029:A:2", "travel removes 2 from a side quest, and is refused with none holding 2", (effects) => {
    const made = make(effects, { phase: "Travel", staging: [town(5), SQUARE] });
    const run = travel(made, SQUARE);
    expect(townOf(run.state).progress).toBe(3);
    expect(run.state.activeLocation).toBe(idOf(run.state, SQUARE));
    const poor = make(effects, { phase: "Travel", staging: [town(1), SQUARE] });
    expect(legalTargets(opened(poor).state, { type: "Travel" }, poor.ctx)).not.toContain(idOf(poor.state, SQUARE));
  });

  lineSpec("308029:A:3", "either removes 2 from the Town or gives the attacker +2 Attack", (effects) => {
    for (const [option, hurt, held] of [["town", 0, 4], ["attack", 1, 6]] as const) {
      const run = attack(effects, SQUARE, "f3", { staging: [town(6)] }, { pick: () => option });
      expect([damage(run.run.state, "dh1"), townOf(run.run.state).progress]).toEqual([hurt, held]);
    }
  });
});

describe("308030 Tavern", () => {
  lineSpec("308030:A:1", "its threat is the number of heroes committed to the quest", (effects) => {
    const made = make(effects, { seats: 2, staging: [town(6), TAVERN], play: [mine(GUARD)], committed: ["dh1", "dh3", GUARD] });
    expect(statOf(opened(made).state, made.ctx.cards, TAVERN, "threat")).toBe(2);
    const none = make(effects, { staging: [town(6), TAVERN] });
    expect(statOf(opened(none).state, none.ctx.cards, TAVERN, "threat")).toBe(0);
  });

  lineSpec("308030:A:2", "travel makes Bree Crowd attack the first player", (effects) => {
    const made = make(effects, { seats: 2, firstPlayer: 1, phase: "Travel", staging: [town(6), CROWD, TAVERN], deck: ["f0", "f0"] });
    const run = travel(made, TAVERN);
    expect(run.state.activeLocation).toBe(idOf(run.state, TAVERN));
    // The Crowd (2 Attack) is left undefended: its damage is on the first player's hero.
    expect([damage(run.state, "dh1"), damage(run.state, "dh3")]).toEqual([0, 2]);
    expect(zoneOf(run.state, "f0")).toBe("encounterDiscard");
  });

  lineSpec("308030:A:3", "the shadow moves Tavern to the staging area and places 2 progress on the Town", (effects) => {
    const run = attack(effects, TAVERN, "f3", { staging: [town(6)] });
    expect(zoneOf(run.run.state, TAVERN)).toBe("staging");
    expect(townOf(run.run.state).progress).toBe(8);
  });

  lineSpec("308030:A:3", "the 2 progress explores The Prancing Pony in the attack, and its Forced effect resolves", (effects) => {
    const run = attack(effects, TAVERN, "f3", { seats: 2, staging: [town(6)], active: { code: PONY, progress: 1 }, piles: { sideQuestDeck: [WEB] }, deck: [TAVERN, COLLECTOR, HARBINGER, "f0"] });
    const state = run.run.state;
    expect(zoneOf(state, PONY)).toBe("victory");
    expect(townOf(state).progress).toBe(6);
    expect(zoneOf(state, WEB)).toBe("staging");
    expect([zoneOf(state, COLLECTOR), zoneOf(state, HARBINGER)]).toEqual(["staging", "staging"]);
  });
});

describe("308031 Riot!", () => {
  lineSpec("308031:A:1", "Bree Crowd attacks each player, the first player first", (effects) => {
    const made = make(effects, { seats: 2, firstPlayer: 1, staging: [town(6), CROWD], deck: ["f0", "f0", "f0"] });
    const state = revealed(made, RIOT);
    expect([damage(state, "dh1"), damage(state, "dh3")]).toEqual([2, 2]);
    expect(idsOf(state, "f0").filter((id) => state.cards[id]!.zone === "encounterDiscard")).toHaveLength(2);
  });

  lineSpec("308031:A:1", "a shadow that takes the Town's last progress in the first attack flips Bree Crowd and the second attack still comes", (effects) => {
    const made = make(effects, { seats: 2, staging: [town(2), CROWD], deck: [PLAN, RUMORS, "f0"] });
    const state = revealed(made, RIOT);
    expect(crowdOf(state).face).toBe("B");
    expect(townOf(state).progress).toBe(4);
    expect(zoneOf(state, RUMORS)).toBe("encounterDiscard");
  });

  lineSpec("308031:A:2", "triggers the Last Gasp of the attacking enemy, which stays in play", (effects) => {
    const run = attack(effects, RIOT, COLLECTOR, { staging: [town(6)], heroResources: 1 }, { undefended: true });
    expect(townOf(run.run.state).progress).toBe(4);
    expect(zoneOf(run.run.state, COLLECTOR)).toBe("engaged");
  });
});

describe("308032 Rumors of Gaur", () => {
  lineSpec("308032:A:1", "each player triggers the Last Gasps of their Wolf-cult enemies, with no surge", (effects) => {
    const made = make(effects, { seats: 2, staging: [town(9)], engaged: [{ code: COLLECTOR, seat: 0 }, { code: COLLECTOR, seat: 1 }], heroResources: 2, deck: ["f0"] });
    const state = revealed(made, RUMORS);
    expect(townOf(state).progress).toBe(5);
    expect(["dh1", "dh2", "dh3"].reduce((sum, code) => sum + state.cards[idOf(state, code)]!.resources, 0)).toBe(4);
    expect(zoneOf(state, "f0")).toBe("encounterDeck");
  });

  lineSpec("308032:A:1", "surges when no Last Gasp is triggered: a Wolf-cult enemy in the staging area is not engaged", (effects) => {
    const made = make(effects, { staging: [town(9), COLLECTOR], engaged: ["f3"], heroResources: 2, deck: ["f0"] });
    const state = revealed(made, RUMORS);
    expect(townOf(state).progress).toBe(9);
    expect(zoneOf(state, "f0")).toBe("staging");
  });

  lineSpec("308032:A:2", "+1 Attack with Bree in control, +3 with the Wolf-cult", (effects) => {
    for (const [control, hurt] of [[town(6), 0], [wolves(4), 2]] as const) {
      const run = attack(effects, RUMORS, "f3", { staging: [control] });
      expect(damage(run.run.state, "dh1")).toBe(hurt);
    }
  });
});

describe("308033 All According to Plan", () => {
  lineSpec("308033:A:1", "the first player removes all the Town's progress, or takes that much damage", (effects) => {
    const made = make(effects, { seats: 2, firstPlayer: 1, staging: [town(6), CROWD] });
    const gone = revealed(made, PLAN, answering("town").pick);
    expect(townOf(gone).face).toBe("B");
    const hurt = make(effects, { seats: 2, firstPlayer: 1, staging: [town(4), CROWD], play: [mine(GANDALF, 1)] });
    const state = revealed(hurt, PLAN, (now) => {
      const options = now.window?.kind === "choose" ? now.window.options : [];
      return options.includes("damage") ? "damage" : (options.find((one) => now.cards[one]?.code === GANDALF) ?? options[0]!);
    });
    expect(townOf(state).progress).toBe(4);
    expect(["dh1", "dh2"].map((code) => damage(state, code))).toEqual([0, 0]);
    expect(damage(state, "dh3") + damage(state, GANDALF)).toBe(4);
  });

  it("308033:A:1 does not offer the damage to characters who cannot take all of it", () => {
    const made = make(EFFECTS, { staging: [town(8), CROWD] });
    const low = { ...made.state, cards: { ...made.state.cards } };
    for (const code of ["dh1", "dh2"]) low.cards[idOf(low, code)] = { ...low.cards[idOf(low, code)]!, damage: 5 };
    const answers = answering("damage");
    const state = revealed(made, PLAN, answers.pick, low);
    expect(answers.asked[0] ?? []).not.toContain("damage");
    expect(state.lost).toBe(false);
    expect(townOf(state).face).toBe("B");
  });

  lineSpec("308033:A:2", "the shadow removes 2 from the Town", (effects) => {
    const run = attack(effects, PLAN, "f3", { staging: [town(6)] });
    expect(townOf(run.run.state).progress).toBe(4);
  });
});
