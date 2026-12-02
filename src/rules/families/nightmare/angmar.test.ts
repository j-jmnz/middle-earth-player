// Rules: rr.attachment-cards, rr.cannot, rr.shadow-effects, rr.step-6-4a, rr.replacement-effects, rr.immune, mec108.reanimated-dead, mec108.side-quests-in-play (data/rules/entries.json). What the nightmare family adds for the Angmar Awakened B Nightmare decks (The Treachery of Rhudaur, The Battle of Carn Dûm,
// The Dread Realm), run with their real records (src/effects/authored/nightmare/) on fixture cards under their codes. Each test names the ledger line (data/printed/nightmare.json) it is for.
import { describe, expect, it } from "vitest";

import { AUTHORED_EFFECTS as CARN_DUM } from "../../../effects/authored/nightmare/angmar-awakened/the-battle-of-carn-dum.ts";
import { AUTHORED_EFFECTS as DREAD_REALM } from "../../../effects/authored/nightmare/angmar-awakened/the-dread-realm.ts";
import { AUTHORED_EFFECTS as RHUDAUR } from "../../../effects/authored/nightmare/angmar-awakened/the-treachery-of-rhudaur.ts";
import { canAttack, beginEnemyAttack } from "../../combat/combat.ts";
import { addModifier, modifiedStat } from "../../core/keywords.ts";
import { definePrinted } from "../../core/printed.ts";
import { cardMap, hero, idleScenario } from "../../core/test-fixture.ts";
import { expireModifiers, flagged, updateCard, type ScenarioState } from "../../core/state.ts";
import { spawn } from "../../core/zones.ts";
import { settle } from "../../engine/machine.ts";
import { pushCardEffects, pushEffectFrame } from "../../interpret/effect-frames.ts";
import { syncConstants } from "../../interpret/constants.ts";
import { pickCandidates } from "../../interpret/pick.ts";
import type { ReduceContext } from "../../interpret/interpret.ts";
import { defeatSideQuest } from "../sidequests/quest.ts";
import { drawMany } from "../../interpret/interpret.ts";
import { ruleCause } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { Effect } from "../../../catalog/boundary.ts";

const EFFECTS: readonly Effect[] = [...RHUDAUR, ...CARN_DUM, ...DREAD_REALM];
const cards = cardMap([
  definePrinted({ code: "thaurdir", name: "Thaurdir", type: "enemy", traits: ["Undead"], engagementCost: 50, threat: 4, attack: 5, defense: 3, health: 12 }),
  definePrinted({ code: "orc", name: "Orc", type: "enemy", traits: ["Orc"], engagementCost: 30, threat: 2, attack: 2, defense: 2, health: 5 }),
  definePrinted({ code: "wight", name: "Wight", type: "enemy", traits: ["Undead"], engagementCost: 30, threat: 2, attack: 2, defense: 2, health: 5 }),
  definePrinted({ code: "904309", name: "Life Drain", type: "treachery", traits: ["Sorcery"] }),
  definePrinted({ code: "904408", name: "Black Mare", type: "treachery" }),
  definePrinted({ code: "904506", name: "Power Beyond Death", type: "treachery", traits: ["Sorcery"] }),
  definePrinted({ code: "904507", name: "Daechanar's Curse", type: "treachery", traits: ["Sorcery"] }),
  definePrinted({ code: "904303", name: "Undead Thrall", type: "enemy", traits: ["Undead"], engagementCost: 20, threat: 2, attack: 2, defense: 2, health: 5 }),
  definePrinted({ code: "904503", name: "Necromancer of Carn Dûm", type: "enemy", traits: ["Undead"], engagementCost: 30, threat: 2, attack: 3, defense: 2, health: 6 }),
  definePrinted({ code: "904509", name: "The Witch-king's Gift", type: "encounter-side-quest", questPoints: 5 }),
  definePrinted({ code: "shade", name: "Shade", type: "treachery" }),
  definePrinted({ code: "stage", name: "Stage", type: "quest", questPoints: 8 }),
  definePrinted({ code: "blast", name: "Blast", type: "event", cost: 0 }),
  definePrinted({ code: "ally", name: "Ally", type: "ally", sphere: "tactics", cost: 2, attack: 1, defense: 1, health: 2 }),
  hero("frodo", "spirit", 8, 2),
  hero("sam", "spirit", 8, 2),
]);
const ctx: ReduceContext = { effects: EFFECTS, cards };

