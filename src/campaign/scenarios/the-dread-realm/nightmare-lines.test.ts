// Rules: mec108.reanimated-dead, rr.replacement-effects, rr.cannot, rr.travel, rr.cost, rr.running-out-of-cards, rr.attachment-cards, rr.step-6-4a, rr.lasting-effects, rr.removed-from-game, rr.then, faq.additional-attacks (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { settle } from "../../../rules/engine/machine.ts";
import { ruleCause } from "../../../rules/core/cause.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { expireModifiers, type ScenarioState } from "../../../rules/core/state.ts";
import { announceEnemyAttacked } from "../../../rules/families/aflame/attack.ts";
import { drawMany, runInstruction } from "../../../rules/interpret/interpret.ts";
import { spawn } from "../../../rules/core/zones.ts";
import { fightEnemy, first, idOf, legalTargets, resolveRecords, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";

// The lines of the Dread Realm Nightmare deck that a card-spec row cannot show (nightmare.test.ts holds the rest): a travel that cannot be paid, a bonus that outlives the enemy's attack, a draw that is replaced, and a threat dial that belongs to one
// player. Each test title starts with the line id it covers.
const ID = "the-dread-realm";
const STAGE1 = "10150";
const INNER = "904504";
const HALLS = "904505";
const CURSE = "904507";
const LOST = "904508";
const at = (layout: Layout = {}) => tableFromLayout(ID, { stage: STAGE1, ...layout });
const zoneOf = (state: ScenarioState, code: string) => state.cards[first(state, code)]?.zone;
const deadOf = (state: ScenarioState, seat: number): string[] => state.seats[seat]?.engaged.filter((id) => state.cards[id]?.code.endsWith("~dead")) ?? [];
const reanimated = (made: ReturnType<typeof at>, state: ScenarioState): ScenarioState => settle(runInstruction(state, { verb: "Reanimate", from: "deckTop" }, { seat: 0, sourceId: null }, made.ctx, []), made.ctx, []);

describe("904504 Inner Sanctum", () => {
  it("904504:A:2 cannot be traveled to while the encounter deck holds fewer than 3 cards: the discard is a cost and a partial discard is not a payment", () => {
    const short = at({ phase: "Travel", staging: [INNER], deck: ["f0", "f0"] });
    expect(legalTargets(short.state, { type: "Travel" }, short.ctx)).not.toContain(idOf(short.state, INNER));
    const empty = at({ phase: "Travel", staging: [INNER] });
    expect(legalTargets(empty.state, { type: "Travel" }, empty.ctx)).not.toContain(idOf(empty.state, INNER));
    const enough = at({ phase: "Travel", staging: [INNER], deck: ["f0", "f0", "f0"] });
    expect(legalTargets(enough.state, { type: "Travel" }, enough.ctx)).toContain(idOf(enough.state, INNER));
  });
});

describe("904505 Cursed Halls", () => {
  it("904505:A:2 holds the attacker's +1 Defense for each Reanimated Dead engaged with the defending player through the rest of the phase, so the players' attack on it meets it, and ends it with the phase", () => {
    const fought = fightEnemy(at, HALLS, "f3", { deckOf: ["filler", "filler", "filler"] }, { undefended: true, tweak: (state, made) => reanimated(made, state) });
    const state = fought.run.state;
    const enemy = state.cards[idOf(state, "f3")]!;
    expect(deadOf(state, 0)).toHaveLength(1);
    // Defense 1 and Attack 1, +1 for the one Reanimated Dead.
    expect(modifiedStat(state, enemy, "defense", fought.ctx.cards)).toBe(2);
    expect(modifiedStat(state, enemy, "attack", fought.ctx.cards)).toBe(2);
    const after = expireModifiers(state, ["endOfPhase"]);
    expect(modifiedStat(after, after.cards[enemy.id]!, "defense", fought.ctx.cards)).toBe(1);
  });
});

describe("904507 Daechanar's Curse", () => {
  it("904507:A:2 reanimates the cards the next draw from the deck would give, in front of the player, instead of putting them in his hand", () => {
    const made = at({ deckOf: ["filler", "filler", "filler"] });
    const run = resolveRecords(made.state, made.ctx, CURSE, "whenRevealed");
    const drawn = drawMany(run.state, 0, 2, [], ruleCause("rr.setup"), made.ctx);
    expect(drawn.seats[0]?.hand).toHaveLength(0);
    expect(deadOf(drawn, 0)).toHaveLength(2);
    expect(zoneOf(drawn, CURSE)).toBe("encounterDiscard");
  });

  it("904507:A:2 stays attached to the empty deck: the Curse is not discarded while no card is there to reanimate", () => {
    const made = at({ deckOf: [] });
    const run = resolveRecords(made.state, made.ctx, CURSE, "whenRevealed");
    expect(zoneOf(run.state, CURSE)).not.toBe("encounterDiscard");
    expect(zoneOf(run.state, CURSE)).not.toBe("removed");
  });
});

describe("904508 All is Lost", () => {
  const withDial = () => {
    const made = at({ seats: 2, deckOf: ["filler", "filler", "filler"] });
    const dial = resolveRecords(made.state, made.ctx, LOST, "whenRevealed", undefined, undefined, true, 0).state;
    const dead = reanimated(made, dial);
    return { made, state: dead, enemy: deadOf(dead, 0)[0] ?? "" };
  };
  const attackedBy = (seat: number) => {
    const { made, state, enemy } = withDial();
    const hero = state.seats[seat]?.heroes[0] ?? "";
    return settle(announceEnemyAttacked(state, seat, enemy, [hero], made.ctx), made.ctx, []);
  };

  it("904508:A:1 raises the threat of the player whose dial holds it by 1 each time he attacks a Reanimated Dead", () => {
    const before = withDial().state.seats[0]?.threat ?? 0;
    expect(attackedBy(0).seats[0]?.threat).toBe(before + 1);
  });

  it("904508:A:1 raises no threat when another player attacks a Reanimated Dead: \"you\" is the player whose dial holds the card", () => {
    const { state } = withDial();
    const done = attackedBy(1);
    expect(done.seats[1]?.threat).toBe(state.seats[1]?.threat);
    expect(done.seats[0]?.threat).toBe(state.seats[0]?.threat);
  });

  it("904508:A:2 sends an attacking Reanimated Dead at the defending player again after this attack, and no other enemy", () => {
    const { made, state, enemy } = withDial();
    const again = (attacker: string, base: ScenarioState): readonly unknown[] => {
      const shadow = spawn(base, LOST, { zone: "shadow", enemyId: attacker }, "up");
      const run = resolveRecords({ ...shadow.state, pendingAttack: { enemyId: attacker, seat: 0 } }, made.ctx, LOST, "shadow", shadow.id, undefined, true, 0);
      return run.state.pendingAttack?.after ?? [];
    };
    expect(again(enemy, state)).toEqual([{ verb: "ImmediateAttack" }]);
    const plain = spawn(state, "f3", { zone: "engaged", seat: 0 });
    expect(again(plain.id, plain.state)).toEqual([]);
  });
});
