import { describe, expect, it } from "vitest";

import { eliminateEmpties } from "../../core/eliminate.ts";
import { updateCard } from "../../core/state.ts";
import { moveCard, spawn } from "../../core/zones.ts";
import { syncConstants } from "../../interpret/constants.ts";
import { immuneToSource } from "../misc/guards.ts";
import type { ScenarioState } from "../../core/state.ts";
import { idOf, opened, resolveRecords, revealedTop, run, send, tableFromLayout, type LayoutTable } from "../../../../test/harness/scene-kit.ts";

// Rules: vom.smeagol-gollum (data/rules/entries.json); ledger lines 21071:A:2, 21071:A:3, 21073:A:2, 21073:A:3. The hero Sméagol (21072) flips to the enemy Gollum (21073) when Stinker (21071) finds no Gollum to attack,
// and a defeated Gollum flips back. ALeP 3.333: a player whose last hero is flipped is not eliminated.
const SMEAGOL = "21072";
const GOLLUM = "21073";
const STINKER = "21071";
const CODES = [SMEAGOL, GOLLUM, STINKER];

function table(layout: Parameters<typeof tableFromLayout>[1] = {}): LayoutTable {
  const made = tableFromLayout("passage-through-mirkwood", { phase: "Quest", heroes: [SMEAGOL], ...layout }, { extra: CODES });
  const id = idOf(made.state, SMEAGOL);
  return { ...made, state: updateCard(made.state, id, { damage: 1, resources: 2, exhausted: true }) };
}

const flipped = (made: LayoutTable): ScenarioState => revealedTop(made, STINKER);

describe("Stinker", () => {
  it("flips Sméagol to Gollum, his tokens discarded, ready and engaged with his owner, when no Gollum is in play to attack (21071:A:2)", () => {
    const made = table();
    const id = idOf(made.state, SMEAGOL);
    const state = flipped(made);
    expect(state.cards[id]).toMatchObject({ code: GOLLUM, other: SMEAGOL, zone: "engaged", controller: 0, owner: 0, damage: 0, resources: 0, exhausted: false });
    expect(state.seats[0]?.heroes).not.toContain(id);
    expect(state.seats[0]?.engaged).toContain(id);
  });

  it("ends the effects that lasted on Sméagol: the hero leaves play and Gollum enters it (vom.smeagol-gollum)", () => {
    const made = table();
    const id = idOf(made.state, SMEAGOL);
    const boosted = run(made, made.state, { verb: "ModifyStat", stat: "defense", amount: 2, until: "endOfRound", target: "self" }, { sourceId: id });
    expect(boosted.modifiers.some((modifier) => modifier.instanceId === id)).toBe(true);
    expect(flipped({ ...made, state: boosted }).modifiers.some((modifier) => modifier.instanceId === id && modifier.stat === "defense")).toBe(false);
  });

  it("records Sméagol's owner, not the player who controls him now, as Gollum's owner (rr.ownership-and-control)", () => {
    const made = table({ seats: 2 });
    const id = idOf(made.state, SMEAGOL);
    const taken = updateCard(moveCard(made.state, id, { zone: "heroes", seat: 1 }), id, { owner: 0, controller: 1 });
    expect(flipped({ ...made, state: taken }).cards[id]).toMatchObject({ code: GOLLUM, owner: 0 });
  });

  it("only surges when neither Sméagol nor Gollum is in play (21071:A:2)", () => {
    const made = table();
    const id = idOf(made.state, SMEAGOL);
    const gone = moveCard(made.state, id, { zone: "discard", seat: 0 });
    const state = revealedTop({ ...made, state: gone }, STINKER);
    expect(state.cards[id]).toMatchObject({ code: SMEAGOL, zone: "discard" });
    expect(state.pendingAttack).toBeNull();
  });

  it("makes the Gollum in play attack, and flips no hero, when he is engaged (21071:A:2)", () => {
    const made = table();
    const once = flipped(made);
    const twice = revealedTop({ ...made, state: once }, STINKER);
    const gollum = idOf(made.state, SMEAGOL);
    expect(twice.cards[gollum]?.code).toBe(GOLLUM);
    expect(twice.pendingAttack).toMatchObject({ enemyId: gollum, seat: 0, immediate: true });
  });

  it("raises the defending player's threat by 2, or by 4 with Gollum engaged with them, as a shadow (21071:A:3)", () => {
    const made = table();
    const raised = (state: ScenarioState) => (resolveRecords(state, made.ctx, STINKER, "shadow").state.seats[0]?.threat ?? 0) - (state.seats[0]?.threat ?? 0);
    expect(raised(made.state)).toBe(2);
    expect(raised(flipped(made))).toBe(4);
  });
});

