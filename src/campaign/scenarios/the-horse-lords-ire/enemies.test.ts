// Rules: rr.damage, rr.forced, rr.shadow-effects, rr.engaged, rr.first-player, rr.step-6-4-2, rr.defending-player (data/rules/entries.json); ledger lines of The Horse Lord's Ire (data/printed/oaths-of-the-rohirrim.json).
import { describe, expect } from "vitest";

import { announce, answer, respond } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { legalIntents, legalTargets } from "../../../rules/engine/reduce.ts";

import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { drive, finish, idOf, opened, resolveRecords, send, type Layout, type Run } from "../../../../test/harness/scene-kit.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { shadowCards } from "../../../rules/core/zones.ts";
import { BRIGHTMANE, damageOf, FELAROF, FLINTHOOF, ID, table, THRUK } from "./kit.ts";

// Orc Battalion's attackers, Orcish Horse-butcher's engaged player and the enemies' attacks, in real combat. The stand-in heroes dh1 and dh2 have 2 Attack each; the ally `ally` has 1; Orc Battalion has 3 Defense and 7 hit points.
const BATTALION = "300041";
const BUTCHER = "300044";

// The first player declares the attackers against the enemy, and the attack is played to its end (every window passed).
function attacked(layout: Layout, attackers: readonly string[], effects: Parameters<typeof table>[1]): { state: ScenarioState } {
  const made = table({ phase: "PlayerAttacks", engaged: [BATTALION], ...layout }, effects);
  const start = opened(made);
  const declared = send(start, { type: "DeclareAttackers", enemyId: idOf(start.state, BATTALION), attackerIds: attackers.map((code) => idOf(start.state, code)) }, made.ctx);
  const done: Run = drive(made, declared, (state) => state.window?.kind === "playerAttack" && state !== declared.state);
  return { state: finish(done, made.ctx).state };
}

describe("300041:A:1 and 300041:A:2 Orc Battalion in real combat", () => {
  lineSpec("300041:A:1", "cannot take combat damage while fewer than 3 characters attack it: 2 attackers deal none, 3 deal their damage over its Defense", (effects) => {
    const two = attacked({}, ["dh1", "dh2"], effects).state;
    expect(damageOf(two, BATTALION), "2 attackers, 4 Attack against 3 Defense: no combat damage").toBe(0);
    expect(damageOf(attacked({}, ["dh1"], effects).state, BATTALION), "1 attacker").toBe(0);
    const three = attacked({ play: ["ally"] }, ["dh1", "dh2", "ally"], effects).state;
    expect(damageOf(three, BATTALION), "3 attackers, 5 Attack against 3 Defense").toBe(2);
  });

  lineSpec("300041:A:2", "Forced: after a character is declared as an attacker against it, it deals 1 damage to that character: once for each attacker", (effects) => {
    const after = attacked({ play: ["ally"] }, ["dh1", "ally"], effects).state;
    expect([damageOf(after, "dh1"), damageOf(after, "dh2"), damageOf(after, "ally")], "the two attackers, not the hero that stayed back").toEqual([1, 0, 1]);
  });
});

