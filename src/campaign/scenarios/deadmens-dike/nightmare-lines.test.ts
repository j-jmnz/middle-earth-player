// Rules: rr.setup, rr.deckbuilding, rr.ready, rr.refresh-phase, rr.ownership-and-control, rr.player-elimination, rr.cost, rr.damage, rr.step-6-4-3, faq.lasting-effects (data/rules/entries.json).
import { describe, expect, it } from "vitest";

import { updateCard, type ScenarioState } from "../../../rules/core/state.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { moveCard, spawn } from "../../../rules/core/zones.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { readyCard } from "../../../rules/interpret/player-verbs.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { play } from "../../../../test/harness/card-spec-play.ts";
import { answer, reveal, type Row } from "../../../../test/harness/card-spec.ts";
import { fightEnemy, idOf, resolveRecords, revealFromTop, send, tableFromLayout, type Layout, type Run } from "../../../../test/harness/scene-kit.ts";

// The lines of the Deadmen's Dike Nightmare deck that a card-spec row cannot show (nightmare.test.ts holds the rest): a limit that leaves a small deck alone, a lasting effect, a copy in the discard pile and the hero that readies only when its controller says so.
const ID = "deadmens-dike";
const SETUP = "903919";
const CURSED = "903921";
const STREET = "903923";
const FEAR = "903925";
const CURSE = "903926";
const SIX = ["filler", "filler", "filler", "filler", "filler", "filler"];
const at = (layout: Layout = {}) => tableFromLayout(ID, { stage: "09073", deckOf: SIX, ...layout });
const discarded = (state: ScenarioState, code: string, seat = 0): ScenarioState => spawn(state, code, { zone: "discard", seat }).state;

describe("903919 Deadmen's Dike Nightmare", () => {
  it("903919:A:2 leaves a deck and hand of 50 cards or fewer as they are: nothing is removed from the game", () => {
    const t = at({ nightmare: SETUP, deckOf: Array<string>(50).fill("filler") });
    const done = resolveRecords(t.state, t.ctx, SETUP, "setup", idOf(t.state, SETUP));
    expect(done.state.seats[0]?.deck).toHaveLength(50);
    expect(Object.values(done.state.cards).filter((card) => card.zone === "removed")).toHaveLength(0);
  });

  it("903919:A:2 counts the hand with the deck and removes the cards beyond 50 from the top of the deck, out of the game and never into the discard pile", () => {
    const t = at({ nightmare: SETUP, deckOf: Array<string>(48).fill("filler"), hand: ["filler", "filler", "filler"] });
    const done = resolveRecords(t.state, t.ctx, SETUP, "setup", idOf(t.state, SETUP));
    expect(done.state.seats[0]?.deck).toHaveLength(47);
    expect(done.state.seats[0]?.discard).toHaveLength(0);
    expect(Object.values(done.state.cards).filter((card) => card.zone === "removed")).toHaveLength(1);
  });
});

describe("903921 Cursed Dead", () => {
  it("903921:A:2 (shadow) gets +2 Attack in all when a copy of the defending character lies in its owner's discard pile, and +1 with none", () => {
    const fight = (copy: boolean) => fightEnemy((made: Layout) => at(made), CURSED, "f3", {}, { tweak: (state) => (copy ? discarded(state, "dh1", 0) : state) });
    const plain = fight(false);
    const copied = fight(true);
    expect(plain.run.state.cards[plain.made.hero]?.damage).toBe(0);
    expect(copied.run.state.cards[copied.made.hero]?.damage).toBe(1);
  });
});

describe("903923 Fornost Street", () => {
  it("903923:A:3 (shadow) is a lasting effect: an Undead enemy that engages the player later this phase gets +1 Attack and +1 Defense, and one no longer engaged loses them", () => {
    const t = at({ phase: "Combat", engaged: [{ code: CURSED, seat: 0 }] });
    const street = spawn(t.state, STREET, { zone: "shadow", enemyId: idOf(t.state, CURSED) });
    const done = resolveRecords(street.state, t.ctx, STREET, "shadow", street.id);
    const first = idOf(done.state, CURSED);
    const stat = (state: ScenarioState, id: string, name: "attack" | "defense") => modifiedStat(state, state.cards[id]!, name, t.cards);
    expect(stat(done.state, first, "attack")).toBe(4);
    const later = spawn(done.state, "903920", { zone: "engaged", seat: 0 });
    expect(stat(later.state, later.id, "attack")).toBe(7);
    expect(stat(later.state, later.id, "defense")).toBe(4);
    const away = moveCard(later.state, first, { zone: "staging" });
    expect(stat(away, first, "attack")).toBe(3);
    expect(stat(away, first, "defense")).toBe(1);
  });
});

