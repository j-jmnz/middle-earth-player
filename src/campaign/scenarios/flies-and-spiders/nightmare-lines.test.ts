// Rules: hob.venom-poison, hob.unconscious-characters, hob.staging-area-creating, rr.setup, rr.forced, rr.shadow-effects, rr.defending-player, rr.travel, rr.effects, rr.cannot, rr.blank, rr.attachment-cards, rr.reveal, faq.additional-attacks, faq.lasting-effects (data/rules/entries.json).
// The Flies and Spiders Nightmare deck (905801 to 905808), each test from the printed line (data/printed/nightmare.json) on a table built from data/ by the layout kit, and run again without the records of its line (`lineSpec`).
// The setup card, Attercop's Venom and Spider Bite's attached Forced effects need poison, an unconscious character or a second staging area, which a card-spec row cannot place.
import { describe, expect } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { flagged, updateCard, type GameEvent, type ScenarioState } from "../../../rules/core/state.ts";
import { flightAttackBarred } from "../../../rules/families/attack/flight.ts";
import { givePoison, makeUnconscious, poisonOf } from "../../../rules/families/poison/poison.ts";
import { stagingOf } from "../../../rules/families/breaking/areas.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { fightEnemy, finish, idOf, legalTargets, resolveRecords, send, start } from "../../../../test/harness/scene-kit.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { atDefense, fire, placeIn, revealTo, spiderTable, splitTable } from "../../../../test/scenarios/flies-and-spiders/scene.ts";

const on = (effects: readonly Effect[], layout: Parameters<typeof spiderTable>[0] = {}) => spiderTable(layout, { effects });
type Table = ReturnType<typeof on>;
const synced = (t: { ctx: Table["ctx"] }, state: ScenarioState) => syncConstants(state, t.ctx);
const poisoned = (t: Table, n: number, id = t.hero) => synced(t, givePoison(t.state, id, n, t.ctx, []));
const stat = (t: { ctx: Table["ctx"] }, state: ScenarioState, id: string, which: Parameters<typeof modifiedStat>[2]) => modifiedStat(state, state.cards[id]!, which, t.ctx.cards);
const total = (state: ScenarioState) => state.seats.reduce((sum, seat) => sum + seat.heroes.reduce((inner, id) => inner + poisonOf(state, id), 0), 0);
const emptyDeck = (state: ScenarioState, seat: number): ScenarioState => ({ ...state, seats: state.seats.map((one, index) => (index === seat ? { ...one, deck: [] } : one)) as unknown as ScenarioState["seats"] });
const venomFight = (effects: readonly Effect[], enemy: string, options: { undefended?: boolean } = {}) => fightEnemy((layout) => on(effects, layout), "f0", enemy, { seats: 1 as const }, options);
// The location is the active location of the player `seat` (the pattern of split.test.ts).
const activeFor = (t: Table, state: ScenarioState, id: string, seat: number): ScenarioState =>
  syncConstants({ ...state, seats: state.seats.map((one, index) => (index === seat ? { ...one, active: id } : one)) as unknown as ScenarioState["seats"], cards: { ...state.cards, [id]: { ...state.cards[id]!, zone: "activeLocation" } } }, t.ctx);
const travelTargets = (t: Table, state: ScenarioState, seat = 0) => legalTargets({ ...state, phase: "Travel", mode: "travel", window: { kind: "travel" }, activeSeat: seat }, { type: "Travel" }, t.ctx);

// ---- 905801 Flies and Spiders Nightmare ----
lineSpec("905801:A:2", "Setup: each player gives 1 poison to a hero he controls, one player and one hero each", (effects) => {
  const t = on(effects, { seats: 2 });
  const out = resolveRecords(t.state, t.ctx, "905801", "setup").state;
  expect(out.seats[0]?.heroes.reduce((sum, id) => sum + poisonOf(out, id), 0), "the first player's heroes").toBe(1);
  expect(poisonOf(out, t.seat1Hero ?? ""), "the second player's hero").toBe(1);
});
lineSpec("905801:A:2", "Setup: an unconscious hero is not given poison, and a player whose deck is empty gives none", (effects) => {
  const t = on(effects, { seats: 2 });
  const down = makeUnconscious(t.state, t.hero, t.ctx, []);
  const out = resolveRecords(down, t.ctx, "905801", "setup").state;
  expect(poisonOf(out, t.hero), "the unconscious hero").toBe(0);
  expect(poisonOf(out, t.hero2), "the other hero takes it").toBe(1);
  const bare = resolveRecords(emptyDeck(t.state, 1), t.ctx, "905801", "setup").state;
  expect(poisonOf(bare, t.seat1Hero ?? ""), "no deck card to give").toBe(0);
  expect(total(bare), "the first player still gives 1").toBe(1);
});