describe("Gollum, the enemy side of Sméagol", () => {
  it("is immune to the effects of cards without the Gollum trait (21073:constant:1, 21073:A:1)", () => {
    const made = table({ staging: ["01096"] });
    const id = idOf(made.state, SMEAGOL);
    const state = syncConstants(flipped(made), made.ctx);
    const stinker = spawn(state, STINKER, { zone: "encounterDiscard" });
    expect(immuneToSource(stinker.state, id, idOf(state, "01096"), made.ctx)).toBe(true);
    expect(immuneToSource(stinker.state, id, stinker.id, made.ctx)).toBe(false);
  });

  it("flips back to Sméagol when defeated: exhausted, with no tokens, at his old place among his owner's heroes (21073:A:3)", () => {
    const made = table();
    const id = idOf(made.state, SMEAGOL);
    const slot = made.state.seats[0]?.heroes.indexOf(id);
    const state = run(made, flipped(made), { verb: "DamageCard", amount: 3, target: "self" }, { sourceId: id });
    expect(state.cards[id]).toMatchObject({ code: SMEAGOL, zone: "heroes", controller: 0, damage: 0, exhausted: true });
    expect(state.cards[id]?.other).toBeUndefined();
    expect(state.seats[0]?.heroes.indexOf(id)).toBe(slot);
  });

  it("stays an enemy when his owner is out of the game (21073:A:3)", () => {
    const made = table({ seats: 2, firstPlayer: 1 });
    const id = idOf(made.state, SMEAGOL);
    const out = run(made, flipped(made), { verb: "EliminatePlayer" }, { seat: 0 });
    expect(out.seats[0]?.eliminated).toBe(true);
    const state = run(made, out, { verb: "DamageCard", amount: 3, target: "self" }, { sourceId: id });
    expect(state.cards[id]?.code).toBe(GOLLUM);
    expect(state.seats[0]?.heroes).not.toContain(id);
  });

  it("keeps his owner in the game while he is their last hero (ALeP 3.333)", () => {
    const made = table();
    const id = idOf(made.state, SMEAGOL);
    let state = flipped(made);
    for (const hero of [made.hero, made.hero2]) state = moveCard(state, hero, { zone: "discard", seat: 0 });
    expect(state.seats[0]?.heroes).toEqual([]);
    expect(eliminateEmpties(state, []).seats[0]?.eliminated).toBeFalsy();
    // His undefended attack on a player with no hero deals no damage, and the game goes on.
    const attacked = revealedTop({ ...made, state }, STINKER);
    const ended = send(opened(made, attacked), { type: "Undefended" }, made.ctx).state;
    expect(ended.pendingAttack).toBeNull();
    expect(ended.seats[0]?.eliminated).toBeFalsy();
    expect(ended.lost).toBeFalsy();
    // Once he is out of play, the seat with no hero is eliminated.
    expect(eliminateEmpties(moveCard(state, id, { zone: "removed" }), []).seats[0]?.eliminated).toBe(true);
  });

  it("moves to the first player when he engages another player (21073:A:2)", () => {
    const made = table({ seats: 2, firstPlayer: 1 });
    const id = idOf(made.state, SMEAGOL);
    const state = flipped(made);
    expect(state.cards[id]).toMatchObject({ code: GOLLUM, zone: "engaged", controller: 1, owner: 0 });
  });

  it("engages the new first player when the first player he was engaged with is eliminated (21073:A:2, rr.player-elimination)", () => {
    const made = table({ seats: 2, firstPlayer: 1 });
    const id = idOf(made.state, SMEAGOL);
    const state = run(made, flipped(made), { verb: "EliminatePlayer" }, { seat: 1 });
    expect(state.seats[1]?.eliminated).toBe(true);
    expect(state.cards[id]).toMatchObject({ code: GOLLUM, zone: "engaged", controller: 0 });
  });
});
