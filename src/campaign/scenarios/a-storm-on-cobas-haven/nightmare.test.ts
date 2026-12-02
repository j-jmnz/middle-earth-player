// Rules: rr.guarded, rr.objective-cards, rr.action, rr.travel, rr.cost, rr.first-player, rr.defending-player, rr.engaged, rr.forced, rr.step-6-4-2, rr.shadow-effects, rr.attachment-cards, rr.setup, mec108.side-quests-in-play, dcce.corsair-deck, dcce.boarding,
// dcce.archery, dcce.ship-objectives, dcce.sailing-tests, faq.enemy-attacks-outside-combat (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { definePrinted } from "../../../rules/core/printed.ts";
import { expireModifiers, flagged, updateCard, type GameEvent, type ScenarioState } from "../../../rules/core/state.ts";
import { moveCard, spawn } from "../../../rules/core/zones.ts";
import { legalIntents } from "../../../rules/engine/legal.ts";
import type { PlayerIntent } from "../../../rules/engine/reduce.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { guardWith } from "../../../rules/families/objectives/guard.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { attachBlocked } from "../../../rules/interpret/restrictions.ts";
import { placeQuestProgress } from "../../../rules/quest/quest.ts";
import { fireForced } from "../../../rules/windows/triggers.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { fightEnemy, finish, idOf, opening, resolveRecords, revealFromTop, run, send, tableFromLayout, type Layout, type LayoutTable, type Run } from "../../../../test/harness/scene-kit.ts";

// The Cobas Haven Nightmare deck (9053): a test for each record whose behaviour needs a game moment, on a table built from a layout, each run again without the records of its line, where it must fail (`lineSpec`). Each title starts with its line id. The
// sea family's own tests (families/sea/nightmare-cards.test.ts, nightmare.test.ts) read the setup card's guard bar and archery, and Broken Rudder's shift.
const ID = "a-storm-on-cobas-haven";
const FLAGSHIP = "12124";
const SHIP = "110138"; // Duskbringer, a ship-objective
const EXTRA = ["905301", "905302", "905303", "905304", "905305", "905306", "905307", "905308", "905309", "905310", "12134", "12135", "12136", "12137", "12124", "12133", "11060", "11061"];

const table = (effects: readonly Effect[], layout: Layout = {}): LayoutTable => tableFromLayout(ID, layout, { effects, extra: EXTRA });
const reveal = (made: LayoutTable, code: string, pick?: (state: ScenarioState) => string): Run & { id: string } => {
  const steps: EngineStep[] = [];
  const shown = revealFromTop(made.state, made.ctx, code, steps);
  return { ...finish({ state: shown.state, steps }, made.ctx, pick), id: shown.id };
};
const announce = (made: LayoutTable, event: GameEvent, pick?: (state: ScenarioState) => string): ScenarioState => {
  const steps: EngineStep[] = [];
  return finish({ state: settle({ ...fireForced({ ...made.state, window: null }, event, made.ctx, steps), mode: "stopped" }, made.ctx, steps), steps }, made.ctx, pick).state;
};
const prefer = (id: string) => (state: ScenarioState): string => (state.window?.kind === "choose" ? (state.window.options.includes(id) ? id : (state.window.options[0] ?? "")) : "");
const engagedOf = (state: ScenarioState, code: string): string => Object.values(state.cards).find((card) => card.code === code && card.zone === "engaged")!.id;
const first = (state: ScenarioState, code: string, zone?: string) => Object.values(state.cards).find((card) => card.code === code && (zone == null || card.zone === zone));
// A table where the objective is free of encounters and the players control it.
const controlled = (made: LayoutTable): LayoutTable => ({ ...made, state: syncConstants(settle(syncConstants(made.state, made.ctx), made.ctx, []), made.ctx) });
const triggers = (made: LayoutTable, state: ScenarioState, code: string): PlayerIntent[] => legalIntents(state, made.ctx).filter((intent) => intent.type === "Trigger" && intent.cardId === idOf(state, code)) as PlayerIntent[];
const damageOn = (state: ScenarioState, ids: readonly string[]): number => ids.reduce((sum, id) => sum + state.cards[id]!.damage, 0);

