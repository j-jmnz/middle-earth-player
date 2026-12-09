// Rules: rr.response, rr.limits, rr.enters-play, rr.restricted, rr.cost, rr.resource-match, rr.lasting-effects, rr.search (data/rules/entries.json).
// Grip, Fang and Wolf (302045 to 302047; A Long-extended Party, fan-made: docs/brief.md, Fire on the Eastemnet player card readings), written from their printed lines (data/printed/player-cards.json).
// Records 302045:constant:1, 302045:response:1, 302046:constant:1, 302046:response:1, 302047:constant:1 and 302047:response:1. The three dogs print the same lines, so each check runs for all three. The table kit is test/player-cards/fote-kit.ts.
import { describe, expect, it } from "vitest";

import { deckSaveRefusal } from "../../catalog/deck-save.ts";
import type { Effect } from "../../catalog/boundary.ts";
import { settle } from "../../rules/engine/machine.ts";
import { runInstruction } from "../../rules/interpret/interpret.ts";
import { EFFECTS } from "../../effects/index.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { begin, idsOf } from "../../../test/harness/scene.ts";
import { CRITTER, EAGLEHERO, FANG, GRIP, HOUND, LURKER, PAL, SADDLE, WOLF, table, used } from "../../../test/player-cards/fote-kit.ts";
import { canPlay, deckSaveFacts, endRound, fillers, hosts, packRow, passWhile, play, stat, triggers } from "../../../test/harness/player-table.ts";

const DOGS = [GRIP, FANG, WOLF] as const;

