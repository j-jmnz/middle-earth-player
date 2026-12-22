// Rules: alep.multiple-stages, alep.west-and-east, alep.moves-west-or-east, rr.forced, rr.response, rr.shadow-effects, rr.travel, rr.in-play-and-out-of-play (data/rules/entries.json); ledger lines 502017:A:1, 502017:A:2, 502018:A:1, 502018:A:2, 502018:A:3, 502019:A:1, 502019:A:2, 502020:A:1, 502020:A:2, 502021:A:1, 502021:A:2, 502021:A:3, 502022:A:1, 502022:A:2, 502023:A:1, 502023:A:2, 502024:A:1, 502025:A:1, 502025:A:2, 502026:A:1, 502026:A:2, 502027:A:1, 502027:A:2.
// The locations of The Siege of Erebor on the game its Setup deals (lines-kit.ts): each test starts its title with the line id and runs again without the records of the line, where it must fail (lineSpec).
import { expect } from "vitest";

import { modifiedStat } from "../../../rules/core/keywords.ts";
import { flagged, type ScenarioState } from "../../../rules/core/state.ts";
import type { PlayerIntent } from "../../../rules/engine/reduce.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { finish, idOf, opening, resolveRecords, send } from "../../../../test/harness/scene-kit.ts";
import { withoutLine } from "../../../../test/harness/card-spec.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { announce, enter, event, give, patch, pickOf, play, put, quest, reveal, seatsAt, shadow, table, trigger, zoneOf, type Table } from "../../../../test/scenarios/the-siege-of-erebor/lines-kit.ts";

const damageOf = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.damage ?? 0;
const heroDamage = (state: ScenarioState): number => (state.seats[0]?.heroes ?? []).reduce((sum, id) => sum + (state.cards[id]?.damage ?? 0), 0);
const hurt = (t: Table, state: ScenarioState, code: string, amount: number) => play(t, state, idOf(state, "502006"), [{ verb: "DamageMainQuest", amount, quest: { code } }]);
const stat = (t: Table, state: ScenarioState, id: string, which: Parameters<typeof modifiedStat>[2]): number => {
  const synced = syncConstants(state, t.ctx);
  return modifiedStat(synced, synced.cards[id]!, which, t.ctx.cards);
};
const use = (t: Table, state: ScenarioState, effectId: string, payments?: PlayerIntent) => {
  const offered = trigger(t, state, effectId);
  expect(offered).toBeDefined();
  return finish(send({ state, steps: [] }, (payments ?? offered) as PlayerIntent, t.ctx), t.ctx).state;
};
const travelReveals = async (effects: Parameters<typeof table>[0], code: string) => {
  const t = await table(effects);
  const place = put(t.state, code, 2);
  const run = resolveRecords(place.state, t.ctx, code, "travel", place.id);
  expect(place.state.encounterDeck.length - run.state.encounterDeck.length).toBeGreaterThanOrEqual(1);
};

lineSpec("502017:A:1", "Travel: reveal 1 encounter card", (effects) => travelReveals(effects, "502017"));

lineSpec("502017:A:2", "Response: after it is explored as the active location it goes to the victory display and The Riverlands cannot take damage until the next round", async (effects) => {
  const t = await table(effects);
  const place = put(t.state, "502017", 2);
  const used = use(t, event(t, place.state, { trigger: "activeExplored", cardId: place.id }), "502017:response:1");
  expect(zoneOf(used, place.id)).toBe("victory");
  expect(damageOf(hurt(t, used, "502003", 2), "502003")).toBe(damageOf(used, "502003"));
});

lineSpec("502018:A:1", "Travel: reveal 1 encounter card", (effects) => travelReveals(effects, "502018"));

lineSpec("502018:A:2", "Response: after it is explored as the active location it goes to the victory display and 1 damage is healed from each main quest", async (effects) => {
  const t = await table(effects);
  const place = put(t.state, "502018", 2);
  const sore = ["502002", "502003", "502004", "502005"].reduce((state, code) => patch(state, idOf(state, code), { damage: 3 }), place.state);
  const used = use(t, event(t, sore, { trigger: "activeExplored", cardId: place.id }), "502018:response:1");
  expect(zoneOf(used, place.id)).toBe("victory");
  expect(["502002", "502003", "502004", "502005"].map((code) => damageOf(used, code))).toEqual([2, 2, 2, 2]);
});

