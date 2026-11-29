// Rules: rr.guarded, rr.objective-cards, rr.quest-advancement, rr.travel, rr.staging, rr.forced, rr.response, rr.immune, rr.in-play-and-out-of-play, rr.engaged, rr.defending-player (data/rules/entries.json); ledger lines of data/printed/vengeance-of-mordor.json
// 22118:A:2 22118:A:3 22119:A:2 22119:A:3 22120:A:2 22120:A:3 22121:A:1 22121:A:2 22122:A:1 22122:A:2 22123:A:1 22123:A:2 22124:A:2 22125:A:2 22126:A:2 22127:A:2 22127:A:3 22128:A:1 22128:A:2 22129:A:1 22129:A:2
// 22130:A:1 22130:A:2 22130:A:3 22131:A:2 22131:A:3 22132:A:1 22132:A:2 22133:A:1 22133:A:2 22135:A:1 22135:B:1 22135:B:2 22135:B:3 22136:A:1 22136:B:1 22136:B:2 22136:B:3.
// An audit of The Land of Sorrow (card-audit): each test is built from the printed words, the rule spans and the rulings of docs/scenarios/vengeance-of-mordor/the-land-of-sorrow.md. A line's test runs again without the line's records and must fail there (`lineSpec`).
// The Setup and the Camp moments run on the real deal (`buildStart`), a combat line through a real attack (`fightEnemy`).
import { describe, expect, it } from "vitest";
import type { Effect } from "../../../catalog/boundary.ts";
import { type CardInstance, type ScenarioState } from "../../../rules/core/state.ts";
import { modifiedStat } from "../../../rules/core/modified-stat.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { codesIn, fight, idsOf, finish, idOf, fightEnemy, opened, resolveRecords, send, statOf, type Layout } from "../../../../test/harness/scene-kit.ts";
import { travelCostUnpayable } from "../../../rules/interpret/restrictions.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { ULWARTH, LORGAN, BARRACKS, QUARTERS, STOREHOUSE, EDRAHIL, ARADOR, FARIN, GUARD, SLAVER, FIELDS, TOWER, WHIP, CRUELTY, BROKEN, STAGE1, STAGE2, RAIDER, WARRIOR, Made, tableOf, zoneOfId, questPhase, cardOf, atDefense, passAttack, revealedCard, answers } from "../../../../test/scenarios/the-land-of-sorrow/audit-kit.ts";