// ---- 905802 Attercop ----
lineSpec("905802:A:1", "Venom: the damage Attercop deals to a defending character gives it 1 poison", (effects) => {
  const out = venomFight(effects, "905802");
  expect(out.run.state.cards[out.made.hero]?.damage, "6 Attack against 2 Defense").toBe(4);
  expect(poisonOf(out.run.state, out.made.hero)).toBe(1);
});
lineSpec("905802:A:2", "Attercop gets -1 engagement cost for each poison in play, counted as it changes, to 0 at the least", (effects) => {
  const t = on(effects, { seats: 2, staging: ["905802"] });
  const id = idOf(t.state, "905802");
  expect(stat(t, t.state, id, "engagementCost"), "printed").toBe(35);
  const two = synced(t, givePoison(givePoison(t.state, t.hero, 1, t.ctx, []), t.seat1Hero, 1, t.ctx, []));
  expect(stat(t, two, id, "engagementCost"), "1 poison on a hero of each player").toBe(33);
  expect(stat(t, synced(t, makeUnconscious(two, t.hero, t.ctx, [])), id, "engagementCost"), "an unconscious hero holds none").toBe(34);
  const many = [t.hero, t.hero2].reduce((acc, hero) => givePoison(acc, hero, 5, t.ctx, []), t.state);
  expect(stat(t, synced(t, many), id, "engagementCost"), "10 poison").toBe(25);
});
lineSpec("905802:A:3", "a character with poison cannot be declared as an attacker or a defender against Attercop, a clean one can", (effects) => {
  const t = on(effects, { seats: 1, phase: "Encounter", engaged: [{ code: "905802", seat: 0 }], deck: ["f0", "f0"] });
  const enemy = idOf(t.state, "905802");
  const sick = poisoned(t, 1);
  expect(flightAttackBarred(sick, enemy, t.hero, t.ctx.cards), "the poisoned hero as an attacker").toBe(true);
  expect(flightAttackBarred(sick, enemy, t.hero2, t.ctx.cards), "a clean hero as an attacker").toBe(false);
  const open = atDefense({ state: sick, ctx: t.ctx });
  const defenders = legalTargets(open, { type: "DeclareDefender" }, t.ctx);
  expect(defenders, "the poisoned hero cannot defend").not.toContain(t.hero);
  expect(defenders, "a clean hero can").toContain(t.hero2);
});

// ---- 905803 Venomous Spider ----
lineSpec("905803:A:1", "Venom: an undefended attack that deals damage gives the hero it lands on 1 poison", (effects) => {
  const out = venomFight(effects, "905803", { undefended: true });
  expect(out.run.state.cards[out.made.hero]?.damage, "4 undefended damage").toBe(4);
  expect(total(out.run.state)).toBe(1);
});
lineSpec("905803:A:2", "Forced: the character declared as a defender against it gets 1 poison, 2 in all with the Venom of the damage", (effects) => {
  const out = venomFight(effects, "905803");
  expect(out.run.state.cards[out.made.hero]?.damage, "4 Attack against 2 Defense").toBe(2);
  expect(poisonOf(out.run.state, out.made.hero), "1 for the declaration, 1 for the damage").toBe(2);
  expect(poisonOf(out.run.state, out.made.hero2), "another character").toBe(0);
});
lineSpec("905803:A:2", "an undefended attack declares no defender, so the Forced effect gives no poison of its own", (effects) => {
  const out = venomFight(effects, "905803", { undefended: true });
  expect(total(out.run.state), "only the Venom poison").toBe(1);
  const clean = fightEnemy((layout) => on(effects, layout), "f0", "905803", { seats: 1 as const }, { tweak: (state, made) => updateCard(state, made.hero, { damage: 0 }) });
  expect(poisonOf(clean.run.state, clean.made.hero)).toBe(2);
});
lineSpec("905803:A:3", "Shadow: the defending character gets 2 poison, and an undefended attack has no defending character to give it to", (effects) => {
  const out = fightEnemy((layout) => on(effects, layout), "905803", "f0", { seats: 1 as const });
  expect(poisonOf(out.run.state, out.made.hero), "the defender").toBe(2);
  expect(total(out.run.state), "no other character").toBe(2);
  const bare = fightEnemy((layout) => on(effects, layout), "905803", "f0", { seats: 1 as const }, { undefended: true });
  expect(total(bare.run.state), "no defender, no poison").toBe(0);
});