lineSpec("502018:A:3", "Shadow: a main quest the player chooses is healed of 1 damage", async (effects) => {
  const t = await table(effects);
  const sore = patch(t.state, idOf(t.state, "502004"), { damage: 3 });
  const done = shadow(t, sore, "502018", "502012", pickOf(idOf(t.state, "502004")));
  expect(damageOf(done.state, "502004")).toBe(2);
});

lineSpec("502019:A:1", "Forced at the end of the round: 1 damage on City Walls; with 3 on it, it is discarded and Dale takes 2", async (effects) => {
  const t = await table(effects);
  const fresh = put(t.state, "502019", 1);
  const one = announce(t, fresh.state, { trigger: "endOfRound", seat: null });
  expect(one.cards[fresh.id]?.damage).toBe(1);
  expect(damageOf(one, "502004")).toBe(damageOf(t.state, "502004"));
  const worn = put(t.state, "502019", 1, { damage: 2 });
  const two = announce(t, worn.state, { trigger: "endOfRound", seat: null });
  expect(zoneOf(two, worn.id)).toBe("encounterDiscard");
  expect(damageOf(two, "502004") - damageOf(t.state, "502004")).toBe(2);
});

lineSpec("502019:A:2", "Shadow: either 1 damage on the main quest or the attacking enemy gets +2 Attack", async (effects) => {
  const t = await table(effects);
  const quest = shadow(t, t.state, "502019", "502012", pickOf("damage"));
  expect(damageOf(quest.state, "502005") - damageOf(t.state, "502005")).toBe(1);
  const base = shadow(t, t.state, "502019", "502012", pickOf("damage"));
  const attack = shadow(t, t.state, "502019", "502012", pickOf("attack"));
  expect(stat(t, attack.state, attack.enemy, "attack")).toBe(stat(t, base.state, base.enemy, "attack") + 2);
});

lineSpec("502020:A:1", "Forced at the end of the round: 1 damage on The Eastern Defenses", async (effects) => {
  const t = await table(withoutLine(effects, "502006:A:1"));
  const camp = put(t.state, "502020", 3);
  expect(damageOf(announce(t, camp.state, { trigger: "endOfRound", seat: null }), "502002") - damageOf(t.state, "502002")).toBe(1);
});

lineSpec("502020:A:2", "Response: after it is explored 2 damage is healed from The Eastern Defenses", async (effects) => {
  const t = await table(effects);
  const camp = put(patch(t.state, idOf(t.state, "502002"), { damage: 3 }), "502020", 3);
  const used = use(t, event(t, camp.state, { trigger: "locationExplored", cardId: camp.id }), "502020:response:1");
  expect(damageOf(used, "502002")).toBe(1);
});

lineSpec("502021:A:1", "When Revealed: 1 damage on The Riverlands and 1 more for each other copy in its staging area", async (effects) => {
  // The Desolation of Smaug's own Forced effect (a location entering The Riverlands' staging area) is left out.
  const t = await table(withoutLine(effects, "502023:A:1"));
  // The Setup revealed one copy to The Riverlands: the second finds one other copy there.
  const second = reveal(t, t.state, "502021");
  expect(damageOf(second.state, "502003") - damageOf(t.state, "502003")).toBe(2);
});

lineSpec("502021:A:2", "Travel: each player at this stage discards 1 card at random from their hand", async (effects) => {
  const t = await table(effects);
  const river = put(t.state, "502021", 2);
  const hand = (state: ScenarioState) => state.seats[0]?.hand.length ?? 0;
  expect(hand(resolveRecords(seatsAt(river.state, 2, 2), t.ctx, "502021", "travel", river.id).state)).toBe(hand(river.state) - 1);
  expect(hand(resolveRecords(river.state, t.ctx, "502021", "travel", river.id).state)).toBe(hand(river.state));
});

lineSpec("502021:A:3", "Shadow: 1 damage on the eastmost main quest", async (effects) => {
  const t = await table(effects);
  expect(damageOf(shadow(t, t.state, "502021", "502012").state, "502002") - damageOf(t.state, "502002")).toBe(1);
});

lineSpec("502022:A:1", "Travel: choose a main quest and deal 1 damage to it", async (effects) => {
  const t = await table(effects);
  const eaves = put(t.state, "502022", 0);
  const run = resolveRecords(eaves.state, t.ctx, "502022", "travel", eaves.id, pickOf(idOf(t.state, "502004")));
  expect(damageOf(run.state, "502004") - damageOf(t.state, "502004")).toBe(1);
});