describe("300044:A:1 Orcish Horse-butcher: the engaged player chooses and raises, whoever's character is damaged", () => {
  // Horse-butcher is engaged with player 2 (seat 1); a character of player 1 (seat 0), a Sentinel defender for example, takes the damage.
  const hurt = (effects: Parameters<typeof table>[1], attachments: boolean) => {
    const made = table({ seats: 2, engaged: [{ code: BUTCHER, seat: 1 }], ...(attachments ? { attached: [{ code: "attachment", to: "dh1" }] } : {}) }, effects);
    const start = opened(made).state;
    const event = { trigger: "damagedByAttack" as const, seat: 0, cardId: idOf(start, "dh1"), subject: idOf(start, "dh1"), amount: 1, other: idOf(start, BUTCHER) };
    const steps: never[] = [];
    // Horse-butcher attacks player 2 and a Sentinel character of player 1 defends: the attack is pending while the damage is heard.
    const attacking = { ...start, window: null, pendingAttack: { enemyId: idOf(start, BUTCHER), seat: 1, defenderId: idOf(start, "dh1"), undefended: false } };
    return { made, state: settle(fireForced(attacking as ScenarioState, event, made.ctx, steps), made.ctx, steps) };
  };

  lineSpec("300044:A:1", "the engaged player is asked, not the damaged character's controller, and raises their own threat by 1", (effects) => {
    const asked = hurt(effects, false);
    const done = finish({ state: asked.state, steps: [] }, asked.made.ctx).state;
    expect([done.seats[0]?.threat, done.seats[1]?.threat], "player 2's threat rises").toEqual([28, 29]);
  });

  lineSpec("300044:A:1", "the engaged player chooses between discarding an attachment of that character and the raise: discarding leaves their threat alone", (effects) => {
    const asked = hurt(effects, true);
    expect(asked.state.window?.kind, "a choice is open").toBe("choose");
    expect(asked.state.window?.kind === "choose" ? asked.state.window.seat : -1, "it is the engaged player's").toBe(1);
    const discarded = finish(send({ state: asked.state, steps: [] }, { type: "Choose", optionId: "discard" }, asked.made.ctx), asked.made.ctx).state;
    expect([discarded.seats[0]?.threat, discarded.seats[1]?.threat]).toEqual([28, 28]);
    expect(discarded.cards[idOf(discarded, "attachment")]?.zone, "the attachment of the damaged character").toBe("discard");
  });
});

describe("300074:A:2 and 300074:A:3 Felaróf", () => {
  lineSpec("300074:A:2", "only the enemy guarding Felaróf is dealt the 2 additional shadow cards when it attacks: an enemy that guards nothing is dealt none", (effects) => {
    const dealt = (layout: Layout, enemy: string) => {
      const made = table({ staging: [FELAROF], deck: ["f0", "f0", "f0", "f0"], ...layout }, effects);
      const start = opened(made).state;
      const steps: never[] = [];
      const after = settle(fireForced({ ...start, window: null }, { trigger: "attacks", seat: 0, cardId: idOf(start, enemy) }, made.ctx, steps), made.ctx, steps);
      return shadowCards(after.cards[idOf(after, enemy)]).length;
    };
    expect(dealt({ attached: [{ code: "f3", to: FELAROF, guard: true }] }, "f3"), "the guard").toBe(2);
    expect(dealt({ engaged: ["f3"] }, "f3"), "an enemy that guards nothing").toBe(0);
  });

  lineSpec("300074:A:3", "the Combat Action is offered only while an enemy holds a facedown shadow card: with none, Felaróf stays ready", (effects) => {
    const after = playedLayout(ID, { phase: "Combat", claimed: [{ code: FELAROF, by: "dh1" }], engaged: ["f3"] }, respond(FELAROF), effects, true).run.state;
    expect(after.cards[idOf(after, FELAROF)]?.exhausted, "no shadow card to discard: not exhausted for nothing").toBe(false);
    const dealt = playedLayout(ID, { phase: "Combat", claimed: [{ code: FELAROF, by: "dh1" }], engaged: ["300077"], deck: ["f0", "f0", "f0"] }, [announce("attacks", "300077"), answer("deal"), respond(FELAROF)], effects, true).run.state;
    expect(dealt.cards[idOf(dealt, FELAROF)]?.exhausted, "with a facedown shadow card it is exhausted to discard it").toBe(true);
  });
});

