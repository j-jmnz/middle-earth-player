// Rules: rr.guarded, rr.setup, rr.forced, rr.lasting-effects, rr.search, rr.engaged, rr.damage, rr.step-6-4-1, rr.cannot, dcce.archery, dcce.from-sea-to-land, dcce.ship-objectives (data/rules/entries.json). What the Cobas Haven and City of Corsairs Nightmare setup cards and cards need of the
// engine (ledger lines 905301:A:2, 905301:A:3, 905301:A:4, 905306:A:1, 905401:A:2, 905401:A:3, 905403:A:1, 905405:A:1, 905407:A:1, 905407:A:2), each read from its record on the scenario's table.
import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { ruleCause } from "../../core/cause.ts";
import { archeryRecipients, archeryShares } from "../../combat/archery.ts";
import { flagged, heldAmount, modifierActive, updateCard } from "../../core/state.ts";
import { modifiedStat } from "../../core/keywords.ts";
import { runInstruction } from "../../interpret/interpret.ts";
import { placeQuestProgress, putOnStage } from "../../quest/quest.ts";
import { fightEnemy, idOf, resolveRecords, tableFromLayout, type Layout } from "../../../../test/harness/scene-kit.ts";
import { flightDefenseBarred } from "../attack/flight.ts";
import { definePrinted, printedOf } from "../../core/printed.ts";

const COBAS = "a-storm-on-cobas-haven";
const CORSAIRS = "the-city-of-corsairs";
const FLAGSHIP = "12124";
const TOWER = "12134";
const SAHIR = "11076";
const LOYALIST = "905403";
const SWORD = "905407";
const BRIDGE = "905405";

// The printed cards a layout names that the scenario does not deal: the Dream-chaser, Captain Sahír, the Nightmare cards.
const EXTRA = { extra: ["11080", "11076", "905301", "905306", "905401", "905403", "905405", "905406", "905407", "12124", "12134", "12135", "12136"] };
const cobas = (layout: Layout = {}) => tableFromLayout(COBAS, { nightmare: "905301", ...layout }, EXTRA);
const corsairs = (layout: Layout = {}) => tableFromLayout(CORSAIRS, layout, EXTRA);

describe("the Cobas Haven setup card (905301:A:2, A:3, A:4)", () => {
  it("905301:A:4 while a player is engaged with Raider Flagship no more than 5 progress can be placed on the current quest each round", () => {
    const heldCap = (made: ReturnType<typeof cobas>) => made.state.modifiers.filter((modifier) => modifier.stat === "questProgressCap" && modifierActive(made.state, modifier)).map((modifier) => modifier.amount);
    expect(heldCap(cobas({ engaged: [FLAGSHIP] }))).toEqual([5]);
    // In the staging area it is not engaged, and the cap is gone.
    expect(heldCap(cobas({ staging: [FLAGSHIP] }))).toEqual([]);
  });

  it("905301:A:4 the progress the quest takes counts against the cap, the rest is not placed", () => {
    const made = cobas({ engaged: [FLAGSHIP] });
    const stage = made.state.questStage!;
    const first = placeQuestProgress(made.state, 4, made.ctx.cards, [], () => false);
    expect(first.cards[stage]?.progress).toBe(4);
    const second = placeQuestProgress(first, 4, made.ctx.cards, [], () => false);
    expect(second.cards[stage]?.progress).toBe(5);
  });

  it("905301:A:3 Raider Flagship is not made the guard of an unguarded objective by The Raiders' Assault; without the setup card it is", () => {
    const guards = (made: ReturnType<typeof cobas>) => {
      const run = resolveRecords({ ...made.state, window: null }, made.ctx, "12133", "whenRevealed", undefined, undefined, true).state;
      return run.cards[idOf(run, TOWER)]?.attachments.map((id) => run.cards[id]?.code);
    };
    const layout = { staging: [FLAGSHIP, TOWER] } satisfies Layout;
    expect(flagged(cobas(layout).state, idOf(cobas(layout).state, FLAGSHIP), "cannotGuard")).toBe(true);
    expect(guards(tableFromLayout(COBAS, layout, EXTRA))).toEqual([FLAGSHIP]);
    expect(guards(cobas(layout))).toEqual([]);
  });
});