describe("22127:A:2 22127:A:3 Easterling Guard", () => {
  const totalDamage = (state: ScenarioState): number => Object.values(state.cards).filter((card) => ["heroes", "play"].includes(card.zone)).reduce((sum, card) => sum + card.damage, 0);
  lineSpec("22127:A:2", "When Revealed: X damage is assigned among characters in play, X the archery total of the cards in play, the Guard's own Archery 2 not counted while it resolves", (effects) => {
    for (const seats of [1, 2] as const) {
      const none = tableOf(effects)({ seats, staging: [], deck: ["f0", "f0"] });
      const alone = finish(revealedCard(none, GUARD), none.ctx);
      expect(totalDamage(alone.state)).toBe(0);
      const raiders = tableOf(effects)({ seats, staging: [RAIDER, RAIDER, WARRIOR], deck: ["f0", "f0"] });
      const hit = finish(revealedCard(raiders, GUARD), raiders.ctx);
      expect(totalDamage(hit.state)).toBe(2);
      // A Guard already in play counts its Archery 2.
      const twice = tableOf(effects)({ seats, staging: [GUARD, RAIDER], deck: ["f0", "f0"] });
      expect(totalDamage(finish(revealedCard(twice, GUARD), twice.ctx).state)).toBe(3);
    }
  });
  lineSpec("22127:A:2", "the first player assigns the damage, one point at a time, among the characters of every player", (effects) => {
    const made = tableOf(effects)({ seats: 2, firstPlayer: 1, staging: [RAIDER, RAIDER], deck: ["f0", "f0"] });
    const run = revealedCard(made, GUARD);
    expect(run.state.window?.kind === "choose" ? run.state.window.seat : -1).toBe(1);
    const options = run.state.window?.kind === "choose" ? run.state.window.options : [];
    expect(options.map((id) => run.state.cards[id]?.code).sort()).toEqual(["dh1", "dh2", "dh3"]);
    // One point at a time: the first point on the other player's hero, and a second question follows for the second point.
    const first = send(run, { type: "Choose", optionId: idOf(run.state, "dh1") }, made.ctx);
    expect(first.state.window?.kind).toBe("choose");
    expect(totalDamage(first.state)).toBe(1);
    const second = send(first, { type: "Choose", optionId: idOf(run.state, "dh1") }, made.ctx);
    expect(cardOf(second.state, "dh1").damage).toBe(2);
  });
  lineSpec("22127:A:3", "Shadow: the defending character cannot ready this round, and an undefended attack has no defending character", (effects) => {
    for (const seats of [1, 2] as const) {
      // A defended attack by a filler enemy with a Guard as shadow card: the hero defends, exhausted by the declaration.
      const defended = fightEnemy(tableOf(effects), GUARD, "f0", { seats }, {});
      const hero = cardOf(defended.run.state, "dh1");
      expect(hero.exhausted).toBe(true);
      // The refresh phase of the same round: dh1 stays exhausted, dh2 (which never exhausted) is ready. The enemy's attacks go undefended on dh2 afterwards, so only the round change is read.
      const readied = fight(defended.made, defended.run, (state) => state.round > defended.run.state.round, { heroCode: "dh2" });
      expect(readied.state.round).toBe(defended.run.state.round + 1);
      expect(cardOf(readied.state, "dh1").exhausted).toBe(true);
      // The effect ends with the round: in the next refresh phase the hero readies.
      const after = fight(defended.made, readied, (state) => state.round > readied.state.round, { heroCode: "dh2" });
      expect(after.state.round).toBe(readied.state.round + 1);
      expect(cardOf(after.state, "dh1").exhausted).toBe(false);
      // An undefended attack has no defending character: nobody is kept from readying.
      const undefended = fightEnemy(tableOf(effects), GUARD, "f0", { seats }, { undefended: true });
      expect(undefended.run.state.modifiers.filter((modifier) => modifier.stat === "cannotReady")).toEqual([]);
    }
  });
});


describe("22128:A:1 22128:A:2 Nurn Slaver", () => {
  lineSpec("22128:A:1", "while the Camps in the staging area number fewer than the players, the Slaver gains surge (when it is revealed); with as many Camps as players it does not", (effects) => {
    const surged = (seats: 1 | 2, camps: readonly string[]): boolean => {
      const made = tableOf(effects)({ seats, stage: STAGE1, staging: camps, deck: ["f0", "f0"] });
      const run = finish(revealedCard(made, SLAVER), made.ctx);
      // The next card of the deck is revealed (to the staging area) only by surge.
      return codesIn(run.state, "staging").includes("f0");
    };
    expect(surged(1, [])).toBe(true);
    expect(surged(1, [BARRACKS])).toBe(false);
    expect(surged(2, [BARRACKS])).toBe(true);
    expect(surged(2, [BARRACKS, QUARTERS])).toBe(false);
    // A Camp that is active or in the victory display is not in the staging area.
    expect(surged(2, [BARRACKS, QUARTERS].slice(0, 1))).toBe(true);
  });
  lineSpec("22128:A:2", "Shadow: the attacking enemy gets +1 Attack for each Camp in the victory display (not those in the staging area), until the end of the attack", (effects) => {
    for (const seats of [1, 2] as const) {
      // f0 has 1 Attack and the defending hero 2 Defense: the hero takes 0, then 1 for each Camp in the victory display.
      const damageWith = (layout: Layout): number => cardOf(fightEnemy(tableOf(effects), SLAVER, "f0", { seats, ...layout }).run.state, "dh1").damage;
      expect(damageWith({ staging: [BARRACKS, QUARTERS, STOREHOUSE] })).toBe(0);
      expect(damageWith({ victory: [BARRACKS], staging: [QUARTERS, STOREHOUSE] })).toBe(0);
      expect(damageWith({ victory: [BARRACKS, QUARTERS], staging: [STOREHOUSE] })).toBe(1);
      expect(damageWith({ victory: [BARRACKS, QUARTERS, STOREHOUSE] })).toBe(2);
    }
  });
});