describe("Grip, Fang and Wolf (302045:A:1, 302046:A:1, 302047:A:1, 302045:A:2, 302046:A:2, 302047:A:2: the resource match ends with the phase)", () => {
describe.each(DOGS)("Dog %s", (dog) => {
  // "Limit 1 per deck.": the deck check reads the card's deck limit (data/cards/FotE.json), which the DeckLimit record restates.
  it(`${dog}:A:1 a deck holds at most 1 copy`, () => {
    const row = packRow("FotE", dog);
    expect(row?.deckLimit).toBe(1);
    const events = Array.from({ length: 50 }, (_, index) => ({ code: `e${index}`, count: 1 }));
    expect(deckSaveRefusal(["h1"], [...events, { code: dog, count: 1 }], deckSaveFacts(row))).toBeNull();
    expect(deckSaveRefusal(["h1"], [...events, { code: dog, count: 2 }], deckSaveFacts(row))).toMatchObject({ cardCode: dog });
  });

  // "Cannot have attachments.": no attachment can be played on it, a hero still can take one.
  lineSpec(`${dog}:A:1`, "a dog cannot have attachments", (effects) => {
    const tab = table(effects, { heroes: [{ code: EAGLEHERO, seat: 0 }], allies: [{ code: dog, seat: 0 }], hand: [{ code: SADDLE, seat: 0 }] });
    const targets = hosts(tab, idsOf(tab, SADDLE));
    expect(targets).toContain(idsOf(tab, EAGLEHERO));
    expect(targets).not.toContain(idsOf(tab, dog));
  });

  // "Each enemy in play gets +1 engagement cost.": a staged enemy has it, and a second dog adds another 1.
  lineSpec(`${dog}:A:1`, "each enemy in play gets +1 engagement cost", (effects) => {
    const plain = table(effects, { heroes: [{ code: EAGLEHERO, seat: 0 }], staging: [LURKER] });
    const lurker = idsOf(plain, LURKER);
    const printed = stat(plain.state, plain, lurker, "engagementCost");
    const one = table(effects, { heroes: [{ code: EAGLEHERO, seat: 0 }], allies: [{ code: dog, seat: 0 }], staging: [LURKER] });
    expect(stat(one.state, one, idsOf(one, LURKER), "engagementCost")).toBe(printed + 1);
    const other = DOGS.find((code) => code !== dog) ?? dog;
    const two = table(effects, { heroes: [{ code: EAGLEHERO, seat: 0 }], allies: [{ code: dog, seat: 0 }, { code: other, seat: 0 }], staging: [LURKER] });
    expect(stat(two.state, two, idsOf(two, LURKER), "engagementCost")).toBe(printed + 2);
  });

  // The same Response is on each dog: "After ~ enters play, search your deck for a Creature ally and add it to your hand. Until the end of the phase, that ally does not require a resource match. Shuffle your deck."
  const setup = (effects: readonly Effect[], deck: readonly { code: string; seat: number }[]) => {
    const tab = table(effects, { start: "planning", heroes: [{ code: EAGLEHERO, seat: 0 }], hand: [{ code: dog, seat: 0 }], playerDeck: deck });
    const run = play(begin(tab.state), tab, idsOf(tab, dog));
    return { tab, run };
  };

  // The Creature ally comes to the hand, and until the end of the phase it needs no resource match: a Leadership ally is played with a Tactics hero, and not after the phase ends.
  lineSpec(`${dog}:A:2`, "search for a Creature ally, add it to the hand, no resource match this phase", (effects) => {
    const { tab, run } = setup(effects, [...fillers("card", 3), { code: CRITTER, seat: 0 }, ...fillers("card", 2)]);
    expect(triggers(run.state, tab)).toContain(`${dog}:response:1`);
    const found = idsOf(tab, CRITTER);
    expect(run.state.cards[found]?.zone).toBe("deck");
    const done = used(run, tab, idsOf(tab, dog), `${dog}:response:1`);
    expect(done.state.cards[found]?.zone).toBe("hand");
    expect(canPlay(done.state, tab, found)).toBe(true);
    expect((done.state.discounts ?? []).some((discount) => discount.noMatch && discount.cardId === found)).toBe(true);
    // The Planning phase ends (one phase, not the round): the discount is gone with it.
    const next = passWhile(done, tab, (current) => current.state.phase === "Planning");
    expect(next.state.phase).not.toBe("Planning");
    expect(next.state.cards[found]?.zone).toBe("hand");
    expect((next.state.discounts ?? []).some((discount) => discount.noMatch && discount.cardId === found)).toBe(false);
    // Played in the planning phase after the round, the Tactics hero cannot pay for the Leadership ally.
    expect(canPlay(endRound(done.state, tab).state, tab, found)).toBe(false);
  });

  // "Shuffle your deck.": the search is offered with no Creature ally in the deck, and the deck is shuffled all the same (the seed moves).
  it(`${dog}:A:2 the search is offered with no Creature ally, and the deck is shuffled`, () => {
    const { tab, run } = setup(EFFECTS, fillers("card", 5));
    expect(triggers(run.state, tab)).toContain(`${dog}:response:1`);
    const done = used(run, tab, idsOf(tab, dog), `${dog}:response:1`);
    expect(done.state.seats[0].deck.length).toBe(run.state.seats[0].deck.length);
    expect(done.state.seedCursor).toBeGreaterThan(run.state.seedCursor);
    expect((done.state.discounts ?? []).length).toBe((run.state.discounts ?? []).length);
  });

  // "After ~ enters play": a dog that passes to another player is not entering play (rr.ownership-and-control), so the Response is not heard. No card passes a dog (Golden Crown and the Herbmaster move an Eagle or the Herbmaster itself), so the instruction runs on the dog directly; the control is the new player's and no search is offered.
  it(`${dog}:A:2 a change of control is not heard`, () => {
    const tab = table(EFFECTS, { seats: 2, heroes: [{ code: EAGLEHERO, seat: 0 }, { code: PAL, seat: 1 }], allies: [{ code: dog, seat: 0 }], playerDeck: [{ code: CRITTER, seat: 0 }, ...fillers("card", 3)] });
    const id = idsOf(tab, dog);
    expect(tab.state.cards[id]?.controller).toBe(0);
    const given = settle(runInstruction({ ...tab.state, window: null }, { verb: "ChangeControl", card: "self", to: "actor" }, { seat: 1, sourceId: id }, tab.ctx, []), tab.ctx, []);
    expect(given.cards[id]).toMatchObject({ zone: "play", controller: 1 });
    expect(triggers(given, tab)).not.toContain(`${dog}:response:1`);
  });

  // The ally comes from the deck only: an ally already in hand gets no discount.
  it(`${dog}:A:2 only the ally found goes without a resource match`, () => {
    const tab = table(EFFECTS, { start: "planning", heroes: [{ code: EAGLEHERO, seat: 0 }, { code: PAL, seat: 0 }], hand: [{ code: dog, seat: 0 }, { code: HOUND, seat: 0 }], playerDeck: [{ code: CRITTER, seat: 0 }, ...fillers("card", 3)] });
    const run = used(play(begin(tab.state), tab, idsOf(tab, dog)), tab, idsOf(tab, dog), `${dog}:response:1`);
    expect((run.state.discounts ?? []).filter((discount) => discount.noMatch).map((discount) => discount.cardId)).toEqual([idsOf(tab, CRITTER)]);
  });
});
});