describe("903925 Paralyzing Fear", () => {
  const tired = (deck: readonly string[]) => {
    const t = at({ phase: "Combat", deckOf: deck, attached: [{ code: FEAR, to: "dh1" }] });
    return { t, hero: idOf(t.state, "dh1"), state: updateCard(syncConstants(t.state, t.ctx), idOf(t.state, "dh1"), { exhausted: true }) };
  };
  const refreshed = (state: ScenarioState, ctx: ReturnType<typeof at>["ctx"], answer: "pay" | "skip"): Run => {
    let run: Run = { state: settle({ ...state, phase: "Combat", mode: "refresh", window: null }, ctx, []), steps: [] };
    for (let guard = 0; guard < 12 && run.state.window?.kind === "choose"; guard += 1) run = send(run, { type: "Choose", optionId: run.state.window.options.includes(answer) ? answer : (run.state.window.options[0] ?? "") }, ctx);
    return run;
  };

  it("903925:A:2 asks the hero's controller in the refresh phase: yes discards the top card of his deck and the hero readies", () => {
    const { t, hero, state } = tired(SIX);
    const run = refreshed(state, t.ctx, "pay");
    expect(run.state.cards[hero]?.exhausted).toBe(false);
    // The round goes on to the resource phase, where the player draws 1 card: 6 - 1 discarded - 1 drawn.
    expect(run.state.seats[0]?.deck).toHaveLength(4);
    expect(run.state.seats[0]?.discard).toHaveLength(1);
  });

  it("903925:A:2 leaves the hero exhausted when the controller says no, and discards nothing", () => {
    const { t, hero, state } = tired(SIX);
    const run = refreshed(state, t.ctx, "skip");
    expect(run.state.cards[hero]?.exhausted).toBe(true);
    expect(run.state.seats[0]?.deck).toHaveLength(5);
    expect(run.state.seats[0]?.discard).toHaveLength(0);
  });

  it("903925:A:2 does not ready by a card effect, and never discards for the controller: a card effect that would ready the hero does nothing", () => {
    const { t, hero, state } = tired(SIX);
    const after = readyCard(state, hero);
    expect(after.cards[hero]?.exhausted).toBe(true);
    expect(after.seats[0]?.deck).toHaveLength(6);
    expect(after.seats[0]?.discard).toHaveLength(0);
    expect(t.state.seats[0]?.eliminated).toBeFalsy();
  });

  it("903925:A:2 asks nobody with an empty deck: the hero stays exhausted", () => {
    const { t, hero, state } = tired(["filler"]);
    const empty = { ...state, seats: state.seats.map((seat, index) => (index === 0 ? { ...seat, deck: [] } : seat)) } as unknown as ScenarioState;
    expect(refreshed(empty, t.ctx, "pay").state.cards[hero]?.exhausted).toBe(true);
  });

  it("903925:A:2 attaches to a hero that already carries a copy: no rule bars a second one", () => {
    const row: Row = { line: "903925:A:2", layout: { deckOf: SIX, deck: ["f0"], attached: [{ code: FEAR, to: "dh1" }] }, act: [reveal(FEAR), answer("dh1")], expect: [] };
    const done = play(ID, row, EFFECTS, false);
    const state = done.run.state;
    const copies = (state.cards[idOf(state, "dh1")]?.attachments ?? []).filter((id) => state.cards[id]?.code === FEAR);
    expect(copies).toHaveLength(2);
  });
});

describe("903926 Curse of Angmar", () => {
  it("903926:A:2 discards each card in hand with the title of a card in its owner's discard pile, and gains no surge when one was discarded", () => {
    const t = at({ hand: ["c2"], deck: ["f0", "f0"] });
    const state = discarded(t.state, "c2", 0);
    const run = revealFromTop(state, t.ctx, CURSE, []);
    const hand = run.state.seats[0]?.hand ?? [];
    expect(hand.filter((id) => run.state.cards[id]?.code === "c2")).toHaveLength(0);
    expect(run.state.staging.filter((id) => run.state.cards[id]?.code === "f0")).toHaveLength(0);
  });
});