// ---- 905804 Dark Colony ----
lineSpec("905804:A:1", "while Dark Colony is the active location a poisoned character cannot ready, a clean one can, and it does nothing in the staging area", (effects) => {
  const t = on(effects, { seats: 1, active: "905804" });
  const sick = poisoned(t, 1);
  expect(flagged(sick, t.hero, "cannotReady"), "poisoned").toBe(true);
  expect(flagged(sick, t.hero2, "cannotReady"), "clean").toBe(false);
  const staged = on(effects, { seats: 1, staging: ["905804"], active: "905806" });
  expect(flagged(synced(staged, givePoison(staged.state, staged.hero, 1, staged.ctx, [])), staged.hero, "cannotReady"), "in the staging area").toBe(false);
});
lineSpec("905804:A:1", "with separate staging areas it holds for the poisoned characters of the players at that active location only", (effects) => {
  const { t, state } = splitTable(effects);
  const colony = placeIn(state, "905804", 1);
  const active = activeFor(t, colony.state, colony.id, 1);
  const sick = synced(t, givePoison(givePoison(active, t.hero, 1, t.ctx, []), t.seat1Hero, 1, t.ctx, []));
  // The stages 3 and 4 hold their own cannotReady, so the card's own modifier is the one read.
  const own = (id: string) => sick.modifiers.some((modifier) => modifier.instanceId === id && modifier.stat === "cannotReady" && modifier.origin === "905804:constant:1");
  expect(own(t.seat1Hero ?? ""), "the poisoned hero of the area of the location").toBe(true);
  expect(own(t.hero), "the poisoned hero of the other area").toBe(false);
});
lineSpec("905804:A:2", "Travel: a player of the area gives 1 poison to a hero he controls to travel here", (effects) => {
  const t = on(effects, { seats: 1, phase: "Travel", staging: ["905804"], engaged: [{ code: "f0", seat: 0 }] });
  const colony = idOf(t.state, "905804");
  expect(travelTargets(t, t.state), "a conscious hero with a deck card pays").toContain(colony);
  const gone = finish(send(start(t.state), { type: "Travel", locationId: colony }, t.ctx), t.ctx).state;
  expect(gone.activeLocation, "the players travel").toBe(colony);
  expect(total(gone), "1 poison").toBe(1);
});
lineSpec("905804:A:2", "Travel: with no hero that can take poison, or an empty deck, the players cannot travel here", (effects) => {
  const t = on(effects, { seats: 1, phase: "Travel", staging: ["905804"], engaged: [{ code: "f0", seat: 0 }] });
  const colony = idOf(t.state, "905804");
  const down = makeUnconscious(makeUnconscious(t.state, t.hero, t.ctx, []), t.hero2, t.ctx, []);
  expect(travelTargets(t, down), "every hero unconscious").not.toContain(colony);
  expect(travelTargets(t, emptyDeck(t.state, 0)), "no deck card for the poison").not.toContain(colony);
});
lineSpec("905804:A:2", "Travel: the player who pays is one with a conscious hero, never one whose heroes are all unconscious", (effects) => {
  const t = on(effects, { seats: 2, phase: "Travel", staging: ["905804"], engaged: [{ code: "f0", seat: 0 }] });
  const colony = idOf(t.state, "905804");
  const down = makeUnconscious(makeUnconscious(t.state, t.hero, t.ctx, []), t.hero2, t.ctx, []);
  expect(travelTargets(t, down), "the second player can pay").toContain(colony);
  const gone = finish(send(start(down), { type: "Travel", locationId: colony }, t.ctx), t.ctx).state;
  expect(gone.activeLocation, "the players travel").toBe(colony);
  expect(poisonOf(gone, t.seat1Hero ?? ""), "the second player's hero takes it").toBe(1);
  expect(total(gone), "nobody else does").toBe(1);
});

