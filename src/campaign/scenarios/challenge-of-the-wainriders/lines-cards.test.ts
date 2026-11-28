// Rules: rr.damage, rr.attachment-cards, rr.shadow-effects, rr.first-player, rr.engaged, rr.travel, rr.cancel, rr.staging-area, faq.enemy-attacks-outside-combat (data/rules/entries.json).
// The encounter cards of Challenge of the Wainriders, each as a test titled with its printed line: 22067:A:2, 22067:A:3, 22068:A:1, 22068:A:2, 22069:A:1, 22069:A:2, 22070:A:1, 22071:A:2, 22072:A:1, 22072:A:2, 22073:A:2, 22073:A:3, 220730:A:1, 220730:A:2
// (22071:A:1 is a spec row, spec.test.ts). Each runs on the records and again without them (test/harness/line-spec.ts); the shadows are played in a real attack, the rest on a table of the scenario with the circuit built.
import { describe, expect } from "vitest";

import { ruleCause } from "../../../rules/core/cause.ts";
import { placeDamage } from "../../../rules/core/damage.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { flagged, updateCard } from "../../../rules/core/state.ts";
import { settle } from "../../../rules/engine/machine.ts";
import type { PlayerIntent } from "../../../rules/engine/reduce.ts";
import { fight, fightEnemy, idOf, legalIntents, opened, resolveRecords, run, send, where } from "../../../../test/harness/scene-kit.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { CHAMPION, NO_MARK, STRAIGHT, TURN, circuit, damageOn, decided, discarded, stageOf, table, withProgress, type Made } from "../../../../test/scenarios/challenge-of-the-wainriders/lines-kit.ts";

// A combat with the first hero holding `damage`, played until damage lands on The Wainriders' stage or the phase is over.
const combat = (made: Made, damage: number): ScenarioState => {
  const state = circuit(made);
  return fight(made, opened(made, updateCard(state, idOf(state, "dh1"), { damage })), (current) => damageOn(current, "22075") > 0 || current.phase !== "Combat", { heroCode: "dh1" }).state;
};
// A shadow card dealt to Rider of Rhûn's attack on the first hero, the circuit built with The Challengers at `steps`, the hero holding `damage` already.
const shadowAttack = (shadow: string, effects: Parameters<typeof table>[1], steps: number, damage: number) =>
  fightEnemy((layout) => table(layout, effects), shadow, "21018", {}, { tweak: (state, made) => { const built = circuit(made, steps, 0, state); return updateCard(built, idOf(built, "dh1"), { damage }); } });
const ahead = (state: ScenarioState): ScenarioState => ({ ...state, modifiers: [...state.modifiers, { instanceId: idOf(state, "22065"), sourceId: idOf(state, "22065"), stat: "circuitSteps", amount: 1, until: "endOfGame" }] });

describe("22067 Aggressive Racer and 22068 Chariot Driver", () => {
  lineSpec("22067:A:2", "it gains surge while The Challengers is ahead of The Wainriders", (effects) => {
    const made = table({ staging: ["22067"] }, effects);
    const level = circuit(made);
    const front = circuit(made, 1);
    expect([flagged(level, idOf(level, "22067"), "gainsSurge"), flagged(front, idOf(front, "22067"), "gainsSurge")]).toEqual([false, true]);
  });

  lineSpec("22067:A:3", "after it attacks and destroys a character 2 damage goes on The Wainriders' stage", (effects) => {
    expect(damageOn(combat(table({ phase: "Combat", engaged: [{ code: "22067", seat: 0 }] }, effects), 5), "22075")).toBe(2);
  });

  lineSpec("22068:A:1", "the first player chooses 3 damage on The Wainriders' stage or an attack by Chariot Driver against him", (effects) => {
    const made = table({}, effects);
    const damage = resolveRecords(circuit(made), made.ctx, "22068", "whenRevealed", undefined, () => "damage");
    expect([damageOn(damage.state, "22075"), damage.steps.some((step) => step.kind === "attack")]).toEqual([3, false]);
    const attack = resolveRecords(circuit(made), made.ctx, "22068", "whenRevealed", undefined, () => "attack");
    expect([damageOn(attack.state, "22075"), attack.steps.some((step) => step.kind === "attack")]).toEqual([0, true]);
  });

  lineSpec("22068:A:2", "Shadow: if the attack destroys a character the attacking enemy returns to the staging area", (effects) => {
    const lethal = shadowAttack("22068", effects, 0, 5);
    expect(where(lethal.run.state, "21018")).toBe("staging");
    const spared = shadowAttack("22068", effects, 0, 0);
    expect(where(spared.run.state, "21018")).toBe("engaged");
  });
});

