// Rules: rr.forced, rr.drawing-cards, rr.shadow-effects, rr.step-6-4-2, rr.attacks-outside-the-combat-phase, faq.enemy-attacks-outside-combat, rr.optional-engagement, rr.cannot, rr.travel, rr.cost, rr.surge, rr.engaged, rr.then, rr.lasting-effects, faq.lasting-effects (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { modifiedStat } from "../../../rules/core/keywords.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { engageEnemy, stagingThreat } from "../../../rules/quest/quest.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";
import { announce, answer, attack, cardSpecs, count, damageOn, deckCount, defend, handCount, reveal, stat, threat, travel, window, zone, type Row } from "../../../../test/harness/card-spec.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { fightEnemy, idOf, legalTargets, resolveRecords, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";

// Card specs for The Dunland Trap Nightmare deck (9031): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards). `cardSpecs` runs each row again with the records
// of its line removed and fails a row that still passes. What a row cannot say is a test below whose title starts with the line id: the cases where the card must do nothing (a draw by another player, a Skirmisher in the staging area), the
// Sentinel case of 903102:A:1, the enemy that engages later in the phase of 903107:A:2, the live hand of 903108:A:1 and the Travel costs of 903104:A:2 and 903106:A:2 with nothing to pay them. The stand-in heroes have 6 hit points.
const SCENARIO = "the-dunland-trap";
const AMBUSHER = "903102";
const SKIRMISHER = "903103";
const PLAINS = "903104";
const RIVER = "903105";
const WOODS = "903106";
const ASSAULT = "903107";
const STALKED = "903108";
const WARRIOR = "08018";
const STALKER = "08017";
const DRAWS = announce("cardsDrawn");

const ROWS: readonly Row[] = [
  { line: "903102:A:1", name: "Forced: after the Ambusher's attack destroys a character the player it is engaged with discards a random card from his hand", layout: { play: ["ally"], hand: ["filler"], deck: ["f0", "f0"] }, act: [attack(AMBUSHER), defend("ally")], expect: [zone("ally", "discard"), handCount(0)] },
  { line: "903102:A:2", name: "Shadow: a character the attack destroys makes the defending player discard a random card from his hand", layout: { play: ["ally"], hand: ["filler"] }, act: [attack(SKIRMISHER, { shadow: AMBUSHER }), defend("ally")], expect: [zone("ally", "discard"), handCount(0)] },
  { line: "903103:A:1", name: "Forced: after the player it is engaged with draws he deals 1 damage to a hero he controls, his choice", layout: { engaged: [SKIRMISHER] }, act: [DRAWS, answer("dh2")], expect: [damageOn("dh2", 1), damageOn("dh1", 0)] },
  { line: "903103:A:2", name: "Shadow: the defending player deals 1 damage to a hero he controls when the attack is defended", layout: {}, act: [attack("f3", { shadow: SKIRMISHER }), defend("dh1"), answer("dh2")], expect: [damageOn("dh2", 1), damageOn("dh1", 0)] },
  { line: "903103:A:2", name: "Shadow: 2 damage instead of 1 when the attack is undefended, apart from the attack's own damage", layout: {}, act: [attack("f3", { shadow: SKIRMISHER, undefended: true }), answer("dh2")], expect: [damageOn("dh2", 2), damageOn("dh1", 1)] },
  { line: "903104:A:1", name: "While Plains of Dunland is in the staging area a Dunland enemy has 20 less engagement cost", layout: { staging: [PLAINS, WARRIOR] }, act: [], expect: stat(WARRIOR, "engagementCost", 0) },
  { line: "903104:A:1", name: "A Dunland enemy cannot be optionally engaged while Plains of Dunland is in the staging area", layout: { staging: [PLAINS, WARRIOR] }, act: [], expect: { expect: "flag", code: WARRIOR, name: "cannotBeOptionallyEngaged", value: true } },
  { line: "903104:A:2", name: "Travel: the first player engages the enemy in the staging area with the highest Attack", layout: { phase: "Travel", staging: [PLAINS, WARRIOR, "f0"] }, act: [travel(PLAINS)], expect: [zone(WARRIOR, "engaged"), zone("f0", "staging"), zone(PLAINS, "activeLocation")] },
  { line: "903105:A:1", name: "While Munuv Dûv River is in the staging area each draw deals 1 shadow card to an enemy engaged with the drawing player, kept until its attack", layout: { staging: [RIVER], engaged: ["f0"], deck: ["f3", "f0"] }, act: DRAWS, expect: [zone("f3", "shadow"), deckCount(1)] },
  { line: "903105:A:2", name: "Shadow: the defending player raises his threat by 1 for each enemy engaged with him, the attacker included", layout: { engaged: ["f0"] }, act: [attack("f3", { shadow: RIVER, undefended: true })], expect: threat(30) },
  { line: "903106:A:1", name: "While Hithaeglir Woods is in the staging area each Dunland enemy there cannot take damage", layout: { staging: [WOODS, WARRIOR] }, act: [], expect: { expect: "flag", code: WARRIOR, name: "cannotTakeDamage", value: true } },
  { line: "903106:A:2", name: "Travel: each Dunland enemy in play is dealt a shadow card, in the staging area or engaged", layout: { phase: "Travel", staging: [WOODS, WARRIOR], engaged: [SKIRMISHER], deck: ["f3", "f3", "f0"] }, act: travel(WOODS), expect: [count("f3", "shadow", 2), deckCount(1)] },
  { line: "903107:A:1", name: "When Revealed: each engaged enemy makes an immediate attack, so the defense is asked", layout: { engaged: ["f3"], deck: ["f0", "f0", "f0"] }, act: reveal(ASSAULT), expect: window("defense") },
  { line: "903107:A:1", name: "With no enemy engaged no attack is made and Boar Clan Assault gains surge: the next card is revealed", layout: { deck: ["f0", "f0", "f0"] }, act: reveal(ASSAULT), expect: deckCount(2) },
  { line: "903108:A:2", name: "Shadow: the topmost enemy of the encounter discard pile is put into play engaged with the defending player and dealt a shadow card", layout: { discard: [STALKER, WARRIOR], deck: ["f0", "f0"] }, act: [attack("f3", { shadow: STALKED, undefended: true })], expect: [zone(WARRIOR, "engaged"), zone(STALKER, "encounterDiscard")] },
  { line: "903108:A:1", name: "When Revealed: each player draws 1 card", layout: { hand: [], deck: ["f0"], deckOf: ["filler", "filler"] }, act: reveal(STALKED), expect: handCount(1) },
];