// ---- 905805 Mirkwood Path ----
lineSpec("905805:A:1", "Mirkwood Path has a Threat equal to the poison in play, counted as it changes", (effects) => {
  const t = on(effects, { seats: 2, staging: ["905805"] });
  const id = idOf(t.state, "905805");
  expect(stat(t, t.state, id, "threat"), "no poison").toBe(0);
  const three = synced(t, givePoison(givePoison(t.state, t.hero, 2, t.ctx, []), t.seat1Hero, 1, t.ctx, []));
  expect(stat(t, three, id, "threat"), "3 poison on the heroes of both players").toBe(3);
});
const explored = (id: string): GameEvent => ({ trigger: "leftPlay", seat: 0, cardId: id, explored: true }) as GameEvent;
lineSpec("905805:A:2", "Forced: when it is explored the first player makes 1 hero that is not unconscious unconscious", (effects) => {
  const t = on(effects, { seats: 1, active: "905805" });
  const out = fire(t.ctx, t.state, explored(idOf(t.state, "905805")));
  const down = [t.hero, t.hero2].filter((id) => out.cards[id]?.unconscious === true);
  expect(down.length, "exactly one hero").toBe(1);
  const one = makeUnconscious(t.state, t.hero, t.ctx, []);
  const next = fire(t.ctx, one, explored(idOf(one, "905805")));
  expect(next.cards[t.hero2]?.unconscious, "the hero that was awake").toBe(true);
});
lineSpec("905805:A:2", "Forced: nothing happens when it leaves play unexplored, or when every hero is unconscious already", (effects) => {
  const t = on(effects, { seats: 1, active: "905805" });
  const id = idOf(t.state, "905805");
  expect([t.hero, t.hero2].filter((hero) => fire(t.ctx, t.state, explored(id)).cards[hero]?.unconscious === true).length, "explored, for contrast").toBe(1);
  const unexplored = fire(t.ctx, t.state, { trigger: "leftPlay", seat: 0, cardId: id, explored: false } as GameEvent);
  expect([t.hero, t.hero2].filter((hero) => unexplored.cards[hero]?.unconscious === true).length, "unexplored").toBe(0);
  const down = makeUnconscious(makeUnconscious(t.state, t.hero, t.ctx, []), t.hero2, t.ctx, []);
  expect(fire(t.ctx, down, explored(id)).cards[t.hero]?.unconscious, "no hero left to make unconscious").toBe(true);
});
lineSpec("905805:A:3", "Shadow: the attacking enemy gets +1 Attack for each poisoned character the defending player controls", (effects) => {
  const tweak = (state: ScenarioState, made: { ctx: Table["ctx"]; hero: string; hero2: string }) => synced(made, givePoison(givePoison(state, made.hero, 1, made.ctx, []), made.hero2, 2, made.ctx, []));
  const out = fightEnemy((layout) => on(effects, layout), "905805", "f0", { seats: 1 as const }, { tweak });
  // 1 Attack against 2 Defense deals nothing; +1 for each of the 2 poisoned characters (3 poison in all) makes 3 Attack, 1 damage.
  expect(out.run.state.cards[out.made.hero]?.damage, "2 poisoned characters, not 3 poison").toBe(1);
});

