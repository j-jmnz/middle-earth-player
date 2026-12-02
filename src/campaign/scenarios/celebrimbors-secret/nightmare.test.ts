// Rules: rm.scour, rm.the-orcs-search, rm.time-x, rr.forced, rr.cannot, rr.damage, rr.travel, rr.then, rr.cost, rr.shadow-effects, rr.defending-player, rr.first-player, rr.in-play-and-out-of-play, faq.additional-attacks, faq.lasting-effects (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { expireModifiers, flagged, updateCard, type ScenarioState } from "../../../rules/core/state.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { moveCard } from "../../../rules/core/zones.ts";
import { announce, attack, cardSpecs, damageOn, deckCount, defend, flag, resolve, reveal, stat, threat, travel, zone, type Row } from "../../../../test/harness/card-spec.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { fight, fightEnemy, idOf, legalTargets, resolveRecords, run, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";

// Card specs for the Celebrimbor's Secret Nightmare deck (9035): one row for each record whose behaviour needs a game moment (a line id, the table by zone, one action, what must hold afterwards). `cardSpecs` runs each row again with the
// records of its line removed and fails a row that still passes. What a row cannot say is a test below whose title starts with the line id: the cap on a placement of progress (903501:A:2), the Travel costs that cannot be paid (903504:A:2,
// 903505:A:3), the Threat that ends with the phase and is read live (903506:A:1) and the damage after all of Bellach's attacks (903507:A:1).
const SETUP = "903501";
const BODYGUARD = "903502";
const SNUFFLER = "903503";
const BONES = "903504";
const DUSTY = "903505";
const HATEFUL = "903506";
const AGENT = "903507";
const CLOSING = "903508";
const STAGE_1 = "08122";
const BELLACH = "08124";
const ORCS = "08125";
const PLAZA = "08130";
const FOUNDATION = "08132";
const CITY = "08133";
const TWO_UNDER = [{ code: "08131", to: ORCS }, { code: PLAZA, to: ORCS }] as const;

const ROWS: readonly Row[] = [
  { line: "903501:A:3", name: "Scour: the first player deals 1 damage to a location in play", layout: { stage: STAGE_1, nightmare: SETUP, active: CITY }, act: resolve(STAGE_1, "forced"), expect: damageOn(CITY, 1) },
  { line: "903502:A:1", name: "Bellach cannot take damage while Bellach's Bodyguard is in play", layout: { staging: [BELLACH, BODYGUARD] }, act: [], expect: flag(BELLACH, "cannotTakeDamage") },
  { line: "903502:A:2", name: "Scour: all damage is healed from Bellach's Bodyguard", layout: { stage: STAGE_1, staging: [{ code: BODYGUARD, damage: 3 }] }, act: resolve(STAGE_1, "forced"), expect: damageOn(BODYGUARD, 0) },
  { line: "903502:A:3", name: "Shadow: the attacking enemy cannot take damage until the end of the phase", layout: {}, act: attack("f3", { shadow: BODYGUARD, undefended: true }), expect: flag("f3", "cannotTakeDamage") },
  { line: "903503:A:1", name: "When Revealed: the first player discards a card at random and assigns damage equal to its cost (2) among the staged locations", layout: { staging: ["place"], hand: ["c2"], deck: ["f0"] }, act: reveal(SNUFFLER), expect: damageOn("place", 2) },
  { line: "903503:A:2", name: "Scour: the same, the discarded card's cost (2) as damage on a location in the staging area", layout: { stage: STAGE_1, staging: [SNUFFLER, "place"], hand: ["c2"] }, act: resolve(STAGE_1, "forced"), expect: damageOn("place", 2) },
  { line: "903504:A:1", name: "Forced: after damage is placed on it each player raises his threat by that amount (2 here)", layout: { staging: [BONES], threat: [20, 20] }, act: announce("damaged", BONES, { amount: 2 }), expect: threat(22) },
  { line: "903504:A:2", name: "Travel: 2 damage goes on an Ost-in-Edhil location in play (the Bones itself is one)", layout: { phase: "Travel", staging: [BONES] }, act: travel(BONES), expect: damageOn(BONES, 2) },
  { line: "903505:A:1", name: "Dusty Labyrinth gets +1 Threat for each damage on it (2 damage: Threat 4)", layout: { staging: [{ code: DUSTY, damage: 2 }] }, act: [], expect: stat(DUSTY, "threat", 4) },
  { line: "903505:A:2", name: "Scour: 2 damage on Dusty Labyrinth", layout: { stage: STAGE_1, staging: [DUSTY] }, act: resolve(STAGE_1, "forced"), expect: damageOn(DUSTY, 2) },
  { line: "903505:A:3", name: "Travel: the first player places a card from his hand facedown underneath The Orcs' Search", layout: { phase: "Travel", staging: [DUSTY, ORCS], hand: ["filler"] }, act: travel(DUSTY), expect: zone("filler", "under") },
  { line: "903506:A:1", name: "When Revealed: 1 damage on each location in the staging area, and each damaged one gets +1 Threat (Threat 2 printed: 3)", layout: { staging: ["place"], deck: ["f0", "f0"] }, act: reveal(HATEFUL), expect: [damageOn("place", 1), stat("place", "threat", 3), deckCount(2)] },
  { line: "903506:A:1", name: "With no location in the staging area it gains surge: the next encounter card is revealed", layout: { deck: ["f0", "f0"] }, act: reveal(HATEFUL), expect: deckCount(1) },
  { line: "903506:A:2", name: "Shadow: the defending player discards a non-objective attachment he controls", layout: { attached: [{ code: "attachment", to: "dh1" }] }, act: attack("f3", { shadow: HATEFUL, undefended: true }), expect: zone("attachment", "discard") },
  { line: "903507:A:2", name: "Shadow: 1 damage to the defending character", layout: {}, act: [attack("f3", { shadow: AGENT }), defend("dh1")], expect: damageOn("dh1", 1) },
  { line: "903508:A:2", name: "When Revealed: it goes facedown underneath The Orcs' Search instead of the discard pile", layout: { staging: [ORCS], deck: ["f0", "f0"] }, act: reveal(CLOSING), expect: zone(CLOSING, "under") },
  { line: "903508:A:3", name: "Shadow: the attacking enemy gets +1 Attack for each card underneath The Orcs' Search (2 here, and the attack's 1)", layout: { staging: [ORCS], under: TWO_UNDER }, act: attack("f3", { shadow: CLOSING, undefended: true }), expect: damageOn("dh1", 3) },
];