// 905302 Aearlang and 905303 Docks of Dol Amroth: Guarded, controlled when free of encounters, and an Action each.
lineSpec("905302:A:1", "revealed, it is guarded by the next card of the encounter deck, both in the staging area", (effects) => {
  const { state, id } = reveal(table(effects, { deck: ["f0", "f3"] }), "905302");
  expect(state.cards[id]?.zone).toBe("staging");
  expect(first(state, "f0", "staging")).toMatchObject({ host: id, guard: true });
  expect(first(state, "f3")?.zone).toBe("encounterDeck");
});

lineSpec("905302:A:2", "guarded, the players do not control it; free of encounters, they do, and it stays in the staging area", (effects) => {
  const made = table(effects, { staging: ["905302", "f0"] });
  const tower = idOf(made.state, "905302");
  const guard = idOf(made.state, "f0");
  const guarded = settle(guardWith(made.state, guard, tower), made.ctx, []);
  const freed = settle(syncConstants(moveCard(guarded, guard, { zone: "encounterDiscard" }), made.ctx), made.ctx, []);
  expect([guarded.cards[tower]?.claimed === true, freed.cards[tower]?.claimed === true, freed.cards[tower]?.zone]).toEqual([false, true, "staging"]);
});

lineSpec("905303:A:1", "revealed, it is guarded by the next card of the encounter deck, both in the staging area", (effects) => {
  const { state, id } = reveal(table(effects, { deck: ["f0", "f3"] }), "905303");
  expect(state.cards[id]?.zone).toBe("staging");
  expect(first(state, "f0", "staging")).toMatchObject({ host: id, guard: true });
  expect(first(state, "f3")?.zone).toBe("encounterDeck");
});

lineSpec("905303:A:2", "guarded, the players do not control it; free of encounters, they do, and it stays in the staging area", (effects) => {
  const made = table(effects, { staging: ["905303", "f0"] });
  const tower = idOf(made.state, "905303");
  const guard = idOf(made.state, "f0");
  const guarded = settle(guardWith(made.state, guard, tower), made.ctx, []);
  const freed = settle(syncConstants(moveCard(guarded, guard, { zone: "encounterDiscard" }), made.ctx), made.ctx, []);
  expect([guarded.cards[tower]?.claimed === true, freed.cards[tower]?.claimed === true, freed.cards[tower]?.zone]).toEqual([false, true, "staging"]);
});

lineSpec("905302:A:3", "Action: exhaust it to ready a hero, any player may trigger it, and only while the players control it", (effects) => {
  const free = controlled(table(effects, { seats: 2, staging: ["905302"], exhaustedCards: ["dh1"] }));
  const offer = triggers(free, free.state, "905302")[0];
  expect(offer).toBeDefined();
  const done = finish(send({ state: free.state, steps: [] }, offer!, free.ctx), free.ctx).state;
  expect(done.cards[idOf(done, "905302")]?.exhausted).toBe(true);
  expect(done.cards[free.hero]?.exhausted).toBe(false);
  // Guarded, the players do not control it: no Action.
  const guarded = table(effects, { staging: ["905302", "f0"], exhaustedCards: ["dh1"] });
  const held = settle(guardWith(guarded.state, idOf(guarded.state, "f0"), idOf(guarded.state, "905302")), guarded.ctx, []);
  expect(triggers(guarded, syncConstants(held, guarded.ctx), "905302")).toHaveLength(0);
});

lineSpec("905303:A:3", "Action: exhaust it to heal 2 damage from a Ship objective, any player's", (effects) => {
  const made = controlled(table(effects, { staging: ["905303"], play: [{ code: SHIP, damage: 3 }] }));
  const offer = triggers(made, made.state, "905303")[0];
  expect(offer).toBeDefined();
  const done = finish(send({ state: made.state, steps: [] }, offer!, made.ctx), made.ctx).state;
  expect(done.cards[idOf(done, SHIP)]?.damage).toBe(1);
  expect(done.cards[idOf(done, "905303")]?.exhausted).toBe(true);
  // No damaged Ship objective: nothing to heal, no Action.
  const clean = controlled(table(effects, { staging: ["905303"], play: [SHIP] }));
  expect(triggers(clean, clean.state, "905303")).toHaveLength(0);
});