// ---- 905806 Patch of Midnight ----
lineSpec("905806:A:1", "while it is the active location the text box of a poisoned character is blank, and Traits stay", (effects) => {
  const t = on(effects, { seats: 1, active: "905806" });
  const sick = poisoned(t, 1);
  expect(flagged(sick, t.hero, "blankText"), "poisoned").toBe(true);
  expect(flagged(sick, t.hero2, "blankText"), "clean").toBe(false);
  const staged = on(effects, { seats: 1, staging: ["905806"], active: "905804" });
  expect(flagged(synced(staged, givePoison(staged.state, staged.hero, 1, staged.ctx, [])), staged.hero, "blankText"), "in the staging area").toBe(false);
});
lineSpec("905806:A:1", "with separate staging areas only the poisoned characters of the players at that active location are blanked", (effects) => {
  const { t, state } = splitTable(effects);
  const patch = placeIn(state, "905806", 1);
  const active = activeFor(t, patch.state, patch.id, 1);
  const sick = synced(t, givePoison(givePoison(active, t.hero, 1, t.ctx, []), t.seat1Hero, 1, t.ctx, []));
  expect(flagged(sick, t.seat1Hero ?? "", "blankText"), "the area of the location").toBe(true);
  expect(flagged(sick, t.hero, "blankText"), "the other area").toBe(false);
});
lineSpec("905806:A:2", "Shadow: the defending player raises his threat by 1 for each poisoned character he controls", (effects) => {
  const tweak = (state: ScenarioState, made: { ctx: Table["ctx"]; hero: string; hero2: string }) => synced(made, givePoison(givePoison(state, made.hero, 1, made.ctx, []), made.hero2, 2, made.ctx, []));
  const out = fightEnemy((layout) => on(effects, layout), "905806", "f0", { seats: 1 as const }, { tweak });
  const base = fightEnemy((layout) => on(effects, layout), "f0", "f0", { seats: 1 as const }, { tweak });
  expect(out.run.state.seats[0]!.threat - base.run.state.seats[0]!.threat, "2 poisoned characters").toBe(2);
});

// ---- 905807 A Horrible Battle ----
// The options of the choice each player gets, and the state once `take` is the option each player takes.
const battle = (effects: readonly Effect[], prepare: (t: Table) => ScenarioState, take: string, seats: 1 | 2 = 1) => {
  const t = on(effects, { seats, deck: ["f0", "f0", "f0"] });
  const offered: string[][] = [];
  const out = resolveRecords(prepare(t), t.ctx, "905807", "whenRevealed", undefined, (state) => {
    offered.push([...((state.window as { options?: string[] } | null)?.options ?? [])]);
    return take;
  }).state;
  return { t, offered, out };
};
lineSpec("905807:A:1", "When Revealed: a player who can give every hero 1 poison chooses between that and revealing an encounter card", (effects) => {
  const poison = battle(effects, (t) => t.state, "poison");
  expect(poison.offered[0], "both options").toEqual(expect.arrayContaining(["poison", "reveal"]));
  expect(poison.out.seats[0]?.heroes.map((hero) => poisonOf(poison.out, hero)), "each hero 1 poison").toEqual([1, 1]);
  const reveal = battle(effects, (t) => t.state, "reveal");
  expect(total(reveal.out), "no poison when he reveals").toBe(0);
  expect(reveal.out.encounterDeck.length, "an encounter card was revealed").toBe(2);
});
lineSpec("905807:A:1", "When Revealed: a player with an unconscious hero or too few deck cards must reveal, and each player chooses in turn", (effects) => {
  const down = battle(effects, (t) => makeUnconscious(t.state, t.hero, t.ctx, []), "poison");
  expect(down.offered, "no choice is left to make").toEqual([]);
  expect(total(down.out), "so nobody is poisoned").toBe(0);
  expect(down.out.encounterDeck.length, "he reveals").toBe(2);
  const short = battle(effects, (t) => ({ ...t.state, seats: t.state.seats.map((one) => ({ ...one, deck: one.deck.slice(0, 1) })) as unknown as ScenarioState["seats"] }), "poison");
  expect(short.offered, "1 deck card for 2 heroes: no choice").toEqual([]);
  expect(total(short.out), "no poison given").toBe(0);
  const two = battle(effects, (t) => t.state, "poison", 2);
  expect(two.offered.length, "one choice for each player").toBe(2);
  expect(total(two.out), "3 heroes in all").toBe(3);
});
lineSpec("905807:A:2", "Shadow: the attacking enemy makes an additional attack against the defending player after this one", (effects) => {
  const attacks = (run: { steps: readonly { kind: string; side?: string }[] }) => run.steps.filter((step) => step.kind === "attack" && step.side === "enemy").length;
  const out = fightEnemy((layout) => on(effects, layout), "905807", "f0", { seats: 1 as const });
  const base = fightEnemy((layout) => on(effects, layout), "f0", "f0", { seats: 1 as const });
  expect(attacks(out.run), "one more attack than with a plain shadow card").toBe(attacks(base.run) + 1);
});