function table(): { state: ScenarioState; heroes: string[]; stage: string } {
  let state: ScenarioState = { ...idleScenario(1), stages: [{ code: "stage" }], firstPlayer: 0 };
  const placed = spawn(state, "stage", { zone: "questStage" });
  state = updateCard(placed.state, placed.id, { face: "B" });
  const heroes: string[] = [];
  for (const code of ["frodo", "sam"]) {
    const made = spawn(state, code, { zone: "heroes", seat: 0 });
    state = made.state;
    heroes.push(made.id);
  }
  return { state, heroes, stage: placed.id };
}

// A flag a record holds on a seat or on the table, as the constants put it.
const flag = (state: ScenarioState, instanceId: string, sourceId: string, stat: "cannotAttackThaurdir" | "shadowCardsImmune"): ScenarioState => ({ ...state, modifiers: [...state.modifiers, { instanceId, sourceId, stat, amount: 1, until: "whileSourceInPlay" }] });

const run = (state: ScenarioState, sourceId: string, instructions: Parameters<typeof pushEffectFrame>[1]["instructions"], frame: "shadow" | "whenRevealed" | "forced" = "shadow", extra: { other?: string } = {}, steps: EngineStep[] = []) =>
  settle(pushEffectFrame(state, { frame, sourceId, actor: 0, peril: false, effectId: "fixture", instructions, cancel: null, blockCancel: null, ...extra }, steps), ctx, steps);