// 905304 Ramming Ship.
lineSpec("905304:A:1", "it cannot have attachments", (effects) => {
  const made = table(effects, { staging: ["905304"] });
  expect(attachBlocked(made.state, made.ctx, idOf(made.state, "905304"), "attachment")).toBe(true);
});

describe("905304:A:2 the +4 Attack lasts until the end of the round, and ends with it", () => {
  lineSpec("905304:A:2", "after it engages you it gets +4 Attack until the end of the round", (effects) => {
    const made = table(effects, { engaged: [{ code: "905304", seat: 0 }] });
    const ship = idOf(made.state, "905304");
    const attack = (state: ScenarioState): number => modifiedStat(state, state.cards[ship]!, "attack", made.ctx.cards);
    const done = announce(made, { trigger: "engaged", seat: 0, subject: ship });
    expect(attack(done)).toBe(attack(made.state) + 4);
    expect(attack(expireModifiers(done, ["endOfRound"]))).toBe(attack(made.state));
  });
});

lineSpec("905304:A:3", "Shadow: the top card of the Corsair deck enters play engaged with you and is dealt a shadow card", (effects) => {
  const fight = fightEnemy((layout: Layout) => table(effects, layout), "905304", "f0", { piles: { corsairDeck: ["11060", "11061"] }, deck: ["905304", "f0", "f0", "f0", "f0", "f0"] }, { undefended: true });
  const corsair = first(fight.run.state, "11060");
  expect(corsair?.zone).toBe("engaged");
  expect(corsair?.controller).toBe(0);
  expect(first(fight.run.state, "11061")?.zone).toBe("corsairDeck");
});

// 905305 Fang of Sahír: the engaged player chooses.
lineSpec("905305:A:1", "when it engages you, you either deal 3 damage to a Ship objective you control or it makes an immediate attack", (effects) => {
  const layout: Layout = { engaged: [{ code: "905305", seat: 0 }], play: [SHIP], deck: ["f0", "f0", "f0"] };
  const event = (made: LayoutTable): GameEvent => ({ trigger: "engaged", seat: 0, subject: idOf(made.state, "905305") });
  const made = table(effects, layout);
  const damaged = announce(made, event(made), prefer("damage"));
  expect(damaged.cards[idOf(damaged, SHIP)]?.damage).toBe(3);
  expect(damaged.window?.kind).not.toBe("defense");
  const attacked = announce(made, event(made), prefer("attack"));
  expect(attacked.window?.kind).toBe("defense");
  expect(attacked.cards[idOf(attacked, SHIP)]?.damage).toBe(0);
  // With no Ship objective of yours only the attack is offered.
  const bare = table(effects, { ...layout, play: [] });
  expect(announce(bare, event(bare), prefer("damage")).window?.kind).toBe("defense");
});

// 905306 City Under Siege: the attacking enemy, read when the shadow resolves.
lineSpec("905306:A:2", "Shadow: an attacking enemy that guards an objective returns to the staging area after the attack, one that does not stays engaged", (effects) => {
  const attack = (guarding: boolean) => fightEnemy((layout: Layout) => table(effects, layout), "905306", "f0", { staging: ["905302"], deck: ["905306", "f0", "f0", "f0"] }, {
    undefended: true,
    // An enemy that is engaged and guards an objective at once (rr.guarded): the guard mark on the engaged enemy.
    tweak: (state) => (guarding ? updateCard(state, engagedOf(state, "f0"), { host: idOf(state, "905302"), guard: true }) : state),
  });
  const guarded = attack(true);
  const after = (fight: ReturnType<typeof attack>) => Object.values(fight.run.state.cards).find((card) => card.code === "f0" && card.zone !== "encounterDeck")!;
  expect(after(guarded)).toMatchObject({ zone: "staging", guard: true });
  expect(after(attack(false)).zone).toBe("engaged");
});