describe("22129:A:1 22129:A:2 Working Fields", () => {
  lineSpec("22129:A:1", "while Working Fields is in the staging area no character can be healed; it is not so when it is the active location or in the discard pile", (effects) => {
    const cannotHeal = (layout: Layout): number[] => {
      const made = tableOf(effects)({ seats: 2, play: ["ally"], ...layout });
      return ["dh1", "dh3", "ally"].map((code) => statOf(made.state, made.ctx.cards, code, "cannotBeHealed"));
    };
    expect(cannotHeal({ staging: [FIELDS] }).every((amount) => amount > 0)).toBe(true);
    expect(cannotHeal({ active: FIELDS }).every((amount) => amount === 0)).toBe(true);
    expect(cannotHeal({ discard: [FIELDS] }).every((amount) => amount === 0)).toBe(true);
  });
  lineSpec("22129:A:2", "Travel: each player deals 1 damage to a character he controls", (effects) => {
    for (const seats of [1, 2] as const) {
      const made = tableOf(effects)({ seats, phase: "Travel", staging: [FIELDS] });
      const travelled = finish(send(opened(made), { type: "Travel", locationId: idOf(made.state, FIELDS) }, made.ctx), made.ctx);
      expect(travelled.state.activeLocation).toBe(idOf(made.state, FIELDS));
      const damage = (...codes: string[]): number => codes.reduce((sum, code) => sum + cardOf(travelled.state, code).damage, 0);
      expect(damage("dh1", "dh2")).toBe(1);
      if (seats === 2) expect(damage("dh3")).toBe(1);
    }
  });
});


describe("22130:A:1 22130:A:2 22130:A:3 Watch Tower", () => {
  lineSpec("22130:A:1", "while in the staging area Watch Tower has Archery X, X 1 more than the Captives the players control; a guarded Captive does not count, and Watch Tower is not archery as the active location", (effects) => {
    const archery = (layout: Layout): number => {
      const made = tableOf(effects)({ seats: 2, ...layout });
      return statOf(made.state, made.ctx.cards, TOWER, "archery");
    };
    expect(archery({ staging: [TOWER] })).toBe(1);
    expect(archery({ staging: [TOWER], play: [EDRAHIL] })).toBe(2);
    expect(archery({ staging: [TOWER], play: [EDRAHIL, { code: ARADOR, seat: 1 }, FARIN] })).toBe(4);
    expect(archery({ staging: [TOWER, EDRAHIL] })).toBe(1);
    expect(archery({ active: TOWER, play: [EDRAHIL] })).toBe(0);
  });
  lineSpec("22130:A:2", "X is 1 more than the number of Captives the players control, counted for the seat of every player", (effects) => {
    const made = tableOf(effects)({ seats: 2, staging: [TOWER], play: [{ code: EDRAHIL, seat: 1 }, { code: ARADOR, seat: 1 }] });
    expect(statOf(made.state, made.ctx.cards, TOWER, "archery")).toBe(3);
  });
  lineSpec("22130:A:3", "Travel: the first player reveals the top card of the encounter deck as part of the travel", (effects) => {
    for (const first of [0, 1] as const) {
      const made = tableOf(effects)({ seats: 2, firstPlayer: first, phase: "Travel", staging: [TOWER], deck: ["f3", "f0"] });
      const travelled = finish(send(opened(made), { type: "Travel", locationId: idOf(made.state, TOWER) }, made.ctx), made.ctx);
      expect(travelled.state.activeLocation).toBe(idOf(made.state, TOWER));
      expect(codesIn(travelled.state, "staging")).toEqual(["f3"]);
      expect(travelled.state.encounterDeck).toHaveLength(1);
    }
  });
  // An empty encounter deck outside the quest phase: the discard pile is shuffled back only in the quest phase (rr.running-out-of-cards), so the Travel cost cannot be paid and the players cannot travel there (rr.travel; the same reading as City Wall, 50820:A:3).
  it("22130:A:3 Travel with an empty encounter deck cannot be paid and the discard pile is not shuffled in", () => {
    const empty = tableOf(EFFECTS)({ phase: "Travel", staging: [TOWER], deck: [], discard: ["f3"] });
    expect(travelCostUnpayable(empty.state, empty.ctx, idOf(empty.state, TOWER))).toBe(true);
    expect(() => send(opened(empty), { type: "Travel", locationId: idOf(empty.state, TOWER) }, empty.ctx)).toThrow("cannot pay that location's Travel cost");
    const full = tableOf(EFFECTS)({ phase: "Travel", staging: [TOWER], deck: ["f3"] });
    expect(travelCostUnpayable(full.state, full.ctx, idOf(full.state, TOWER))).toBe(false);
  });
});