describe("the Cobas Haven Setup search (905301:A:2)", () => {
  const search: Effect = { id: "t:setup:1", cardCode: "t", lines: [], timing: "setup", instructions: [{ verb: "SearchMove", type: "objective", trait: "Dol Amroth", to: "staging" }] };
  const run = (layout: Layout, pick: () => string) => {
    const made = cobas({ deck: [TOWER, "12135", "12136"], ...layout });
    made.cards.set("t", definePrinted({ code: "t", name: "t", type: "quest" }));
    const ctx = { ...made.ctx, effects: [...made.ctx.effects, search] };
    // The setup card's own Setup line runs before the quest card's (nightmareSetup): it sets the flag.
    const prepared = resolveRecords(made.state, ctx, "905301", "setup", idOf(made.state, "905301"), undefined, true).state;
    return resolveRecords(prepared, ctx, "t", "setup", undefined, pick, true).state;
  };
  it("905301:A:2 the game's seed takes the card and nobody is asked; without the setup card the first player is asked", () => {
    let asked = 0;
    const randomly = run({}, () => { asked += 1; return ""; });
    expect(asked).toBe(0);
    expect(randomly.staging.filter((id) => ["12134", "12135", "12136"].includes(randomly.cards[id]?.code ?? ""))).toHaveLength(1);
    let askedWithout = 0;
    const made = tableFromLayout(COBAS, { deck: [TOWER, "12135", "12136"] }, EXTRA);
    made.cards.set("t", definePrinted({ code: "t", name: "t", type: "quest" }));
    const ctx = { ...made.ctx, effects: [...made.ctx.effects, search] };
    resolveRecords(made.state, ctx, "t", "setup", undefined, (state) => { askedWithout += 1; return state.window?.kind === "choose" ? (state.window.options[0] ?? "") : ""; }, true);
    expect(askedWithout).toBeGreaterThan(0);
  });
});

describe("City Under Siege (905306:A:1)", () => {
  it("905306:A:1 while it is in the staging area archery damage must go to a Ship objective, the excess lost, and to any character when none is in play", () => {
    const base = { play: ["11080"] } satisfies Layout;
    const cards = (made: ReturnType<typeof cobas>) => archeryRecipients(made.state, made.ctx.cards).map((id) => made.state.cards[id]?.code);
    const siege = tableFromLayout(COBAS, { ...base, staging: ["905306"] }, EXTRA);
    expect(cards(siege)).toEqual(["11080"]);
    // "Must be applied" with no "if able": what the Ship cannot take is lost, it goes to no hero.
    const ship = Object.values(siege.state.cards).find((card) => card.code === "11080")!;
    const open = { ...siege.state, window: { kind: "archery" as const, total: 30 } };
    const room = modifiedStat(open, ship, "hitPoints", siege.ctx.cards) - ship.damage;
    expect(archeryShares(open, siege.ctx.cards, 30)).toEqual({ due: room, later: 0, lost: 30 - room, ships: true });
    const full = updateCard(open, ship.id, { damage: room + ship.damage });
    expect(archeryRecipients(full, siege.ctx.cards)).toEqual([]);
    const none = tableFromLayout(COBAS, { ...base }, EXTRA);
    expect(cards(none)).toEqual(expect.arrayContaining(["11080", "dh1", "dh2"]));
    const noShip = tableFromLayout(COBAS, { staging: ["905306"] }, EXTRA);
    expect(archeryRecipients(noShip.state, noShip.ctx.cards).length).toBeGreaterThan(0);
  });
});

describe("the City of Corsairs setup card (905401:A:2, A:3)", () => {
  it("905401:A:2 Umbar Bridge and Inspiring Fury in the encounter deck and discard pile are carried across, copies in play stay", () => {
    const made = corsairs({ nightmare: "905401", deck: [BRIDGE, "f0"], discard: ["905406", "f0"], staging: [BRIDGE] });
    const run = runInstruction(made.state, { verb: "CarryToSecondDeck", codes: [BRIDGE, "905406"] }, { seat: 0, sourceId: null }, made.ctx, []);
    const carried = Object.values(run.cards).filter((card) => card.carried === true).map((card) => card.code).sort();
    expect(carried).toEqual([BRIDGE, "905406"]);
    expect(run.encounterDiscard.map((id) => run.cards[id]?.code)).toEqual(["f0"]);
    expect(run.staging.some((id) => run.cards[id]?.carried === true)).toBe(false);
  });

  it("905401:A:3 The Cursed Sword is found in the encounter deck only and set aside", () => {
    const made = corsairs({ nightmare: "905401", deck: [SWORD, "f0"], discard: [SWORD] });
    const run = runInstruction(made.state, { verb: "SetAsideFromDeck", code: SWORD, deckOnly: true }, { seat: 0, sourceId: null }, made.ctx, []);
    expect(run.setAside.map((id) => run.cards[id]?.code)).toEqual([SWORD]);
    expect(run.encounterDiscard.map((id) => run.cards[id]?.code)).toEqual([SWORD]);
  });
});