describe("22069 Veteran Wainrider", () => {
  lineSpec("22069:A:1", "while The Challengers is ahead it gets +2 Threat and cannot leave the staging area", (effects) => {
    const made = table({ staging: ["22069"] }, effects);
    const level = circuit(made);
    const front = circuit(made, 1);
    const threat = (state: ScenarioState): number => modifiedStat(state, state.cards[idOf(state, "22069")]!, "threat", made.ctx.cards);
    expect([threat(level), flagged(level, idOf(level, "22069"), "cannotLeaveStaging")]).toEqual([2, false]);
    expect([threat(front), flagged(front, idOf(front, "22069"), "cannotLeaveStaging")]).toEqual([4, true]);
  });

  lineSpec("22069:A:2", "Shadow: the attacking enemy gets +2 Attack if The Challengers is ahead of The Wainriders", (effects) => {
    const attackOf = (steps: number): number => {
      const fought = shadowAttack("22069", effects, steps, 0);
      return modifiedStat(fought.during, fought.during.cards[idOf(fought.during, "21018")]!, "attack", fought.ctx.cards);
    };
    expect([attackOf(0), attackOf(1)]).toEqual([5, 7]);
  });
});

describe("22070 Narrow Pass", () => {
  const hit = (made: Made, state: ScenarioState): ScenarioState => settle(placeDamage(state, idOf(state, CHAMPION), 2, made.ctx.cards, [], "combat", ruleCause("rr.damage")), made.ctx, []);

  lineSpec("22070:A:1", "while it is the active location damage on Wainrider Champion is taken off The Wainriders' stage instead", (effects) => {
    const made = table({ staging: [CHAMPION], active: "22070" }, effects);
    const state = run(made, circuit(made), { verb: "PlaceWainridersDamage", amount: 3 });
    const struck = hit(made, state);
    expect(struck.window?.kind).toBe("response");
    const trigger = legalIntents(struck, made.ctx).find((intent) => intent.type === "Trigger");
    expect(trigger).toBeDefined();
    const answered = send({ state: struck, steps: [] }, trigger as PlayerIntent, made.ctx).state;
    expect([answered.cards[idOf(answered, CHAMPION)]?.damage, damageOn(answered, "22075")]).toEqual([0, 1]);
  });

  lineSpec("22070:A:1", "only while it is the active location: in the staging area the Champion keeps the damage and the stage loses none", (effects) => {
    const made = table({ staging: [CHAMPION, "22070"] }, effects);
    const state = run(made, circuit(made), { verb: "PlaceWainridersDamage", amount: 3 });
    const struck = hit(made, state);
    expect(struck.window?.kind).not.toBe("response");
    expect([struck.cards[idOf(struck, CHAMPION)]?.damage, damageOn(struck, "22075")]).toEqual([2, 3]);
    const active = table({ staging: [CHAMPION], active: "22070" }, effects);
    expect(hit(active, run(active, circuit(active), { verb: "PlaceWainridersDamage", amount: 3 })).window?.kind).toBe("response");
  });
});

describe("22071 Crowded Track and 22072 Ravine Ledge", () => {
  lineSpec("22071:A:2", "after it becomes the active location each player finds an enemy in the encounter deck or discard pile and adds it to the staging area", (effects) => {
    const made = table({ seats: 2, staging: ["22071"], deck: ["22069", "22068"], discard: ["21017"] }, effects);
    const state = circuit(made);
    const found = resolveRecords(state, made.ctx, "22071", "forced", idOf(state, "22071"));
    expect(["22069", "22068", "21017"].filter((code) => where(found.state, code) === "staging")).toHaveLength(2);
  });

  lineSpec("22072:A:1", "while it is in the staging area each racing test requires 1 more matching result", (effects) => {
    const deck = [STRAIGHT, NO_MARK, "22069"];
    const staged = table({ staging: ["22072"], deck }, effects);
    const failed = decided(staged, settle(withProgress(circuit(staged), 4), staged.ctx, []));
    expect([flagged(failed, "table", "raceFailed"), stageOf(failed)]).toEqual([true, "22076"]);
    const away = table({ active: "22072", deck }, effects);
    expect(flagged(decided(away, settle(withProgress(circuit(away), 4), away.ctx, [])), "table", "racePassed")).toBe(true);
  });

  lineSpec("22072:A:2", "Travel: the first player makes a racing Attack test needing 1 TURN; passed, each player draws 1 card", (effects) => {
    const made = table({ active: "22072", deck: [TURN, NO_MARK, "22069"], hand: ["f0"], deckOf: ["f3", "f3"] }, effects);
    const state = circuit(made);
    const traveled = resolveRecords(state, made.ctx, "22072", "travel", idOf(state, "22072"));
    expect([discarded(traveled.state), flagged(traveled.state, "table", "racePassed"), traveled.state.seats[0]?.hand.length]).toEqual([[TURN, NO_MARK], true, 2]);
  });

  lineSpec("22072:A:2", "Travel: failed, each player discards 1 random card from his hand", (effects) => {
    const made = table({ active: "22072", deck: [NO_MARK, "21018", "22069"], hand: ["f0"], deckOf: ["f3", "f3"] }, effects);
    const state = circuit(made);
    const traveled = resolveRecords(state, made.ctx, "22072", "travel", idOf(state, "22072"));
    expect([flagged(traveled.state, "table", "raceFailed"), traveled.state.seats[0]?.hand.length]).toEqual([true, 0]);
  });
});