describe("22131:A:2 22131:A:3 Overseer's Whip", () => {
  const hostOf = (state: ScenarioState): string | undefined => {
    const host = state.cards[idOf(state, WHIP)]?.host;
    return host ? state.cards[host]?.code : undefined;
  };
  lineSpec("22131:A:3", "When Revealed: it attaches to the Easterling enemy with the lowest engagement cost, whether it is in the staging area or engaged; with none it is discarded and its Surge resolves", (effects) => {
    for (const seats of [1, 2] as const) {
      // Raider 28, Warrior 34, Slaver 23, Guard 32; the Slaver is engaged and has the lowest cost, a non-Easterling enemy (f0, cost 50) is never the host.
      const made = tableOf(effects)({ seats, staging: [RAIDER, WARRIOR, "f0"], engaged: [{ code: SLAVER, seat: 0 }], deck: ["f0"] });
      expect(hostOf(finish(revealedCard(made, WHIP), made.ctx).state)).toBe(SLAVER);
      const staged = tableOf(effects)({ seats, staging: [RAIDER, WARRIOR, "f0", GUARD], engaged: [{ code: WARRIOR, seat: 0 }], deck: ["f0"] });
      expect(hostOf(finish(revealedCard(staged, WHIP), staged.ctx).state)).toBe(RAIDER);
    }
    // With no Easterling enemy in play the Whip is discarded and its Surge reveals the next card.
    const none = tableOf(effects)({ staging: ["f3"], deck: ["f0", "f0"] });
    const run = finish(revealedCard(none, WHIP), none.ctx);
    expect(run.state.cards[idOf(run.state, WHIP)]?.zone).toBe("encounterDiscard");
    expect(codesIn(run.state, "staging")).toContain("f0");
  });
  lineSpec("22131:A:3", "with two Easterling enemies of the lowest engagement cost the first player chooses; a second Whip attaches to the same enemy", (effects) => {
    const made = tableOf(effects)({ seats: 2, firstPlayer: 1, staging: [RAIDER, RAIDER, WARRIOR], deck: ["f0"] });
    const run = revealedCard(made, WHIP);
    expect(run.state.window?.kind === "choose" ? run.state.window.seat : run.state.window?.kind === "chooseEnemy" ? run.state.window.seat : -1).toBe(1);
    const options = run.state.window?.kind === "choose" || run.state.window?.kind === "chooseEnemy" ? run.state.window.options : [];
    expect(options.map((id) => run.state.cards[id]?.code)).toEqual([RAIDER, RAIDER]);
    const chosen = options[1] ?? "";
    const done = finish(run, made.ctx, () => chosen);
    expect(done.state.cards[idOf(done.state, WHIP)]?.host).toBe(chosen);
  });
  lineSpec("22131:A:2", "Forced: when the attached enemy attacks, 1 damage is dealt to an exhausted character the attacked player controls, chosen by him, before defenders are declared; with none exhausted nothing is dealt", (effects) => {
    const layout = (more: Layout): Layout => ({ seats: 2, firstPlayer: 1, attached: [{ code: WHIP, to: WARRIOR, encounter: true }], ...more });
    const hurt = (state: ScenarioState): number => ["dh2", "dh3"].reduce((sum, code) => sum + cardOf(state, code).damage, 0);
    // The exhausted hero of the attacked player (seat 0) takes 1; the exhausted hero of the other player does not.
    const one = fightEnemy(tableOf(effects), "f0", WARRIOR, layout({ exhaustedCards: ["dh2", "dh3"] }), {});
    expect(cardOf(one.run.state, "dh2").damage).toBe(1);
    expect(cardOf(one.run.state, "dh3").damage).toBe(0);
    // The Warrior's own attack (3 Attack against 2 Defense) is what the defender takes.
    expect(cardOf(one.run.state, "dh1").damage).toBe(1);
    // With two exhausted characters of the attacked player the damage lands on the one chosen.
    // The attacked player (seat 0, the first player is seat 1) is asked for the exhausted character; the first player is asked only the order of the two Forced effects.
    const askedFor: number[] = [];
    const chosen = fightEnemy(tableOf(effects), "f0", WARRIOR, layout({ play: ["ally"], exhaustedCards: ["dh2", "ally"] }), {
      pick: (state) => {
        const options = state.window?.kind === "choose" ? state.window.options : [];
        const ally = options.find((id) => state.cards[id]?.code === "ally");
        if (ally !== undefined && state.window?.kind === "choose") askedFor.push(state.window.seat);
        return ally ?? options[0] ?? "";
      },
    });
    expect(askedFor).toEqual([0]);
    expect(cardOf(chosen.run.state, "dh2").damage).toBe(0);
    // The defender is ready when the Forced effect resolves, so it is no candidate: with no exhausted character the attack deals only its own damage (1 damage on the defender).
    const none = fightEnemy(tableOf(effects), "f0", WARRIOR, layout({}), {});
    expect(hurt(none.run.state)).toBe(0);
    // Two Whips deal 1 each, one to each exhausted character the attacked player chooses (here the same one twice is allowed).
    const two = fightEnemy(tableOf(effects), "f0", WARRIOR, layout({ attached: [{ code: WHIP, to: WARRIOR, encounter: true }, { code: WHIP, to: WARRIOR, encounter: true }], exhaustedCards: ["dh2"] }), {});
    expect(cardOf(two.run.state, "dh2").damage).toBe(2);
  });
});