describe("Umbar Bridge (905405:A:1)", () => {
  it("905405:A:1 the first X progress that would be placed on the current quest each round is canceled, X the most resources on a Raider, and the count is kept for the round", () => {
    const made = corsairs({ staging: [BRIDGE, { code: LOYALIST, resources: 3 }] });
    const stage = made.state.questStage!;
    expect(heldAmount(made.state, "table", "questProgressCancel")).toBe(3);
    const place = (state: typeof made.state, amount: number) => putOnStage(state, stage, amount, 30, made.ctx.cards, [], () => false, ruleCause("rr.step-3-4"), { counted: false });
    const first = place(made.state, 5);
    expect(first.cards[stage]?.progress).toBe(2);
    // The 3 are used up for the round: the next progress is placed in full.
    const second = place(first, 4);
    expect(second.cards[stage]?.progress).toBe(6);
  });

  it("905405:A:1 cancels nothing while Umbar Bridge is not in the staging area", () => {
    const made = corsairs({ active: BRIDGE, staging: [{ code: LOYALIST, resources: 3 }] });
    const stage = made.state.questStage!;
    expect(putOnStage(made.state, stage, 5, 30, made.ctx.cards, [], () => false, ruleCause("rr.step-3-4"), { counted: false }).cards[stage]?.progress).toBe(5);
  });
});

describe("Corsair Loyalist (905403:A:1)", () => {
  it("905403:A:1 with 4 or more resources its attacks are considered undefended: no character can be declared as its defender", () => {
    const state = (resources: number) => corsairs({ engaged: [{ code: LOYALIST, seat: 0, resources }] });
    const bare = state(3);
    const loyalist = idOf(bare.state, LOYALIST);
    expect(flagged(bare.state, loyalist, "attacksUndefended")).toBe(false);
    expect(flightDefenseBarred(bare.state, loyalist, bare.hero, bare.ctx.cards)).toBe(false);
    const full = state(4);
    expect(flagged(full.state, loyalist, "attacksUndefended")).toBe(true);
    expect(flightDefenseBarred(full.state, loyalist, full.hero, full.ctx.cards)).toBe(true);
  });
});

describe("The Cursed Sword (905407:A:1, 905407:A:2)", () => {
  const table = (sword: boolean) => (layout: Layout) => corsairs({ staging: layout.engaged ? [] : [SAHIR], ...layout, ...(sword ? { attached: [{ code: SWORD, to: SAHIR, encounter: true }] } : {}) });
  const sahirResources = (sword: boolean) => {
    const fight = fightEnemy(table(sword), "f0", SAHIR, {}, { undefended: true, tweak: (state, made) => ({ ...state, modifiers: [...state.modifiers, { instanceId: idOf(state, SAHIR), sourceId: idOf(state, SAHIR), stat: "attack", amount: 3, until: "endOfRound" }] }) });
    return fight.run.state.cards[idOf(fight.run.state, SAHIR)]!.resources;
  };

  it("905407:A:2 once each round the excess damage of Captain Sahír's attack becomes resources on him", () => {
    const without = sahirResources(false);
    const withSword = sahirResources(true);
    expect(withSword).toBeGreaterThan(without);
    expect(printedOf(corsairs().ctx.cards, SWORD).type).toBe("objective");
  });

  it("905407:A:1 holds the flag that no player card effect discards it, and 905407:A:2 the flag on its host", () => {
    const made = table(true)({});
    expect(flagged(made.state, idOf(made.state, SWORD), "cannotBeDiscardedByPlayer")).toBe(true);
    expect(flagged(made.state, idOf(made.state, SAHIR), "excessToResources")).toBe(true);
    expect(modifiedStat(made.state, made.state.cards[idOf(made.state, SAHIR)]!, "attack", made.ctx.cards)).toBe(made.ctx.cards.get(SAHIR)?.attack);
  });
});