// rr.player-elimination: a seat the game eliminated cannot answer, so the first player still in the game chooses for it.
lineSpec("502022:A:1", "Travel: the choice of an eliminated player's effect is the first living player's", async (effects) => {
  const t = await table(effects, 2);
  const eaves = put(t.state, "502022", 0);
  const gone = { ...eaves.state, firstPlayer: 1, seats: [{ ...eaves.state.seats[0]!, eliminated: true }, eaves.state.seats[1]!] as const };
  const asked: number[] = [];
  const run = resolveRecords(gone, t.ctx, "502022", "travel", eaves.id, (state) => {
    if (state.window?.kind === "choose") asked.push(state.window.seat);
    return pickOf(idOf(t.state, "502004"))(state);
  }, true, 0);
  expect([...new Set(asked)]).toEqual([1]);
  expect(damageOf(run.state, "502004") - damageOf(t.state, "502004")).toBe(1);
});

lineSpec("502022:A:2", "Forced: after it leaves play from the staging area 2 damage among the main quests, the player choosing where each goes; travel does not leave play", async (effects) => {
  const t = await table(effects);
  const eaves = put(t.state, "502022", 0);
  const gone = play(t, eaves.state, eaves.id, [{ verb: "Discard", target: { kind: "self" } }], pickOf(idOf(t.state, "502004")));
  expect(damageOf(gone, "502004") - damageOf(t.state, "502004")).toBe(2);
  // Travel moves it from the staging area to the active location, both in play: nothing is dealt (only the 1 damage of its Travel effect).
  const travelling = { ...eaves.state, ...opening("Travel") };
  const sent = finish(send({ state: travelling, steps: [] }, { type: "Travel", locationId: eaves.id }, t.ctx), t.ctx, pickOf(idOf(t.state, "502004")));
  expect(damageOf(sent.state, "502004") - damageOf(t.state, "502004")).toBe(1);
});

lineSpec("502023:A:1", "Forced: after another location enters this stage's staging area 1 damage on The Riverlands, unless a player at this stage discards an ally to cancel it", async (effects) => {
  const t = await table(effects);
  const withAlly = give(seatsAt(t.state, 2, 2), "ally1", "play");
  const kept = enter(t, withAlly.state, "502017", 2, pickOf("keep"));
  expect(damageOf(kept.state, "502003") - damageOf(t.state, "502003")).toBe(1);
  const canceled = enter(t, withAlly.state, "502017", 2, pickOf("cancel"));
  expect(zoneOf(canceled.state, withAlly.id)).toBe("discard");
  expect(damageOf(canceled.state, "502003")).toBe(damageOf(t.state, "502003"));
  // The cancel is no player card effect that cancels a When Revealed or a Shadow effect: Eastern Assault does not hear it.
  expect(damageOf(canceled.state, "502002")).toBe(damageOf(t.state, "502002"));
  // A location entering another stage is not heard; a player at another stage is not offered the cancel.
  expect(damageOf(enter(t, withAlly.state, "502017", 1).state, "502003")).toBe(damageOf(t.state, "502003"));
  const far = give(t.state, "ally1", "play");
  expect(damageOf(enter(t, far.state, "502017", 2, pickOf("cancel")).state, "502003") - damageOf(t.state, "502003")).toBe(1);
});

lineSpec("502023:A:2", "Shadow: 1 damage on the defending character or on the main quest", async (effects) => {
  const t = await table(effects);
  const defender = shadow(t, t.state, "502023", "502012", pickOf("defender"));
  expect(heroDamage(defender.state) - heroDamage(t.state)).toBe(1);
  const main = shadow(t, t.state, "502023", "502012", pickOf("quest"));
  expect(damageOf(main.state, "502005") - damageOf(t.state, "502005")).toBe(1);
});