// 905307 Sea-wall: each objective guarded by an encounter card counts once.
lineSpec("905307:A:1", "+2 Threat and +2 quest points for each objective guarded by an encounter card, read live", (effects) => {
  const made = table(effects, { staging: ["905307", "905302", "905303", "f0", "f3"] });
  const wall = idOf(made.state, "905307");
  const stat = (state: ScenarioState, name: "threat" | "questPoints") => modifiedStat(state, state.cards[wall]!, name, made.ctx.cards);
  const none = stat(made.state, "threat");
  const one = syncConstants(guardWith(made.state, idOf(made.state, "f0"), idOf(made.state, "905302")), made.ctx);
  expect(stat(one, "threat")).toBe(none + 2);
  expect(stat(one, "questPoints")).toBe(stat(made.state, "questPoints") + 2);
  const two = syncConstants(guardWith(one, idOf(one, "f3"), idOf(one, "905303")), made.ctx);
  expect(stat(two, "threat")).toBe(none + 4);
});

lineSpec("905307:A:2", "Shadow: the attacking enemy gets +1 Attack for each objective guarded by an encounter card until the end of the attack", (effects) => {
  const damage = (guarded: boolean): number => {
    const fight = fightEnemy((layout: Layout) => table(effects, layout), "905307", "f0", { staging: ["905302", "f3"], deck: ["905307", "f0", "f0", "f0"] }, {
      undefended: true,
      tweak: (state) => (guarded ? guardWith(state, idOf(state, "f3"), idOf(state, "905302")) : state),
    });
    return damageOn(fight.run.state, [fight.made.hero, fight.made.hero2]);
  };
  expect(damage(true)).toBe(damage(false) + 1);
});

// 905308 War-torn Waters.
lineSpec("905308:A:1", "in the staging area at the end of the quest phase it attaches to an unguarded objective in the staging area, guarding it", (effects) => {
  const end: GameEvent = { trigger: "endOfPhase", seat: null, phase: "Quest" };
  const made = table(effects, { phase: "Quest", staging: ["905308", "905302"] });
  const done = announce(made, end);
  expect(done.cards[idOf(done, "905308")]).toMatchObject({ host: idOf(done, "905302"), guard: true });
  // With no unguarded objective in the staging area it stays where it is.
  const alone = table(effects, { phase: "Quest", staging: ["905308"] });
  expect(announce(alone, end).cards[idOf(alone.state, "905308")]?.host ?? null).toBeNull();
});

lineSpec("905308:A:2", "Travel: deal 2 damage to each Ship objective to travel here", (effects) => {
  const made = table(effects, { phase: "Travel", staging: ["905308"], play: [SHIP] });
  const done = resolveRecords(made.state, made.ctx, "905308", "travel", idOf(made.state, "905308"), undefined, true).state;
  expect(done.cards[idOf(done, SHIP)]?.damage).toBe(2);
});

// 905310 Grappled!: attaches to a Ship objective, which cannot ready; the Action discards it.
lineSpec("905310:A:1", "When Revealed it attaches to a Ship objective the first player chooses, which cannot ready; Action: exhaust 3 characters to discard it", (effects) => {
  const made = table(effects, { play: [SHIP, "ally", "ally"], deck: ["f0"] });
  const { state, id } = reveal(made, "905310", prefer(idOf(made.state, SHIP)));
  expect(state.cards[id]?.host).toBe(idOf(state, SHIP));
  expect(flagged(state, idOf(state, SHIP), "cannotReady")).toBe(true);
  // A player with 3 ready characters may use the Action; with fewer none is offered.
  const open = { ...state, ...opening("Planning") };
  const offers = triggers(made, open, "905310");
  expect(offers.length).toBeGreaterThan(0);
  const done = finish(send({ state: open, steps: [] }, offers[0]!, made.ctx), made.ctx).state;
  expect(done.cards[id]?.zone).toBe("encounterDiscard");
  expect(flagged(done, idOf(done, SHIP), "cannotReady")).toBe(false);
  const tired = table(effects, { play: [SHIP], deck: ["f0"], exhaustedCards: ["dh1", "dh2"] });
  const grappled = reveal(tired, "905310", prefer(idOf(tired.state, SHIP)));
  expect(triggers(tired, { ...grappled.state, ...opening("Planning") }, "905310")).toHaveLength(0);
});