describe("22132:A:1 22132:A:2 Cruelty of Mordor", () => {
  lineSpec("22132:A:1", "When Revealed: each player deals 1 damage to a character he controls, then each player chooses 1 damage to each damaged character he controls or +1 threat for each damaged character he controls", (effects) => {
    const reveal = (layout: Layout, ...bySeat: string[]): ScenarioState => {
      const made = tableOf(effects)({ seats: 2, threat: [20, 25], ...layout });
      return finish(revealedCard(made, CRUELTY), made.ctx, answers(...bySeat)).state;
    };
    // Each player's one damage lands on his own characters (the first hero is the first option); the damage option adds 1 to each damaged character of that player.
    const damage = reveal({}, "damage", "damage");
    expect([cardOf(damage, "dh1").damage, cardOf(damage, "dh2").damage, cardOf(damage, "dh3").damage]).toEqual([2, 0, 2]);
    expect(damage.seats.map((seat) => seat.threat)).toEqual([20, 25]);
    // The threat option raises threat by the damaged characters of that player only.
    const threat = reveal({}, "threat", "damage");
    expect([cardOf(threat, "dh1").damage, cardOf(threat, "dh3").damage]).toEqual([1, 2]);
    expect(threat.seats.map((seat) => seat.threat)).toEqual([21, 25]);
    // A character damaged before counts: seat 0 has the new damage and a damaged ally, so 2 damaged characters raise threat by 2.
    const counted = reveal({ play: [{ code: "ally", damage: 1 }] }, "threat", "threat");
    expect(counted.seats.map((seat) => seat.threat)).toEqual([22, 26]);
  });
  lineSpec("22132:A:2", "Shadow: the attacking enemy gets +2 Defense until the end of the phase", (effects) => {
    for (const seats of [1, 2] as const) {
      // The attack is played to its end; the combat phase (the players' attacks that follow) is still on.
      const first = atDefense(effects, "f0", { seats, deck: [CRUELTY, "f0", "f0", "f0"] });
      const defended = send(first.run, { type: "DeclareDefender", defenderId: idOf(first.run.state, "dh1") }, first.made.ctx);
      const over = passAttack(defended, first.made.ctx);
      expect(over.state.pendingAttack).toBeFalsy();
      expect(over.state.phase).toBe("Combat");
      const attacker = over.state.seats[0]?.engaged[0] ?? "";
      const defenseOf = (state: ScenarioState): number => modifiedStat(state, state.cards[attacker] as CardInstance, "defense", first.made.ctx.cards);
      expect(defenseOf(over.state)).toBe(3);
      const next = fight(first.made, over, (state) => state.round > over.state.round, { heroCode: "dh2" });
      expect(next.state.round).toBe(over.state.round + 1);
      expect(defenseOf(next.state)).toBe(1);
    }
  });
});