lineSpec("502024:A:1", "Response: after it is explored 1 player at this stage may spend 1 resource to place a token on Dale that takes 1 off the next damage", async (effects) => {
  const t = await table(effects);
  const gates = put(seatsAt(t.state, 1, 1), "502024", 1);
  const hero = gates.state.seats[0]!.heroes[0]!;
  const paid = event(t, patch(gates.state, hero, { resources: 2 }), { trigger: "locationExplored", cardId: gates.id });
  const offered = trigger(t, paid, "502024:response:1");
  expect(offered).toBeDefined();
  const done = finish(send({ state: paid, steps: [] }, { ...(offered as PlayerIntent), payments: [{ heroId: hero, amount: 1 }] } as PlayerIntent, t.ctx), t.ctx).state;
  expect(done.cards[hero]?.resources).toBe(1);
  expect(done.cards[idOf(done, "502004")]?.resources).toBe(1);
  // The next damage to Dale is 1 less, and the token goes.
  const hit = hurt(t, done, "502004", 3);
  expect(damageOf(hit, "502004") - damageOf(done, "502004")).toBe(2);
  expect(hit.cards[idOf(hit, "502004")]?.resources).toBe(0);
  // A player at another stage is not offered it.
  const away = put(patch(t.state, hero, { resources: 2 }), "502024", 1);
  expect(trigger(t, event(t, away.state, { trigger: "locationExplored", cardId: away.id }), "502024:response:1")).toBeUndefined();
});

lineSpec("502025:A:1", "When Revealed: 1 damage on Dale", async (effects) => {
  const t = await table(effects);
  expect(damageOf(reveal(t, t.state, "502025").state, "502004") - damageOf(t.state, "502004")).toBe(1);
});

lineSpec("502025:A:2", "Shadow: the defending character uses its Attack instead of its Defense for this attack", async (effects) => {
  const t = await table(effects);
  const done = shadow(t, t.state, "502025", "502012");
  expect(flagged(done.state, done.hero, "defenseFromAttack")).toBe(true);
});

const attachedTo = (state: ScenarioState, id: string): string | null => (state.cards[id]?.zone === "attached" ? (state.cards[id]?.host ?? null) : null);

lineSpec("502026:A:1", "Response: when it is explored as the active location it attaches to Erebor; attached, after questing successfully at this stage each player there adds 2 resources to 1 hero", async (effects) => {
  const t = await table(effects);
  const hoard = put(t.state, "502026", 0);
  const attached = use(t, event(t, hoard.state, { trigger: "activeExplored", cardId: hoard.id }), "502026:response:1");
  expect(attachedTo(attached, hoard.id)).toBe(idOf(attached, "502005"));
  // The round goes on from the stage choice with the Treasure Hoard attached.
  const run = quest({ ...t, state: { ...attached, mode: t.state.mode, window: t.state.window, phase: t.state.phase, stack: t.state.stack } }, "502005");
  const before = run.state.seats[0]!.heroes.reduce((sum, id) => sum + (run.state.cards[id]?.resources ?? 0), 0);
  const after = finish(send(run, trigger(t, run.state, "502026:response:2") as PlayerIntent, t.ctx), t.ctx).state;
  expect(after.seats[0]!.heroes.reduce((sum, id) => sum + (after.cards[id]?.resources ?? 0), 0)).toBe(before + 2);
});

lineSpec("502026:A:2", "Shadow: add 2 resources to the pool of a hero you control", async (effects) => {
  const t = await table(effects);
  const done = shadow(t, t.state, "502026", "502012");
  expect(done.state.seats[0]!.heroes.reduce((sum, id) => sum + (done.state.cards[id]?.resources ?? 0), 0)).toBe(t.state.seats[0]!.heroes.reduce((sum, id) => sum + (t.state.cards[id]?.resources ?? 0), 0) + 2);
});

lineSpec("502027:A:1", "Response: when it is explored as the active location it attaches to Erebor; attached, in the combat phase characters at this stage get +1 Attack and +1 Defense", async (effects) => {
  const t = await table(effects);
  const armoury = put(t.state, "502027", 0);
  const attached = use(t, event(t, armoury.state, { trigger: "activeExplored", cardId: armoury.id }), "502027:response:1");
  expect(attachedTo(attached, armoury.id)).toBe(idOf(attached, "502005"));
  const hero = idOf(attached, "q1");
  const combat = { ...attached, phase: "Combat" as const };
  const there = (which: "attack" | "defense") => stat(t, combat, hero, which);
  const away = (which: "attack" | "defense") => stat(t, seatsAt(combat, 1, 1), hero, which);
  expect([there("attack") - away("attack"), there("defense") - away("defense")]).toEqual([1, 1]);
  expect(stat(t, { ...combat, phase: "Quest" as const }, hero, "attack")).toBe(away("attack"));
});

lineSpec("502027:A:2", "Shadow: 2 damage on the attacking enemy", async (effects) => {
  const t = await table(effects);
  const done = shadow(t, t.state, "502027", "502012");
  expect(done.state.cards[done.enemy]?.damage).toBe(2);
});