lineSpec("905310:A:2", "Shadow: if the defending character is a Ship it attaches to it, otherwise it is discarded", (effects) => {
  const attack = (enemy: string, defender: string) => fightEnemy((layout: Layout) => table(effects, layout), "905310", enemy, { play: [SHIP, "ally"], deck: ["905310", "f0", "f0", "f0"] }, { defender: (made) => idOf(made.state, defender) });
  // A Ship objective defends against a Ship enemy only (dcce.ship-objectives); another character defends against any other enemy.
  const ship = attack("905304", SHIP);
  expect(first(ship.run.state, "905310")).toMatchObject({ zone: "attached", host: idOf(ship.run.state, SHIP) });
  expect(first(attack("f0", "ally").run.state, "905310")?.zone).not.toBe("attached");
});

// 905309 Broken Rudder: a shift of the heading by another effect than a Sailing test's symbol deals no damage.
it("905309:A:1 only a Sailing test's shift on-course deals the damage: a shift by another effect deals none", () => {
  const made = table(EFFECTS, { play: [SHIP] });
  const rudder = spawn(made.state, "905309", { zone: "play", seat: 0 });
  const hosted = updateCard(rudder.state, rudder.id, { host: idOf(rudder.state, SHIP), zone: "attached" });
  const attached = syncConstants({ ...hosted, sea: { heading: "Rain", headingCard: null, routes: {} } }, made.ctx);
  const shifted = run(made, attached, { verb: "ShiftHeading", direction: "onCourse" });
  expect(shifted.sea?.heading).toBe("Cloud");
  expect(shifted.cards[idOf(shifted, SHIP)]?.damage).toBe(0);
});

// 905301:A:4: a side quest chosen as the current quest takes no more than the cap either.
lineSpec("905301:A:4", "a side quest that is the current quest takes no more than 5 progress each round while a player is engaged with Raider Flagship", (effects) => {
  const placed = (engagedFlagship: boolean): number => {
    const made = table(effects, { engaged: engagedFlagship ? [FLAGSHIP] : ["f0"], nightmare: "905301" });
    made.cards.set("sq", definePrinted({ code: "sq", name: "sq", type: "encounter-side-quest", questPoints: 20 }));
    const spawned = spawn({ ...made.state, sideQuests: true }, "sq", { zone: "staging" });
    const current = syncConstants({ ...spawned.state, modifiers: [...spawned.state.modifiers, { instanceId: spawned.id, sourceId: spawned.id, stat: "currentQuest", amount: 1, until: "endOfGame" }] }, made.ctx);
    const done = placeQuestProgress(placeQuestProgress(current, 4, made.cards, [], () => false), 4, made.cards, [], () => false);
    return done.cards[spawned.id]!.progress;
  };
  expect(placed(true)).toBe(5);
  expect(placed(false)).toBe(8);
});

// 905301:A:2: the pool of the random Setup search is all 6 Dol Amroth objectives, the 2 Nightmare ones included.
lineSpec("905301:A:2", "the random pick is among all 6 Dol Amroth objectives, the 2 Nightmare ones included, and one is put into play", (effects) => {
  const pool = ["12134", "12135", "12136", "12137", "905302", "905303"];
  const search: Effect = { id: "t:setup:1", cardCode: "t", lines: [], timing: "setup", instructions: [{ verb: "SearchMove", type: "objective", trait: "Dol Amroth", to: "staging" }] };
  const picked = new Set<string>();
  let asked = 0;
  for (let seed = 1; seed <= 24; seed += 1) {
    const made = table(effects, { seed, deck: pool, nightmare: "905301" });
    made.cards.set("t", definePrinted({ code: "t", name: "t", type: "quest" }));
    const ctx = { ...made.ctx, effects: [...made.ctx.effects, search] };
    const prepared = resolveRecords(made.state, ctx, "905301", "setup", idOf(made.state, "905301"), undefined, true).state;
    const done = resolveRecords(prepared, ctx, "t", "setup", undefined, (state) => { asked += 1; return state.window?.kind === "choose" ? (state.window.options[0] ?? "") : ""; }, true).state;
    const taken = done.staging.filter((id) => pool.includes(done.cards[id]?.code ?? ""));
    expect(taken).toHaveLength(1);
    picked.add(done.cards[taken[0]!]?.code ?? "");
  }
  expect(asked).toBe(0);
  expect(picked.has("905302") && picked.has("905303")).toBe(true);
  expect(picked.size).toBeGreaterThan(2);
});
