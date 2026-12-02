// Rules: dcce.island-map, dcce.exploration, dcce.uncharted, dcce.ship-objectives, rr.step-6-4-3, rr.shadow-effects, rr.play-and-put-into-play, rr.drawing-cards, rr.lasting-effects, rr.cannot, rr.effects, rr.attachment-cards, rr.action, faq.additional-attacks (data/rules/entries.json).
// The Temple of the Deceived Nightmare deck (9051) on the scenario's scene of plain-number heroes (test/scenarios/temple-of-the-deceived/scene.ts), on the Island Map of six columns: a test for each record, titled with its
// printed line, run again without the records of the line (it must fail). Lines: 905102:A:1, 905102:B:2, 905102:B:3, 905102:B:4, 905103:B:2, 905103:B:3, 905103:B:4, 905104:A:1, 905104:A:2, 905104:B:2, 905104:B:3, 905104:B:4,
// 905105:A:1, 905105:A:2, 905106:A:2, 905106:A:3, 905108:A:1, 905108:A:2, 905109:A:2. The map layout is in src/campaign/nightmare-temple-map.test.ts (905101:A:2).
import { beforeAll, describe, expect } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { flagged, updateCard, type ScenarioState } from "../../../rules/core/state.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { setActive } from "../../../rules/families/island/map.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { spawn } from "../../../rules/core/zones.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { loadPrinted } from "../../../../test/harness/catalog.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { opening, revealFromTop } from "../../../../test/harness/scene-kit.ts";
import { CODES, finish, idOf, idsOf, legalIntents, legalTargets, loadTempleWorld, send, start, templeFight, templeTable, type TempleLayout, type TempleTable, type TempleWorld } from "../../../../test/scenarios/temple-of-the-deceived/scene.ts";

// Power in the Earth (Core Set): "Attach to a location." A player card attachment.
const POWER = "01056";

let world: TempleWorld;

beforeAll(async () => {
  world = await loadTempleWorld();
  for (const [code, card] of await loadPrinted([POWER])) world.cards.set(code, card);
});

// The Island Map of six columns, row by row: the Lost Islands faceup (the first three columns), the Edge of the Temple locations and the Temple locations (a "?" lies Uncharted side up).
const MAP: readonly string[] = [
  "12072", "12073", "12074", "?905102", "?905103", "?12068",
  "12073", "11074", "12072", "?905103", "?905104", "?12069",
  "12074", "11072", "11073", "?905104", "?905102", "?12069",
];
const EDGE = ["905102", "905103", "905104"] as const;
// The map with the Edge of the Temple location `code` Uncharted side up at index 3, beside the active location at index 2.
const mapWith = (code: string): readonly string[] => MAP.map((cell, at) => (at === 3 ? `?${code}` : cell));
// The lines a check leaves out: those of the records `lineSpec` took away.
const without = (effects: readonly Effect[], line: string): readonly string[] => (effects === EFFECTS ? [] : [line]);
const make = (effects: readonly Effect[], line: string, layout: TempleLayout = {}) => templeTable(world, { map: MAP, at: 2, hand: ["filler"], ...layout, without: without(effects, line) });
const card = (state: ScenarioState, code: string, at = 0) => state.cards[idsOf(state, code)[at] ?? ""];
const travelTo = (made: TempleTable, index: number): ScenarioState => finish(send(start(made.state), { type: "Travel", locationId: made.cells[index] ?? "" }, made.ctx), made.ctx).state;
// The active location (index 2) is full, so the players may travel to the Edge of the Temple location at index 3 beside it.
const FULL: TempleLayout = { phase: "Travel", cellProgress: [[2, 20]] };
const offers = (state: ScenarioState, made: TempleTable, effectId: string): boolean => legalIntents(state, made.ctx).some((intent) => intent.type === "Trigger" && intent.effectId === effectId);