// ---- 905808 Spider Bite ----
describe("905808:A:2 Spider Bite: Limit 1 per hero, a second one goes to another hero, it poisons its host again at the end of the refresh phase and ends when the host is unconscious", () => {
const bitten = (effects: readonly Effect[], layout: Parameters<typeof spiderTable>[0] = {}) => {
  const t = on(effects, { seats: 1, deck: ["f0", "f0"], ...layout });
  const run = revealTo(t.ctx, t.state, "905808", 0);
  return { t, state: run, id: Object.values(run.cards).find((card) => card.code === "905808")?.id ?? "" };
};
lineSpec("905808:A:2", "When Revealed: the first player attaches it to a hero that is not unconscious and has no Spider Bite; with none it is discarded", (effects) => {
  const out = bitten(effects);
  expect(out.state.cards[out.id]?.zone, "attached").toBe("attached");
  expect([out.t.hero, out.t.hero2].filter((hero) => (out.state.cards[hero]?.attachments ?? []).includes(out.id)).length, "to one hero").toBe(1);
  const t = on(effects, { seats: 1, deck: ["f0", "f0"] });
  const none = makeUnconscious(makeUnconscious(t.state, t.hero, t.ctx, []), t.hero2, t.ctx, []);
  const state = revealTo(t.ctx, none, "905808", 0);
  const bite = Object.values(state.cards).find((card) => card.code === "905808")?.id ?? "";
  expect(out.state.cards[out.id]?.zone, "a hero to bite").toBe("attached");
  expect(state.cards[bite]?.zone, "no hero to bite").toBe("encounterDiscard");
});
lineSpec("905808:A:2", "it counts as a Condition attachment, Limit 1 per hero: a hero that has one is not chosen again", (effects) => {
  const first = bitten(effects);
  const host = [first.t.hero, first.t.hero2].find((hero) => (first.state.cards[hero]?.attachments ?? []).includes(first.id)) ?? "";
  expect(host).not.toBe("");
  const other = [first.t.hero, first.t.hero2].find((hero) => hero !== host) ?? "";
  const second = revealTo(first.t.ctx, first.state, "905808", 0);
  const added = Object.values(second.cards).filter((card) => card.code === "905808").map((card) => card.id).find((id) => id !== first.id) ?? "";
  expect((second.cards[other]?.attachments ?? []).includes(added), "the second one goes to the other hero").toBe(true);
});
lineSpec("905808:A:2", "at the end of the refresh phase the hero it is attached to gets 1 poison", (effects) => {
  const out = bitten(effects);
  const host = [out.t.hero, out.t.hero2].find((hero) => (out.state.cards[hero]?.attachments ?? []).includes(out.id)) ?? "";
  expect(total(out.state), "no poison yet").toBe(0);
  const done = fire(out.t.ctx, out.state, { trigger: "endOfPhase", seat: null, phase: "Refresh" } as GameEvent);
  expect(poisonOf(done, host), "the hero it bites").toBe(1);
  expect(total(done), "no other hero").toBe(1);
  expect(total(fire(out.t.ctx, out.state, { trigger: "endOfPhase", seat: null, phase: "Combat" } as GameEvent)), "not at the end of another phase").toBe(0);
});
lineSpec("905808:A:2", "it is discarded when the hero it is attached to becomes unconscious", (effects) => {
  const out = bitten(effects);
  const host = [out.t.hero, out.t.hero2].find((hero) => (out.state.cards[hero]?.attachments ?? []).includes(out.id)) ?? "";
  expect(out.state.cards[out.id]?.zone, "attached before").toBe("attached");
  const down = fire(out.t.ctx, makeUnconscious(out.state, host, out.t.ctx, []), { trigger: "becameUnconscious", seat: 0, cardId: host } as GameEvent);
  expect(down.cards[out.id]?.zone).toBe("encounterDiscard");
  expect(stagingOf(down, 0)).not.toContain(out.id);
});
});
