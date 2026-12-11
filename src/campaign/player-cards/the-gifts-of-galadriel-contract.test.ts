// Rules: rr.attachment-cards, rr.play-and-put-into-play, rr.limits, rr.response (data/rules/entries.json), alep.faq-505062.
// The Response of The Gifts of Galadriel (505062:B:2; A Long-extended Party, fan-made: docs/brief.md, Fan-made content), tested from the words on the card (data/printed/player-cards.json). The table kit is test/player-cards/tmog-kit.ts.
import { describe, expect } from "vitest";

import { lineSpec } from "../../../test/harness/line-spec.ts";
import { chooseIfAsked, fillers, hosts as hostsFor, play, triggers } from "../../../test/harness/player-table.ts";
import { begin, idsOf } from "../../../test/harness/scene.ts";
import { BURNING_BRAND, CARD, DWARF, GALADRIEL, GIFTS, GONDORIAN_SHIELD, HOBBIT, LEADER, SILVAN, SILVER_BELT, VILYA, WARRIOR, table } from "../../../test/player-cards/tmog-kit.ts";
import type { Effect } from "../../catalog/boundary.ts";
import { updateCard } from "../../rules/core/state.ts";

type Opts = { face?: "A" | "B"; galadriel?: boolean; seats?: 1 | 2; hand?: string[] };
const scene = (effects: readonly Effect[], opts: Opts = {}) => {
  const tab = table(effects, {
    seats: opts.seats ?? 1,
    heroes: [{ code: HOBBIT, seat: 0 }, { code: SILVAN, seat: 0 }, { code: WARRIOR, seat: 0 }, { code: LEADER, seat: 0 }, ...(opts.seats === 2 ? [{ code: DWARF, seat: 1 }] : [])],
    allies: [{ code: GIFTS, seat: 0 }, ...(opts.galadriel ? [{ code: GALADRIEL, seat: 0 }] : [])],
    hand: (opts.hand ?? [SILVER_BELT]).map((code) => ({ code, seat: 0 })),
    playerDeck: fillers(CARD, 3),
  });
  return { ...tab, state: updateCard(tab.state, idsOf(tab, GIFTS), { face: opts.face ?? "B" }) };
};