for (const code of EDGE) {
  const line = (side: string) => `${code}:B:${side}`;
  lineSpec(line("2"), "an Edge of the Temple location on its Uncharted side cannot have player card attachments: Power in the Earth goes on a faceup location in the staging area, not on it", (effects) => {
    const made = make(effects, line("2"), { map: mapWith(code), phase: "Planning", hand: [POWER] });
    const targets = legalTargets(made.state, { type: "PlayCard", cardId: idOf(made.state, POWER) }, made.ctx);
    // Cells 1 and 8 are faceup Lost Islands in the staging area beside the active location (cell 2); cell 3 is the Edge of the Temple location.
    expect(made.state.cards[made.cells[3] ?? ""]).toMatchObject({ zone: "staging", face: "B" });
    expect(targets).toContain(made.cells[1]);
    expect(targets).not.toContain(made.cells[3]);
  });

  lineSpec(line("3"), "Forced: after the Edge of the Temple location becomes the active location it flips over, and the progress on it is gone", (effects) => {
    const made = make(effects, line("3"), { ...FULL, map: mapWith(code), cellProgress: [[2, 20], [3, 2]] });
    const state = travelTo(made, 3);
    expect(state.activeLocation).toBe(made.cells[3]);
    expect([state.cards[made.cells[3] ?? ""]?.face, state.cards[made.cells[3] ?? ""]?.progress]).toEqual(["A", 0]);
  });

  lineSpec(line("4"), "Action: remove 8 progress from the Edge of the Temple location to look at its facedown side, which stays facedown; not offered with 7 progress", (effects) => {
    const looked = (progress: number) => {
      const made = make(effects, line("4"), { map: mapWith(code), phase: "Planning", cellProgress: [[3, progress]] });
      const cell = made.cells[3] ?? "";
      if (!offers(made.state, made, `${code}:action:1`)) return { offered: false };
      const run = send(start(made.state), { type: "Trigger", cardId: cell, effectId: `${code}:action:1` }, made.ctx);
      return { offered: true, window: run.state.window, progress: run.state.cards[cell]?.progress, face: run.state.cards[cell]?.face, cell };
    };
    const nine = looked(9);
    expect(nine).toMatchObject({ offered: true, window: { kind: "look", cardIds: [nine.cell] }, progress: 1, face: "B" });
    expect(looked(7)).toEqual({ offered: false });
  });
}

lineSpec("905102:A:1", "Forced: when Desecrated Ruins is flipped over while active, all resources leave each hero and each objective ally, and not another ally", (effects) => {
  const made = make(effects, "905102:A:1", { ...FULL, map: mapWith("905102"), allies: true, play: ["ally"] });
  const tokens = [made.hero, made.hero2, idOf(made.state, CODES.sahirAlly), card(made.state, "ally")?.id ?? ""].reduce((state, id) => updateCard(state, id, { resources: 3 }), made.state);
  const state = travelTo({ ...made, state: tokens }, 3);
  expect(card(state, "905102")?.face).toBe("A");
  expect([made.hero, made.hero2, idOf(state, CODES.sahirAlly)].map((id) => state.cards[id]?.resources)).toEqual([0, 0, 0]);
  expect(card(state, "ally")?.resources).toBe(3);
});

lineSpec("905104:A:1", "Forced: when Cursed Temple is flipped over while active, each player discards 3 cards at random from their hand, all of a smaller hand", (effects) => {
  const made = make(effects, "905104:A:1", { ...FULL, seats: 2, map: mapWith("905104"), hand: ["filler", "filler", "filler", "filler", "filler"] });
  const trimmed = updateCard(made.state, made.state.seats[1]?.hand[0] ?? "", { zone: "discard" });
  const smaller = { ...made, state: { ...trimmed, seats: [trimmed.seats[0]!, { ...trimmed.seats[1]!, hand: trimmed.seats[1]!.hand.slice(1, 3) }] as typeof trimmed.seats } };
  const state = travelTo(smaller, 3);
  expect(card(state, "905104")?.face).toBe("A");
  expect(state.seats[0]?.hand).toHaveLength(2);
  expect(state.seats[1]?.hand).toHaveLength(0);
});

lineSpec("905104:A:2", "while Cursed Temple is the active location no player draws cards by card effects, and a player draws again once it is not", (effects) => {
  const active = make(effects, "905104:A:2", { map: MAP.map((cell, at) => (at === 8 ? "905104" : cell)), at: 8 });
  expect(flagged(active.state, "seat:0", "noCardDraw")).toBe(true);
  const other = make(effects, "905104:A:2", { map: MAP.map((cell, at) => (at === 8 ? "905104" : cell)), at: 7 });
  expect(flagged(other.state, "seat:0", "noCardDraw")).toBe(false);
});