cardSpecs("celebrimbors-secret", ROWS);

const at = (layout: Layout, effects?: Parameters<typeof tableFromLayout>[2]) => tableFromLayout("celebrimbors-secret", layout, effects);
const threatOf = (state: ScenarioState, t: ReturnType<typeof at>, code: string): number => modifiedStat(state, state.cards[idOf(state, code)]!, "threat", t.cards);

describe("903501:A:2 a placement of progress on a staged location is at most 1", () => {
  lineSpec("903501:A:2", "an effect that places 3 progress on each staged location leaves 1, and the active location takes the whole placement", (effects) => {
    const staged = at({ nightmare: SETUP, staging: [FOUNDATION, "place"] }, { effects });
    const done = run(staged, staged.state, { verb: "PlaceProgressOn", amount: 3, target: "eachStagingLocation" });
    expect(done.cards[idOf(done, FOUNDATION)]?.progress).toBe(1);
    expect(done.cards[idOf(done, "place")]?.progress).toBe(1);
    const active = at({ nightmare: SETUP, active: CITY }, { effects });
    expect(run(active, active.state, { verb: "PlaceProgressOn", amount: 3, target: "activeLocation" }).cards[idOf(active.state, CITY)]?.progress).toBe(3);
  });

  it("903501:A:2 the cap is per placement: a second placement adds 1 more, and with no setup card the whole 3 goes on", () => {
    const capped = at({ nightmare: SETUP, staging: [FOUNDATION] });
    const once = run(capped, capped.state, { verb: "PlaceProgressOn", amount: 3, target: "eachStagingLocation" });
    const twice = run(capped, once, { verb: "PlaceProgressOn", amount: 3, target: "eachStagingLocation" });
    expect(twice.cards[idOf(twice, FOUNDATION)]?.progress).toBe(2);
    const free = at({ staging: [FOUNDATION] });
    expect(run(free, free.state, { verb: "PlaceProgressOn", amount: 3, target: "eachStagingLocation" }).cards[idOf(free.state, FOUNDATION)]?.progress).toBe(3);
  });
});

// Whether the players may travel to the staged location: the Travel intent for it is offered (the Travel cost must be payable, rr.travel).
function legalTravel(t: ReturnType<typeof at>, code: string): boolean {
  return legalTargets(t.state, { type: "Travel" }, t.ctx).includes(idOf(t.state, code));
}

describe("903504:A:2 and 903505:A:3 a Travel cost that cannot be paid bars the travel", () => {
  lineSpec("903505:A:3", "with an empty hand the first player cannot pay it and the players cannot travel to Dusty Labyrinth, with a card in hand they can", (effects) => {
    const empty = at({ phase: "Travel", staging: [DUSTY, ORCS] }, { effects });
    expect(legalTravel(empty, DUSTY)).toBe(false);
    const full = at({ phase: "Travel", staging: [DUSTY, ORCS], hand: ["filler"] }, { effects });
    expect(legalTravel(full, DUSTY)).toBe(true);
  });

  lineSpec("903504:A:2", "the Bones is an Ost-in-Edhil location itself: the players may travel to it alone, and a second such location may take the damage instead", (effects) => {
    const alone = at({ phase: "Travel", staging: [BONES] }, { effects });
    expect(legalTravel(alone, BONES)).toBe(true);
    const done = resolveRecords(alone.state, alone.ctx, BONES, "travel", idOf(alone.state, BONES)).state;
    expect(done.cards[idOf(done, BONES)]?.damage).toBe(2);
    const pair = at({ phase: "Travel", staging: [BONES, DUSTY] }, { effects });
    expect(legalTravel(pair, BONES)).toBe(true);
  });
});