describe("300075:A:2 Thruk's immediate attack at the beginning of the combat phase", () => {
  const begin = (layout: Layout, effects: Parameters<typeof table>[1]) => playedLayout(ID, { phase: "Combat", ...layout }, announce("beginningOfPhase"), effects, true).run.state;

  lineSpec("300075:A:2", "Thruk attacks the player he is engaged with, the second player here, and not while he guards an objective", (effects) => {
    const attacking = begin({ seats: 2, engaged: [{ code: THRUK, seat: 1 }] }, effects);
    expect(attacking.pendingAttack?.enemyId, "Thruk attacks").toBe(idOf(attacking, THRUK));
    expect(attacking.pendingAttack?.seat, "the second player, not the first").toBe(1);
    expect(begin({ staging: [FELAROF], attached: [{ code: THRUK, to: FELAROF, guard: true }] }, effects).pendingAttack, "guarding an objective he does not").toBeNull();
  });
});

describe("300081:A:1 and 300082:A:1 the players must travel to a non-vast location", () => {
  const forced = (location: string) => (effects: Parameters<typeof table>[1]) => {
    const made = table({ phase: "Travel", staging: [location, "300024", "place"] }, effects);
    const state = opened(made).state;
    const travel = legalTargets(state, { type: "Travel" }, made.ctx).map((id) => state.cards[id]?.code);
    expect(travel.includes("300024"), "the vast location is not offered").toBe(false);
    expect(travel.sort(), "the others are").toEqual([location, "place"].sort());
    expect(legalIntents(state, made.ctx).some((intent) => intent.type === "DeclineTravel"), "no declining").toBe(false);
  };
  lineSpec("300081:A:1", "with the Hovel in play the players may not decline to travel and may travel only to a non-vast location in the staging area", forced("300081"));
  lineSpec("300082:A:1", "with the Lodge in play the players may not decline to travel and may travel only to a non-vast location in the staging area", forced("300082"));
});

describe("300078:A:2 Bridle-biter engages the player who controls the most Mount objectives (rr.first-player)", () => {
  // The Mounts: Flinthoof and Brightmane held by seat 0 (dh1) or seat 1 (dh3). The first player is seat `first`.
  const revealed = (claimed: Layout["claimed"], first: 0 | 1, effects: Parameters<typeof table>[1]) => {
    const made = table({ seats: 2, firstPlayer: first, claimed, staging: ["300078"] } as Layout, effects);
    const start = opened(made).state;
    const asked: { seat: number; options: readonly string[] }[] = [];
    const pick = (state: ScenarioState): string => {
      if (state.window?.kind !== "choose") return "";
      asked.push({ seat: state.window.seat, options: [...state.window.options] });
      return state.window.options.find((option) => option === "seat:1") ?? "";
    };
    const done = resolveRecords(start, made.ctx, "300078", "whenRevealed", idOf(start, "300078"), pick).state;
    return { asked, engagedSeat: done.cards[idOf(done, "300078")]?.controller ?? null };
  };

  lineSpec("300078:A:2", "the player with more Mounts is engaged without a choice, and with a tie the first player chooses among the tied players, whoever the first player is", (effects) => {
    const more = revealed([{ code: FLINTHOOF, by: "dh3" }, { code: BRIGHTMANE, by: "dh3" }], 0, effects);
    expect(more.asked, "no choice: one player has the most").toEqual([]);
    expect(more.engagedSeat, "the second player has both Mounts").toBe(1);
    const tie = revealed([{ code: FLINTHOOF, by: "dh1" }, { code: BRIGHTMANE, by: "dh3" }], 1, effects);
    expect(tie.asked.map((ask) => ask.seat), "the first player, seat 1 here, chooses").toEqual([1]);
    expect([...(tie.asked[0]?.options ?? [])].sort(), "between the tied players").toEqual(["seat:0", "seat:1"]);
    expect(tie.engagedSeat, "the chosen player is engaged").toBe(1);
    const firstSeat = revealed([{ code: FLINTHOOF, by: "dh1" }, { code: BRIGHTMANE, by: "dh3" }], 0, effects);
    expect(firstSeat.asked.map((ask) => ask.seat), "the first player, seat 0, chooses").toEqual([0]);
  });
});