// An enemy engaged with the first player attacks in the combat phase with `shadow` dealt to it, the first hero defending; the table's Island Map is the six-column map, the active location at `at`.
const fight = (effects: readonly Effect[], line: string, shadow: string, enemy: string, layout: TempleLayout = {}, options: Parameters<typeof templeFight>[4] = {}) => templeFight(world, shadow, enemy, { map: MAP, at: 7, ...layout, without: without(effects, line) }, options);
const strikes = (done: ReturnType<typeof templeFight>, enemy: string): number => {
  const id = idOf(done.run.state, enemy);
  return done.run.steps.filter((step) => step.kind === "strike" && step.side === "enemy" && step.enemyId === id).length;
};

// The first hero's Defense is raised by 10, so the attack of the engaged enemy deals no damage when the hero defends.
const armored = (state: ScenarioState, made: TempleTable): ScenarioState => ({ ...state, modifiers: [...state.modifiers, { instanceId: made.hero, sourceId: made.hero, stat: "defense" as const, amount: 10, until: "endOfRound" as const }] });
const BLOCKED = { defender: (made: TempleTable) => made.hero, tweak: armored } as const;

lineSpec("905105:A:1", "Forced: after King's Knight attacks, if its attack dealt no damage it returns to the staging area; an attack that dealt damage leaves it engaged", (effects) => {
  const blocked = fight(effects, "905105:A:1", "treachery", "905105", {}, BLOCKED);
  expect(blocked.run.state.cards[blocked.made.hero]?.damage ?? 0).toBe(0);
  expect(card(blocked.run.state, "905105")?.zone).toBe("staging");
  const hit = fight(effects, "905105:A:1", "treachery", "905105", {}, { undefended: true });
  expect(hit.run.state.cards[hit.made.hero]?.damage).toBeGreaterThan(0);
  expect(card(hit.run.state, "905105")?.zone).toBe("engaged");
});

lineSpec("905105:A:2", "Shadow: if no damage is dealt by this attack the attacking enemy returns to the staging area after it, and stays engaged when damage is dealt", (effects) => {
  const blocked = fight(effects, "905105:A:2", "905105", "undead", {}, BLOCKED);
  expect(blocked.run.state.cards[blocked.made.hero]?.damage ?? 0).toBe(0);
  expect(card(blocked.run.state, "undead")?.zone).toBe("staging");
  const hit = fight(effects, "905105:A:2", "905105", "undead", {}, { undefended: true });
  expect(card(hit.run.state, "undead")?.zone).toBe("engaged");
});

lineSpec("905105:A:1", "Forced: an attack that was canceled deals no damage, so King's Knight returns to the staging area as it does for any attack that dealt none (the literal line)", (effects) => {
  const made = templeTable(world, { phase: "Encounter", map: MAP, at: 7, engaged: [{ code: "905105", seat: 0 }], deck: ["treachery", "f0", "f0", "f0"], hand: ["filler", "filler"], without: without(effects, "905105:A:1") });
  let run = send(start(made.state), { type: "DeclineEngage" }, made.ctx);
  for (let guard = 0; guard < 40 && run.state.window?.kind !== "defense"; guard += 1) {
    if (run.state.window?.kind === "chooseEnemy") run = send(run, { type: "ChooseEnemy", enemyId: run.state.window.options[0] ?? "" }, made.ctx);
    else if (run.state.window?.kind === "choose") run = finish(run, made.ctx);
    else {
      const pass = legalIntents(run.state, made.ctx).find((intent) => intent.type === "Pass" || intent.type === "DeclineAttack" || intent.type === "DeclineEngage");
      if (!pass) break;
      run = send(run, pass, made.ctx);
    }
  }
  expect(run.state.window?.kind).toBe("defense");
  const attack = run.state.pendingAttack;
  const canceled = { ...run.state, pendingAttack: attack ? { ...attack, defense: { ...attack.defense, canceled: true as const } } : attack };
  let after = send({ ...run, state: canceled }, { type: "DeclareDefender", defenderId: made.hero }, made.ctx);
  for (let guard = 0; guard < 20 && after.state.pendingAttack != null; guard += 1) {
    const pass = legalIntents(after.state, made.ctx).find((intent) => intent.type === "Pass");
    if (!pass) break;
    after = send(after, pass, made.ctx);
  }
  expect(after.state.cards[made.hero]?.damage ?? 0).toBe(0);
  expect(card(after.state, "905105")?.zone).toBe("staging");
});