describe("22073 Wainrider Chariot and 220730 The Champion's Cunning", () => {
  lineSpec("22073:A:2", "the attached enemy gets +1 Attack and the damage its attack deals beyond a character's remaining hit points goes on The Wainriders' stage", (effects) => {
    const made = table({ phase: "Combat", engaged: [{ code: "21018", seat: 0 }], attached: [{ code: "22073", to: "21018", encounter: true }] }, effects);
    const state = circuit(made);
    expect(modifiedStat(state, state.cards[idOf(state, "21018")]!, "attack", made.ctx.cards)).toBe(6);
    // The hero has 3 hit points left, so 3 of the 6 are beyond them; a hero with 6 left takes it all.
    expect(damageOn(combat(made, 3), "22075")).toBe(3);
    expect(damageOn(combat(made, 0), "22075")).toBe(0);
  });

  lineSpec("22073:A:2", "an enemy with no Chariot sends no damage to the stage, whichever enemy carries one", (effects) => {
    const made = table({ phase: "Combat", staging: ["22069"], engaged: [{ code: "21018", seat: 0 }], attached: [{ code: "22073", to: "22069", encounter: true }] }, effects);
    expect(damageOn(combat(made, 5), "22075")).toBe(0);
    const carried = table({ phase: "Combat", engaged: [{ code: "21018", seat: 0 }], attached: [{ code: "22073", to: "21018", encounter: true }] }, effects);
    expect(damageOn(combat(carried, 3), "22075")).toBe(3);
  });

  lineSpec("22073:A:3", "When Revealed it attaches to a non-unique Easterling enemy in play with no Chariot, and nothing attaches with none", (effects) => {
    const made = table({ staging: ["21018"] }, effects);
    const attached = resolveRecords(circuit(made), made.ctx, "22073", "whenRevealed");
    expect(attached.state.cards[attached.id]).toMatchObject({ zone: "attached", host: idOf(attached.state, "21018") });
    const alone = table({}, effects);
    expect(resolveRecords(circuit(alone), alone.ctx, "22073", "whenRevealed").state.cards[idOf(circuit(alone), "22064")]?.zone).toBe("staging");
    const taken = table({ staging: ["21018"], attached: [{ code: "22073", to: "21018", encounter: true }] }, effects);
    const again = resolveRecords(circuit(taken), taken.ctx, "22073", "whenRevealed");
    expect(again.state.cards[again.id]?.zone).toBe("staging");
  });

  lineSpec("220730:A:1", "The Challengers at The Wainriders' stage: the Champion is engaged with each player and attacks, so no damage is placed", (effects) => {
    const made = table({ staging: [CHAMPION] }, effects);
    const revealed = resolveRecords(circuit(made), made.ctx, "220730", "whenRevealed");
    expect([damageOn(revealed.state, "22075"), revealed.steps.some((step) => step.kind === "attack")]).toEqual([0, true]);
  });

  lineSpec("220730:A:1", "with no attack made, damage equal to the Champion's Threat goes on The Wainriders' stage", (effects) => {
    const made = table({ staging: [CHAMPION], seats: 2 }, effects);
    const revealed = resolveRecords(ahead(circuit(made)), made.ctx, "220730", "whenRevealed");
    expect([damageOn(revealed.state, "22075"), revealed.steps.some((step) => step.kind === "attack")]).toEqual([4, false]);
  });

  lineSpec("220730:A:2", "Shadow: the attacker gets +1 Attack, and if the attack destroys a character 2 damage goes on The Wainriders' stage", (effects) => {
    const lethal = shadowAttack("220730", effects, 0, 5);
    expect(modifiedStat(lethal.during, lethal.during.cards[idOf(lethal.during, "21018")]!, "attack", lethal.ctx.cards)).toBe(6);
    expect(damageOn(lethal.run.state, "22075")).toBe(2);
    expect(damageOn(shadowAttack("220730", effects, 0, 0).run.state, "22075")).toBe(0);
  });
});