describe("The Gifts of Galadriel (505062:B:2): attach to a character ineligible by Traits or resource icons", () => {
  // "Attach to a Silvan or Hobbit hero": while the contract is on side B and ready, the Warrior and the Leader are hosts too; on side A, or when the contract and Galadriel are exhausted, only the Silvan and the Hobbit are.
  lineSpec("505062:B:2", "The Gifts of Galadriel: a host that fails only on Traits is offered while a payer is ready", (effects) => {
    const tab = scene(effects);
    const belt = idsOf(tab, SILVER_BELT);
    const strict = [idsOf(tab, HOBBIT), idsOf(tab, SILVAN)].sort();
    expect(hostsFor(tab, belt)).toEqual([...strict, idsOf(tab, WARRIOR), idsOf(tab, LEADER)].sort());
    expect(hostsFor(tab, belt, scene(effects, { face: "A" }).state)).toEqual(strict);
    const spent = updateCard(tab.state, idsOf(tab, GIFTS), { exhausted: true });
    expect(hostsFor(tab, belt, spent)).toEqual(strict);
  });

  // "Burning Brand: Attach to a Lore character": a Leadership hero is offered by the gift (a resource icon), a hero-only card does not go on an ally and Elrond's Vilya goes on no other title (alep.faq-505062).
  lineSpec("505062:B:2", "The Gifts of Galadriel: resource icons are ignored, a title or a type is not", (effects) => {
    const tab = scene(effects, { hand: [BURNING_BRAND, VILYA, GONDORIAN_SHIELD], galadriel: true });
    const heroes = [HOBBIT, SILVAN, WARRIOR, LEADER].map((code) => idsOf(tab, code)).sort();
    expect(hostsFor(tab, idsOf(tab, BURNING_BRAND))).toEqual([...heroes, idsOf(tab, GALADRIEL)].sort());
    expect(hostsFor(tab, idsOf(tab, VILYA))).toEqual([]);
    expect(hostsFor(tab, idsOf(tab, GONDORIAN_SHIELD))).toEqual(heroes);
    const sideA = scene(effects, { hand: [BURNING_BRAND], face: "A" });
    expect(hostsFor(sideA, idsOf(sideA, BURNING_BRAND))).toEqual([idsOf(sideA, SILVAN)]);
  });

  // "exhaust either Galadriel or The Gifts of Galadriel ... Then, either draw 1 card or add 1 resource": the Belt goes on the Warrior; the contract (the only payer) exhausts and the player draws 1 card.
  lineSpec("505062:B:2", "The Gifts of Galadriel: the attach exhausts the payer, then draws 1 card", (effects) => {
    const tab = scene(effects);
    const belt = idsOf(tab, SILVER_BELT);
    const hand = tab.state.seats[0]?.hand.length ?? 0;
    const run = play(begin(tab.state), tab, belt, idsOf(tab, WARRIOR));
    expect(run.state.cards[belt]?.host).toBe(idsOf(tab, WARRIOR));
    expect(run.state.cards[idsOf(tab, GIFTS)]?.exhausted).toBe(true);
    const done = chooseIfAsked(run, tab, "draw");
    expect(done.state.seats[0]?.hand.length).toBe(hand - 1 + 1);
    expect(triggers(done.state, tab)).not.toContain("505062:forced:1");
  });

  // "or add 1 resource to the pool of a hero you control": the other option adds a resource to the hero the player picks.
  lineSpec("505062:B:2", "The Gifts of Galadriel: the other option adds 1 resource to a hero", (effects) => {
    const tab = scene(effects);
    const belt = idsOf(tab, SILVER_BELT);
    const hand = tab.state.seats[0]?.hand.length ?? 0;
    const warrior = idsOf(tab, WARRIOR);
    const before = tab.state.cards[idsOf(tab, HOBBIT)]?.resources ?? 0;
    let run = chooseIfAsked(play(begin(tab.state), tab, belt, warrior), tab, "resource");
    run = chooseIfAsked(run, tab, idsOf(tab, HOBBIT));
    expect(run.state.cards[idsOf(tab, HOBBIT)]?.resources).toBe(before + 1);
    expect(run.state.seats[0]?.hand.length).toBe(hand - 1);
  });

  // "would be ineligible": the Belt on the Hobbit (eligible) pays nothing and gives nothing (alep.faq-505062).
  lineSpec("505062:B:2", "The Gifts of Galadriel: an eligible host is no gift", (effects) => {
    const tab = scene(effects);
    const hand = tab.state.seats[0]?.hand.length ?? 0;
    expect(hostsFor(tab, idsOf(tab, SILVER_BELT))).toContain(idsOf(tab, WARRIOR));
    const run = play(begin(tab.state), tab, idsOf(tab, SILVER_BELT), idsOf(tab, HOBBIT));
    expect(run.state.cards[idsOf(tab, GIFTS)]?.exhausted).toBeFalsy();
    expect(run.state.window?.kind).not.toBe("choose");
    expect(run.state.seats[0]?.hand.length).toBe(hand - 1);
  });

  // "either Galadriel or The Gifts": with both ready the player picks the payer, and the card not picked stays ready.
  lineSpec("505062:B:2", "The Gifts of Galadriel: Galadriel can pay instead of the contract", (effects) => {
    const tab = scene(effects, { galadriel: true });
    const galadriel = idsOf(tab, GALADRIEL);
    let run = play(begin(tab.state), tab, idsOf(tab, SILVER_BELT), idsOf(tab, WARRIOR));
    run = chooseIfAsked(run, tab, galadriel);
    run = chooseIfAsked(run, tab, "draw");
    expect(run.state.cards[galadriel]?.exhausted).toBe(true);
    expect(run.state.cards[idsOf(tab, GIFTS)]?.exhausted).toBeFalsy();
  });

  // "If another player now controls that attachment, do both instead.": the Belt goes on the other player's Dwarf (a Dwarf is no Silvan or Hobbit), that player controls it, and the first player draws and adds the resource.
  lineSpec("505062:B:2", "The Gifts of Galadriel: another player's control of the attachment gives both", (effects) => {
    const tab = scene(effects, { seats: 2 });
    const belt = idsOf(tab, SILVER_BELT);
    const dwarf = idsOf(tab, DWARF);
    const hand = tab.state.seats[0]?.hand.length ?? 0;
    const before = tab.state.cards[idsOf(tab, HOBBIT)]?.resources ?? 0;
    let run = play(begin(tab.state), tab, belt, dwarf);
    expect(run.state.cards[belt]?.controller).toBe(1);
    // Only the option that does both is offered, so the player is asked for the hero only.
    run = chooseIfAsked(run, tab, idsOf(tab, HOBBIT));
    expect(run.state.seats[0]?.hand.length).toBe(hand - 1 + 1);
    expect(run.state.cards[idsOf(tab, HOBBIT)]?.resources).toBe(before + 1);
  });
});

// // "(Limit twice per round.)": after two uses the hosts that fail on Traits are not offered, though both payers are ready again.
describe("505062:B:2 (Limit twice per round): the second use of the round, and a third", () => {
  lineSpec("505062:B:2", "The Gifts of Galadriel: after the second use in a round a third attach has no added host, though both payers are ready again", (effects) => {
    const tab = scene(effects, { galadriel: true, hand: [SILVER_BELT, SILVER_BELT, SILVER_BELT] });
    const [first, second, third] = tab.ids[SILVER_BELT] ?? [];
    const gifts = idsOf(tab, GIFTS);
    const galadriel = idsOf(tab, GALADRIEL);
    let run = chooseIfAsked(chooseIfAsked(play(begin(tab.state), tab, first ?? "", idsOf(tab, WARRIOR)), tab, gifts), tab, "draw");
    run = { ...run, state: updateCard(run.state, gifts, { exhausted: false }) };
    expect(hostsFor(tab, second ?? "", run.state)).toContain(idsOf(tab, LEADER));
    run = chooseIfAsked(chooseIfAsked(play(run, tab, second ?? "", idsOf(tab, LEADER)), tab, galadriel), tab, "draw");
    const ready = updateCard(updateCard(run.state, gifts, { exhausted: false }), galadriel, { exhausted: false });
    expect(hostsFor(tab, third ?? "", ready)).toEqual([idsOf(tab, HOBBIT), idsOf(tab, SILVAN)].sort());
  });
});