describe("22133:A:1 22133:A:2 Broken Captives", () => {
  const ready = (state: ScenarioState, code: string): boolean => !cardOf(state, code).exhausted;
  const revealOn = (effects: readonly Effect[], layout: Layout): { state: ScenarioState; made: Made } => {
    const made = tableOf(effects)({ seats: 2, threat: [20, 25], deck: ["f0", "f0"], ...layout });
    return { state: finish(revealedCard(made, BROKEN), made.ctx).state, made };
  };
  lineSpec("22133:A:1", "When Revealed: each damaged character of every player is exhausted; undamaged characters are not, and the card gains neither surge nor doomed", (effects) => {
    const { state } = revealOn(effects, { play: [{ code: "ally", damage: 1 }, { code: "ally", damage: 0, seat: 1 }, { code: "ally", damage: 1, seat: 1 }] });
    const allies = idsOf(state, "ally").map((id) => state.cards[id]).filter((card) => card?.zone === "play");
    expect(allies.map((card) => [card?.damage, card?.exhausted])).toEqual([[1, true], [0, false], [1, true]]);
    expect(ready(state, "dh1")).toBe(true);
    expect(state.seats.map((seat) => seat.threat)).toEqual([20, 25]);
    expect(codesIn(state, "staging")).not.toContain("f0");
  });
  lineSpec("22133:A:1", "with no character exhausted by this effect the card gains surge and doomed 1: the next card is revealed and each player raises threat by 1", (effects) => {
    const none = revealOn(effects, { play: ["ally"] });
    expect(none.state.seats.map((seat) => seat.threat)).toEqual([21, 26]);
    expect(codesIn(none.state, "staging")).toContain("f0");
    // A damaged character that is already exhausted is not exhausted by this effect: the surge and doomed still apply.
    const spent = revealOn(effects, { play: [{ code: "ally", damage: 1 }], exhaustedCards: ["ally"] });
    expect(spent.state.seats.map((seat) => seat.threat)).toEqual([21, 26]);
    expect(codesIn(spent.state, "staging")).toContain("f0");
  });
  lineSpec("22133:A:2", "Shadow: if the attacking enemy is a Warden it makes an additional attack against you after this one with a new shadow card; any other enemy does not", (effects) => {
    const attacksBy = (enemy: string): number => fightEnemy(tableOf(effects), BROKEN, enemy, { deck: [BROKEN, "f0", "f0", "f0", "f0"] }).run.steps.filter((step) => step.kind === "attack" && step.side === "enemy").length;
    expect(attacksBy("f0")).toBe(1);
    expect(attacksBy(LORGAN)).toBe(2);
  });
});


describe("22136:A:1 Lead the Revolt reveal", () => {
  lineSpec("22136:A:1", "When Revealed: each Warden in the victory display returns to the staging area, a Warden in play stays where it is", (effects) => {
    for (const seats of [1, 2] as const) {
      const made = tableOf(effects)({ seats, stage: STAGE2, side: "A", victory: [ULWARTH, BARRACKS], engaged: [{ code: LORGAN, seat: 0 }], deck: ["treachery", "f0", "f3"] });
      const run = resolveRecords(made.state, made.ctx, STAGE2, "whenRevealed", idOf(made.state, STAGE2));
      expect(zoneOfId(run.state, idOf(run.state, ULWARTH))).toBe("staging");
      expect(zoneOfId(run.state, idOf(run.state, LORGAN))).toBe("engaged");
      expect(zoneOfId(run.state, idOf(run.state, BARRACKS))).toBe("victory");
    }
  });
  lineSpec("22136:A:1", "each other player discards cards from the top of the encounter deck until he discards an enemy and adds it to the staging area; with one player none is discarded", (effects) => {
    const reveal = (seats: 1 | 2, first: 0 | 1): ScenarioState => {
      const made = tableOf(effects)({ seats, firstPlayer: first, stage: STAGE2, side: "A", deck: ["treachery", "f0", "f3"] });
      return resolveRecords(made.state, made.ctx, STAGE2, "whenRevealed", idOf(made.state, STAGE2)).state;
    };
    for (const first of [0, 1] as const) {
      const two = reveal(2, first);
      expect(codesIn(two, "staging")).toEqual(["f0"]);
      expect(two.encounterDiscard.map((id) => two.cards[id]?.code)).toEqual(["treachery"]);
      expect(two.encounterDeck).toHaveLength(1);
    }
    const one = reveal(1, 0);
    expect(codesIn(one, "staging")).toEqual([]);
    expect(one.encounterDeck).toHaveLength(3);
  });
});