lineSpec("905106:A:2", "while the active location is in the middle row Cursed Soldier gets +3 Attack, and not in the top or bottom row", (effects) => {
  const attack = (at: number) => {
    const made = make(effects, "905106:A:2", { engaged: ["905106"], at });
    return modifiedStat(made.state, card(made.state, "905106")!, "attack", world.cards);
  };
  expect(attack(7)).toBe(attack(1) + 3);
  expect(attack(13)).toBe(attack(1));
});

lineSpec("905106:A:3", "while the active location is in the bottom row Cursed Soldier gets +3 Defense, and not in the top or middle row", (effects) => {
  const defense = (at: number) => {
    const made = make(effects, "905106:A:3", { engaged: ["905106"], at });
    return modifiedStat(made.state, card(made.state, "905106")!, "defense", world.cards);
  };
  expect(defense(13)).toBe(defense(1) + 3);
  expect(defense(7)).toBe(defense(1));
});

const revealedWhole = (made: TempleTable, code: string): ScenarioState => {
  const steps: EngineStep[] = [];
  return finish({ state: revealFromTop(made.state, made.ctx, code, steps).state, steps }, made.ctx).state;
};

describe("905108:A:1 Undead enemies keep +X Attack and +X Defense until the end of the round and no longer after it", () => {
  lineSpec("905108:A:1", "When Revealed: until the end of the round each Undead enemy gets +X Attack and +X Defense, X fixed when it resolves (the active location moving later changes nothing, an Undead enemy entering play this round gets it too), and it is gone again at the end of the round", (effects) => {
    // The active location at index 8 has two locations to its left in its row.
    const made = make(effects, "905108:A:1", { at: 8, engaged: ["undead"], deck: ["f0", "f0"], hand: [] });
    const base = (state: ScenarioState, id: string, stat: "attack" | "defense") => modifiedStat(state, state.cards[id]!, stat, world.cards);
    const before = [base(made.state, idOf(made.state, "undead"), "attack"), base(made.state, idOf(made.state, "undead"), "defense")];
    const state = revealedWhole(made, "905108");
    const undead = idOf(state, "undead");
    expect([base(state, undead, "attack"), base(state, undead, "defense")]).toEqual([before[0]! + 2, before[1]! + 2]);
    // No surge for X of 2: the card under it stays in the deck.
    expect(state.encounterDeck).toHaveLength(2);
    // The active location moves to index 7 (X would be 1 now): the bonus stays 2.
    const moved = syncConstants(setActive(state, made.cells[7]), made.ctx);
    expect(base(moved, undead, "attack")).toBe(before[0]! + 2);
    // An Undead enemy that enters play afterwards gets +2 as well.
    const late = spawn(state, "undead", { zone: "staging" });
    const lateSynced = syncConstants(late.state, made.ctx);
    expect(base(lateSynced, late.id, "attack")).toBe(before[0]! + 2);
    // At the end of the round it is gone.
    const later = finish({ state: settle({ ...state, ...opening("Refresh") }, made.ctx, []), steps: [] }, made.ctx).state;
    expect(base(later, idOf(later, "undead"), "attack")).toBe(before[0]);
  });
});

lineSpec("905108:A:1", "When Revealed: with X of 0 or 1 Call of the Curse gains surge (another card is revealed), with X of 2 or more it does not", (effects) => {
  const deckAfter = (at: number) => revealedWhole(make(effects, "905108:A:1", { at, deck: ["f0", "f0"], hand: [] }), "905108").encounterDeck.length;
  expect(deckAfter(6)).toBe(1);
  expect(deckAfter(7)).toBe(1);
  expect(deckAfter(8)).toBe(2);
});

lineSpec("905108:A:2", "Shadow: the When Revealed effect resolves against the attacking Undead enemy (+X Attack), and the surge it gains reveals no card", (effects) => {
  const damage = (at: number) => {
    const done = fight(effects, "905108:A:2", "905108", "undead", { at }, { undefended: true });
    // The shadow card itself was dealt from the deck; nothing more was revealed for its surge.
    expect(done.run.state.encounterDeck).toHaveLength(3);
    return done.run.state.cards[done.made.hero]?.damage ?? 0;
  };
  expect(damage(8)).toBe(damage(6) + 2);
});

lineSpec("905109:A:2", "Shadow: the attacking enemy makes an additional attack after this one", (effects) => {
  const done = fight(effects, "905109:A:2", "905109", "undead", {}, { undefended: true });
  expect(strikes(done, "undead")).toBe(2);
});