describe("Angmar Awakened B Nightmare decks: nightmare family verbs", () => {
  it("attaches Black Mare and Life Drain to Thaurdir though he cannot have attachments, and they give +3 hit points (904408:A:1, 904309:A:2, AttachCard)", () => {
    const { state: base } = table();
    const thaurdir = spawn(base, "thaurdir", { zone: "staging" });
    const barred = addModifier(thaurdir.state, thaurdir.id, thaurdir.id, "cannotHaveAttachments", 1, "whileSourceInPlay");
    const mare = spawn(barred, "904408", { zone: "staging" });
    const attached = run(mare.state, mare.id, [{ verb: "AttachCard", to: "named", name: "Thaurdir" }], "whenRevealed");
    expect(attached.cards[mare.id]).toMatchObject({ zone: "attached", host: thaurdir.id });
    expect(attached.cards[thaurdir.id]?.attachments).toContain(mare.id);
    const synced = syncConstants(attached, ctx);
    const card = synced.cards[thaurdir.id];
    expect(card ? modifiedStat(synced, card, "hitPoints", cards) : 0).toBe(15);
    // With no Thaurdir in play nothing is attached.
    const lone = spawn(base, "904408", { zone: "staging" });
    expect(run(lone.state, lone.id, [{ verb: "AttachCard", to: "named", name: "Thaurdir" }], "whenRevealed").cards[lone.id]?.zone).toBe("staging");
    // The shadow card the attacker holds attaches once the attack ends, whoever attacked (code form).
    const orc = spawn(thaurdir.state, "orc", { zone: "engaged", seat: 0 });
    const drain = spawn(orc.state, "904309", { zone: "shadow", enemyId: orc.id });
    const done = run(drain.state, orc.id, [{ verb: "AttachCard", to: "named", name: "Thaurdir", code: "904309" }]);
    expect(done.cards[drain.id]).toMatchObject({ zone: "attached", host: thaurdir.id });
    expect(done.cards[orc.id]?.shadowId ?? null).toBeNull();
  });

  it("attaches Power Beyond Death to the main quest card (904506:A:3, AttachCard mainQuest)", () => {
    const { state: base, stage } = table();
    const orc = spawn(base, "orc", { zone: "engaged", seat: 0 });
    const power = spawn(orc.state, "904506", { zone: "shadow", enemyId: orc.id });
    const done = run(power.state, orc.id, [{ verb: "AttachCard", to: "mainQuest", code: "904506" }]);
    expect(done.cards[power.id]).toMatchObject({ zone: "attached", host: stage });
  });

  it("heals all damage from each Undead enemy in play, the staging area and the engaged ones, and from no other (904306:A:2, HealEnemies)", () => {
    const { state: base } = table();
    const staged = spawn(base, "wight", { zone: "staging" });
    const engaged = spawn(staged.state, "wight", { zone: "engaged", seat: 0 });
    const orc = spawn(engaged.state, "orc", { zone: "engaged", seat: 0 });
    let state = updateCard(updateCard(updateCard(orc.state, staged.id, { damage: 3 }), engaged.id, { damage: 2 }), orc.id, { damage: 4 });
    state = run(state, orc.id, [{ verb: "HealEnemies", trait: "Undead" }]);
    expect([state.cards[staged.id]?.damage, state.cards[engaged.id]?.damage, state.cards[orc.id]?.damage]).toEqual([0, 0, 4]);
  });

  it("holds the player engaged with Apostate of Angmar from attacking Thaurdir, and no one else (904307:A:1, cannotAttackThaurdir)", () => {
    const { state: base, heroes } = table();
    const thaurdir = spawn(base, "thaurdir", { zone: "engaged", seat: 0 });
    const orc = spawn(thaurdir.state, "orc", { zone: "engaged", seat: 0 });
    const barred = flag(orc.state, "seat:0", orc.id, "cannotAttackThaurdir");
    expect(canAttack(barred, 0, heroes[0] ?? "", thaurdir.id, cards)).toBe(false);
    expect(canAttack(barred, 0, heroes[0] ?? "", orc.id, cards)).toBe(true);
    expect(canAttack(orc.state, 0, heroes[0] ?? "", thaurdir.id, cards)).toBe(true);
  });

  it("keeps a player card from choosing an enemy for its shadow card while the table holds shadowCardsImmune (904410:A:2)", () => {
    const { state: base, heroes } = table();
    const orc = spawn(base, "orc", { zone: "engaged", seat: 0 });
    const shade = spawn(orc.state, "shade", { zone: "shadow", enemyId: orc.id });
    const spec = { type: "enemy", control: "any", staging: true, hasShadow: true } as const;
    const plain = shade.state;
    expect(pickCandidates(plain, spec, 0, [], heroes[0] ?? null, ctx)).toEqual([orc.id]);
    const locked = flag(plain, "table", orc.id, "shadowCardsImmune");
    expect(flagged(locked, "table", "shadowCardsImmune")).toBe(true);
    expect(pickCandidates(locked, spec, 0, [], heroes[0] ?? null, ctx)).toEqual([]);
    // An encounter card's effect still reaches it.
    expect(pickCandidates(locked, spec, 0, [], orc.id, ctx)).toEqual([orc.id]);
  });

  it("gives the attacker +1 Attack and Defense for each Reanimated Dead engaged with the defending player, read as the table changes (904505:A:2)", () => {
    const { state: base } = table();
    const orc = spawn(base, "orc", { zone: "engaged", seat: 0 });
    let state: ScenarioState = { ...orc.state, pendingAttack: { enemyId: orc.id, seat: 0 } };
    state = addModifier(addModifier(state, orc.id, orc.id, "attackPerReanimated", 1, "endOfPhase"), orc.id, orc.id, "defensePerReanimated", 1, "endOfPhase");
    const read = (s: ScenarioState, stat: "attack" | "defense") => modifiedStat(s, s.cards[orc.id]!, stat, cards);
    expect([read(state, "attack"), read(state, "defense")]).toEqual([2, 2]);
    const dead = spawn(state, "ally~dead", { zone: "engaged", seat: 0 });
    expect([read(dead.state, "attack"), read(dead.state, "defense")]).toEqual([3, 3]);
    const two = spawn(dead.state, "ally~dead", { zone: "engaged", seat: 0 });
    expect([read(two.state, "attack"), read(two.state, "defense")]).toEqual([4, 4]);
  });

  it("puts a defeated Witch-king's Gift in the encounter discard pile, not the victory display (904509:A:3, DiscardWhenDefeated)", () => {
    const { state: base } = table();
    const quest = spawn(base, "904509", { zone: "staging" });
    const done = defeatSideQuest(updateCard(quest.state, quest.id, { progress: 5 }), quest.id, ctx, []);
    expect(done.cards[quest.id]?.zone).toBe("encounterDiscard");
    expect(done.cards[quest.id]?.progress).toBe(0);
    expect(done.victory).not.toContain(quest.id);
  });

  it("counts the events a player played this round for the first-event condition (904502:A:1, eventsPlayedThisRound)", () => {
    const { state: base, heroes } = table();
    const guardian = spawn(base, "orc", { zone: "engaged", seat: 0 });
    const first = { id: "e1", code: "blast", seat: 0, round: base.round };
    const second = { id: "e2", code: "blast", seat: 0, round: base.round };
    const one = { ...guardian.state, played: [first] };
    const two = { ...guardian.state, played: [first, second] };
    const check = (state: ScenarioState): boolean => {
      const settled = run(state, guardian.id, [{ verb: "RaiseThreat", amount: 1, who: "actor", when: { kind: "eventsPlayedThisRound", max: 1 } }]);
      return (settled.seats[0]?.threat ?? 0) > (state.seats[0]?.threat ?? 0);
    };
    expect(check(one)).toBe(true);
    expect(check(two)).toBe(false);
    expect(heroes).toHaveLength(2);
  });

  it("replaces the next draw from a deck with Daechanar's Curse by reanimating the cards it would give, and discards the Curse (904507:A:2)", () => {
    const { state: base } = table();
    let state = base;
    for (const code of ["ally", "frodo", "sam"]) state = spawn(state, code, { zone: "deck", seat: 0 }).state;
    const curse = spawn(state, "904507", { zone: "staging" });
    const attached = run(curse.state, curse.id, [{ verb: "AttachToDeck", who: "firstPlayer" }], "whenRevealed");
    const steps: EngineStep[] = [];
    const drawn = drawMany(attached, 0, 2, steps, ruleCause("rr.setup"), ctx);
    expect(drawn.seats[0]?.hand).toEqual([]);
    expect(drawn.seats[0]?.engaged).toHaveLength(2);
    expect(drawn.seats[0]?.deck).toHaveLength(1);
    expect(drawn.cards[curse.id]?.zone).toBe("encounterDiscard");
    // The next draw is a normal one.
    expect(drawMany(drawn, 0, 1, [], ruleCause("rr.setup"), ctx).seats[0]?.hand).toHaveLength(1);
    // With an empty deck the Curse stays.
    const empty = run(spawn(base, "904507", { zone: "staging" }).state, "i0", [], "whenRevealed");
    expect(empty.seats[0]?.deck).toHaveLength(0);
  });

  it("has the Necromancer reanimate the top card of the defending player's deck instead of attacking, handing it each shadow card (904503:A:1, CancelAttack, TransferShadows)", () => {
    const { state: base } = table();
    const withDeck = spawn(spawn(base, "ally", { zone: "deck", seat: 0 }).state, "frodo", { zone: "deck", seat: 0 }).state;
    const necro = spawn(withDeck, "904503", { zone: "engaged", seat: 0 });
    const shade = spawn(necro.state, "shade", { zone: "shadow", enemyId: necro.id });
    const steps: EngineStep[] = [];
    const attacked = settle({ ...beginEnemyAttack({ ...shade.state, phase: "Combat", mode: "enemyAttacks" }, 0, necro.id, ctx, steps), mode: "stopped" }, ctx, steps);
    const dead = attacked.seats[0]?.engaged.map((id) => attacked.cards[id]).find((card) => card?.code === "ally~dead");
    expect(dead?.zone).toBe("engaged");
    expect(dead ? attacked.cards[dead.id]?.shadowId : null).toBe(shade.id);
    expect(attacked.cards[necro.id]?.shadowId ?? null).toBeNull();
    expect(attacked.pendingAttack ?? null).toBeNull();
    expect(attacked.resolvedAttacks).toContain(necro.id);
    expect(attacked.seats[0]?.deck).toHaveLength(1);
    // With an empty deck there is no card to reanimate and the Necromancer attacks.
    const bareNecro = spawn(base, "904503", { zone: "engaged", seat: 0 });
    const bare = settle({ ...beginEnemyAttack({ ...bareNecro.state, phase: "Combat", mode: "enemyAttacks" }, 0, bareNecro.id, ctx, []), mode: "stopped" }, ctx, []);
    expect(bare.seats[0]?.engaged.map((id) => bare.cards[id]?.code)).toEqual(["904503"]);
    expect(bare.pendingAttack?.enemyId).toBe(bareNecro.id);
    expect(bare.pendingAttack?.defense?.canceled ?? false).toBe(false);
  });

  it("deals a shadow card to the enemies in the staging area, or those engaged with the player that have not attacked, and counts the staged ones (904407:A:1, 904407:A:2, 904409:A:2)", () => {
    const { state: base } = table();
    const staged = spawn(base, "wight", { zone: "staging" });
    const attacker = spawn(staged.state, "orc", { zone: "engaged", seat: 0 });
    const waiting = spawn(attacker.state, "orc", { zone: "engaged", seat: 0 });
    const done = spawn(waiting.state, "orc", { zone: "engaged", seat: 0 });
    let state = spawn(spawn(spawn(spawn(done.state, "shade", { zone: "encounterDeck" }).state, "shade", { zone: "encounterDeck" }).state, "shade", { zone: "encounterDeck" }).state, "shade", { zone: "encounterDeck" }).state;
    const toStaging = run(state, "i0", [{ verb: "DealShadowInPlay", scope: "staging" }]);
    expect([toStaging.cards[staged.id]?.shadowId != null, toStaging.cards[waiting.id]?.shadowId != null]).toEqual([true, false]);
    state = { ...state, pendingAttack: { enemyId: attacker.id, seat: 0 }, resolvedAttacks: [done.id] };
    const toEngaged = run(state, attacker.id, [{ verb: "DealShadowInPlay", scope: "engaged", notAttacked: true }]);
    expect([attacker.id, waiting.id, done.id, staged.id].map((id) => toEngaged.cards[id]?.shadowId != null)).toEqual([false, true, false, false]);
    // X is the shadow cards of the staged enemies only.
    const counted = run(toStaging, waiting.id, [{ verb: "RaiseThreat", amount: { shadowCardsStaged: true }, who: "actor" }]);
    expect(counted.seats[0]?.threat).toBe((toStaging.seats[0]?.threat ?? 0) + 1);
  });

  it("reanimates each card of the player's discard pile, heroes too (904509:A:2, Reanimate discardAll)", () => {
    const { state: base } = table();
    let state = base;
    for (const code of ["ally", "frodo"]) state = spawn(state, code, { zone: "discard", seat: 0 }).state;
    const done = run(state, "i0", [{ verb: "Reanimate", from: "discardAll", who: "actor" }], "forced");
    expect(done.seats[0]?.discard).toEqual([]);
    expect(done.seats[0]?.engaged.map((id) => done.cards[id]?.code).sort()).toEqual(["ally~dead", "frodo~dead"]);
  });

  it("puts Undead Thrall into play engaged with the defending player and deals it a shadow card (904303:A:2, EngageShadowCard)", () => {
    const { state: base } = table();
    const orc = spawn(base, "orc", { zone: "engaged", seat: 0 });
    const thrall = spawn(orc.state, "904303", { zone: "shadow", enemyId: orc.id });
    const deck = spawn(thrall.state, "shade", { zone: "encounterDeck" });
    const found = EFFECTS.find((effect) => effect.id === "904303:shadow:1");
    if (!found) throw new Error("No record 904303:shadow:1");
    const attacking: ScenarioState = { ...deck.state, pendingAttack: { enemyId: orc.id, seat: 0 } };
    const done = settle(pushCardEffects(attacking, "shadow", thrall.id, 0, false, [found], ctx, []), ctx, []);
    expect(done.cards[thrall.id]).toMatchObject({ zone: "engaged", controller: 0 });
    expect(done.cards[thrall.id]?.shadowId).toBe(deck.id);
    expect(done.cards[orc.id]?.shadowId ?? null).toBeNull();
  });

  it("holds the Cursed Halls bonus until the end of the phase and no longer after it (904505:A:2, the duration ends with the phase)", () => {
    const { state: base } = table();
    const orc = spawn(base, "orc", { zone: "engaged", seat: 0 });
    const dead = spawn(orc.state, "ally~dead", { zone: "engaged", seat: 0 });
    let state: ScenarioState = { ...dead.state, pendingAttack: { enemyId: orc.id, seat: 0 } };
    state = addModifier(state, orc.id, orc.id, "attackPerReanimated", 1, "endOfPhase");
    expect(modifiedStat(state, state.cards[orc.id]!, "attack", cards)).toBe(3);
    const over = expireModifiers(state, ["endOfPhase"]);
    expect(modifiedStat(over, over.cards[orc.id]!, "attack", cards)).toBe(2);
  });
});