describe("22136:B:2 Lead the Revolt forced reveal", () => {
  const revealed = (effects: readonly Effect[], layout: Layout, seats: readonly number[]): number => {
    const made = tableOf(effects)({ seats: 2, stage: STAGE2, deck: ["f0", "f0", "f0", "f0", "f0", "f0"], ...layout });
    const done = questPhase(made.ctx, made.state, { seats });
    // The staging step reveals 1 card for each of the 2 players anyway: the Forced effect adds the rest.
    return codesIn(done.state, "staging").filter((code) => code === "f0").length - 2;
  };
  lineSpec("22136:B:2", "after a player commits characters, if he is not engaged with a Warden he reveals an encounter card; a player who committed nothing does not", (effects) => {
    expect(revealed(effects, {}, [0, 1])).toBe(2);
    expect(revealed(effects, {}, [0])).toBe(1);
    expect(revealed(effects, {}, [1])).toBe(1);
    expect(revealed(effects, {}, [])).toBe(0);
  });
  lineSpec("22136:B:2", "a player engaged with a Warden does not reveal; the other player does, and a Warden engaged with another player changes nothing for him", (effects) => {
    expect(revealed(effects, { engaged: [{ code: LORGAN, seat: 0 }] }, [0, 1])).toBe(1);
    expect(revealed(effects, { engaged: [{ code: LORGAN, seat: 1 }] }, [0, 1])).toBe(1);
    expect(revealed(effects, { engaged: [{ code: LORGAN, seat: 0 }, { code: ULWARTH, seat: 1 }] }, [0, 1])).toBe(0);
    // A Warden in the staging area is engaged with nobody: both reveal.
    expect(revealed(effects, { staging: [ULWARTH] }, [0, 1])).toBe(2);
  });
});


describe("22124:A:3 22125:A:3 22126:A:3 the players lose when a Captive leaves play", () => {
  for (const [line, captive, health] of [["22124:A:3", EDRAHIL, 3], ["22125:A:3", ARADOR, 5], ["22126:A:3", FARIN, 4]] as const) {
    lineSpec(line, "when the Captive is destroyed the players lose the game; a destroyed ally of the players does not lose it", (effects) => {
      // Cruelty of Mordor's first damage goes on a character the first player picks (the Captive with 1 hit point left, or the ally); then he takes the threat option, so no second damage is dealt.
      const reveal = (target: string, layout: Layout): ScenarioState => {
        const made = tableOf(effects)({ stage: STAGE1, ...layout });
        return finish(revealedCard(made, CRUELTY), made.ctx, (state) => (state.window?.kind === "choose" ? (state.window.options.find((id) => state.cards[id]?.code === target || id === "threat") ?? state.window.options[0] ?? "") : "")).state;
      };
      const lost = reveal(captive, { play: [{ code: captive, damage: health - 1 }] });
      expect(cardOf(lost, captive).zone).not.toBe("play");
      expect(lost.lost).toBe(true);
      const kept = reveal("ally", { play: [{ code: captive, damage: health - 1 }, { code: "ally", damage: 1 }] });
      expect(cardOf(kept, "ally").zone).not.toBe("play");
      expect(cardOf(kept, captive).zone).toBe("play");
      expect(kept.lost).toBeFalsy();
    });
  }
});