if (ROWS.length > 0) cardSpecs(SCENARIO, ROWS);
else describe("the-dunland-trap Nightmare card specs", () => it.todo("a row for each record whose behaviour needs a game moment"));

const at = (layout: Layout, effects?: Parameters<typeof tableFromLayout>[2]) => tableFromLayout(SCENARIO, layout, effects);

describe("903102:A:1 whose hand it is", () => {
  lineSpec("903102:A:1", "the player the Ambusher is engaged with discards, not the owner of a character a Sentinel defender lost", (effects) => {
    const t = at({ seats: 2, engaged: [{ code: AMBUSHER, seat: 0 }], hand: ["filler", { code: "filler", seat: 1 }], phase: "Combat" }, { effects });
    const steps: never[] = [];
    const base = { ...t.state, window: null, mode: "stopped" as const };
    const heard = settle(fireForced(base, { trigger: "characterDestroyedByAttack", seat: 1, subject: t.seat1Hero ?? "", other: idOf(base, AMBUSHER) }, t.ctx, steps), t.ctx, steps);
    expect(heard.seats[0]?.hand).toHaveLength(0);
    expect(heard.seats[1]?.hand).toHaveLength(base.seats[1]?.hand.length ?? -1);
  });
});

describe("903103:A:1 the draw of another player", () => {
  lineSpec("903103:A:1", "a draw by a player the Skirmisher is not engaged with deals no damage; his own draw does", (effects) => {
    const t = at({ seats: 2, engaged: [{ code: SKIRMISHER, seat: 1 }], phase: "Combat" }, { effects });
    const base = { ...t.state, window: null, mode: "stopped" as const };
    const draw = (seat: number) => {
      const steps: never[] = [];
      return settle(fireForced(base, { trigger: "cardsDrawn", seat }, t.ctx, steps), t.ctx, steps);
    };
    expect(Object.values(draw(0).cards).every((card) => card.damage === 0)).toBe(true);
    expect(draw(1).window?.kind === "choose" || Object.values(draw(1).cards).some((card) => card.damage > 0)).toBe(true);
  });

  lineSpec("903103:A:1", "a Skirmisher in the staging area is engaged with nobody and deals no damage", (effects) => {
    const t = at({ staging: [SKIRMISHER] }, { effects });
    const steps: never[] = [];
    const heard = settle(fireForced({ ...t.state, window: null, mode: "stopped" as const }, { trigger: "cardsDrawn", seat: 0 }, t.ctx, steps), t.ctx, steps);
    expect(Object.values(heard.cards).every((card) => card.damage === 0)).toBe(true);
    expect(heard.window).toBeNull();
    // The check can only fail without the record when something is dealt in the engaged case, so this one asserts the engaged twin too.
    const engaged = at({ engaged: [SKIRMISHER] }, { effects });
    const hit = settle(fireForced({ ...engaged.state, window: null, mode: "stopped" as const }, { trigger: "cardsDrawn", seat: 0 }, engaged.ctx, []), engaged.ctx, []);
    expect(hit.window?.kind === "choose" || Object.values(hit.cards).some((card) => card.damage > 0)).toBe(true);
  });
});