describe("903506:A:1 Hateful Search is a lasting effect of an encounter card", () => {
  lineSpec("903506:A:1", "the +1 Threat is read live until the end of the phase: a location damaged later has it, a healed one loses it, an undamaged one never had it, and it ends with the phase", (effects) => {
    const t = at({ staging: ["place", FOUNDATION], deck: ["f0", "f0"], phase: "Quest" }, { effects });
    const done = resolveRecords(t.state, t.ctx, HATEFUL, "whenRevealed", undefined).state;
    // Each staged location took 1 damage, so each gets +1 Threat.
    expect(threatOf(done, t, "place")).toBe(3);
    const healed = updateCard(done, idOf(done, "place"), { damage: 0 });
    expect(threatOf(healed, t, "place")).toBe(2);
    const damagedLater = updateCard(healed, idOf(healed, "place"), { damage: 2 });
    expect(threatOf(damagedLater, t, "place")).toBe(3);
    const arrived = moveCard(damagedLater, idOf(damagedLater, "place"), { zone: "encounterDiscard" });
    expect(threatOf(arrived, t, "place")).toBe(2);
    const ended = expireModifiers(damagedLater, ["endOfPhase"]);
    expect(threatOf(ended, t, "place")).toBe(2);
  });
});

describe("903507:A:1 Sauron's Agent: Bellach attacks each player, then the active location takes the damage once", () => {
  // Bellach attacks the first player, then the second; each player's first hero holds 3 damage, so the Attack of 5 destroys it. The agent is revealed with the active location City Remains in play.
  const agentGame = (layout: Layout, effects: Parameters<typeof tableFromLayout>[2]) => {
    const t = at({ staging: [BELLACH], active: CITY, seats: 2, deck: ["f0", "f0", "f0", "f0"], ...layout }, effects);
    let state = t.state;
    for (const seat of [0, 1]) state = updateCard(state, state.seats[seat]?.heroes[0] ?? "", { damage: 3 });
    const done = resolveRecords(state, t.ctx, AGENT, "whenRevealed", undefined, undefined, false);
    return { t, done: fight(t, done, (after) => after.pendingAttack == null && after.window == null && after.stack.length === 0) };
  };
  const placements = (steps: readonly { kind: string; targetId?: string; amount?: number }[], state: ScenarioState): number[] => steps.filter((step) => step.kind === "damage" && step.targetId === idOf(state, CITY)).map((step) => step.amount ?? 0);

  lineSpec("903507:A:1", "each of the two attacks destroys a hero and the active location takes 2 damage in one placement after both", (effects) => {
    const { done } = agentGame({}, { effects });
    expect(done.state.cards[idOf(done.state, CITY)]?.damage).toBe(2);
    expect(placements(done.steps, done.state)).toEqual([2]);
  });

  lineSpec("903507:A:1", "an attack that destroys no character adds nothing: one hero destroyed, 1 damage", (effects) => {
    const t = at({ staging: [BELLACH], active: CITY, seats: 2, deck: ["f0", "f0", "f0", "f0"] }, { effects });
    const hurt = updateCard(t.state, t.state.seats[0]?.heroes[0] ?? "", { damage: 3 });
    const finished = fight(t, resolveRecords(hurt, t.ctx, AGENT, "whenRevealed", undefined, undefined, false), (after) => after.pendingAttack == null && after.window == null && after.stack.length === 0);
    expect(finished.state.cards[idOf(finished.state, CITY)]?.damage).toBe(1);
  });

  it("903507:A:1 when an attack is not made (Bellach cannot attack) the part is not resolved in full and the active location takes no damage", () => {
    const { done } = agentGame({ modified: [{ code: BELLACH, from: "dh2", stats: [["cannotAttack", 1]] }] }, undefined);
    expect(done.state.cards[idOf(done.state, CITY)]?.damage).toBe(0);
  });
});

describe("903502:A:3 the Bodyguard's Shadow lasts until the end of the phase", () => {
  it("903502:A:3 the attacking enemy cannot take damage until the end of the phase, and the flag ends with the phase", () => {
    const fight = fightEnemy((layout: Layout) => tableFromLayout("celebrimbors-secret", layout), BODYGUARD, "f3", {}, { undefended: true });
    const state = fight.during;
    const attacker = state.pendingAttack?.enemyId ?? "";
    expect(attacker).not.toBe("");
    expect(flagged(state, attacker, "cannotTakeDamage")).toBe(true);
    expect(flagged(expireModifiers(state, ["endOfPhase"]), attacker, "cannotTakeDamage")).toBe(false);
  });
});

describe("903506:A:1 and the end of the phase", () => {
  it("903506:A:1 the +1 Threat ends at the end of the phase: the damaged location is back to its printed Threat", () => {
    const t = at({ staging: ["place"], deck: ["f0", "f0"], phase: "Quest" });
    const done = resolveRecords(t.state, t.ctx, HATEFUL, "whenRevealed", undefined).state;
    expect(threatOf(done, t, "place")).toBe(3);
    expect(threatOf(expireModifiers(done, ["endOfPhase"]), t, "place")).toBe(2);
  });
});