describe("903104:A:2 and 903106:A:2 Travel costs that cannot be paid", () => {
  lineSpec("903104:A:2", "with no enemy in the staging area the players cannot travel to Plains of Dunland; with one they can", (effects) => {
    const travelTo = (staging: string[]) => {
      const t = at({ phase: "Travel", staging: [PLAINS, ...staging] }, { effects });
      return legalTargets(t.state, { type: "Travel" }, t.ctx).includes(idOf(t.state, PLAINS));
    };
    expect(travelTo(["f0"])).toBe(true);
    expect(travelTo([])).toBe(false);
  });

  lineSpec("903106:A:2", "with no Dunland enemy in play the players cannot travel to Hithaeglir Woods; with one they can", (effects) => {
    const travelTo = (staging: string[]) => {
      const t = at({ phase: "Travel", staging: [WOODS, ...staging], deck: ["f0", "f0"] }, { effects });
      return legalTargets(t.state, { type: "Travel" }, t.ctx).includes(idOf(t.state, WOODS));
    };
    expect(travelTo([WARRIOR])).toBe(true);
    expect(travelTo(["f0"])).toBe(false);
  });
});

describe("903107:A:2 read live: the +1 Attack lasts until the end of the phase", () => {
  lineSpec("903107:A:2", "an enemy that engages the defending player later in the phase gets +1 Attack too, and the effect holds until the end of the phase", (effects) => {
    const made = (layout: Layout) => at(layout, { effects });
    const fought = fightEnemy(made, ASSAULT, "f3", { engaged: [{ code: WARRIOR, seat: 0 }], staging: [AMBUSHER] }, { undefended: true });
    const during = fought.during;
    const attackOf = (state: typeof during, code: string) => modifiedStat(state, state.cards[idOf(state, code)]!, "attack", fought.made.cards);
    expect(attackOf(during, WARRIOR)).toBe(4);
    expect(attackOf(during, AMBUSHER)).toBe(5);
    const joined = engageEnemy(during, 0, idOf(during, AMBUSHER), []);
    expect(attackOf(joined, AMBUSHER)).toBe(6);
  });
});

describe("903108:A:1 the first player's hand, read live until the end of the round", () => {
  lineSpec("903108:A:1", "X is the cards in the first player's hand now: it follows the hand as it changes and a new first player", (effects) => {
    const t = at({ seats: 2, firstPlayer: 1, staging: ["f3"], hand: [{ code: "filler", seat: 1 }], deck: ["f0"], deckOf: ["filler", "filler", "filler"] }, { effects });
    const run = resolveRecords(t.state, t.ctx, STALKED, "whenRevealed");
    const threatOf = (state: typeof run.state) => stagingThreat(state, t.cards);
    const hand = (state: typeof run.state, seat: number) => state.seats[seat]?.hand.length ?? 0;
    const raised = threatOf(run.state);
    // Each player drew 1 card (the first player's hand is 2): the staging Threat is its printed 3 plus the cards of the first player's hand.
    expect(hand(run.state, 1)).toBe(2);
    expect(raised).toBe(3 + hand(run.state, 1));
    const spent = { ...run.state, seats: run.state.seats.map((seat, index) => (index === 1 ? { ...seat, hand: seat.hand.slice(1) } : seat)) as unknown as typeof run.state.seats };
    expect(threatOf(spent)).toBe(3 + hand(spent, 1));
    const passed = { ...run.state, firstPlayer: 0 as const };
    expect(threatOf(passed)).toBe(3 + hand(passed, 0));
  });

  lineSpec("903108:A:1", "the raise lasts until the end of the round: it is a modifier that ends with it", (effects) => {
    const t = at({ staging: ["f3"], deck: ["f0"], deckOf: ["filler"] }, { effects });
    const run = resolveRecords(t.state, t.ctx, STALKED, "whenRevealed");
    const marks = run.state.modifiers.filter((modifier) => modifier.stat === "moreStagingThreat" && modifier.liveFirstHand === true);
    expect(marks.map((modifier) => modifier.until)).toEqual(["endOfRound"]);
  });
});
