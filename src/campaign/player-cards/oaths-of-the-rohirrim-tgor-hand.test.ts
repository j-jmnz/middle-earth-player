// Rules: rr.action, rr.response, rr.cost, rr.limits, rr.attachment-cards, rr.exhausted (data/rules/entries.json).
// Nob (303072), Bob (303074) and Half-pint (303076) of The Gap of Rohan (A Long-extended Party, fan-made: docs/brief.md, The Gap of Rohan player card readings),
// written from their printed lines (data/printed/player-cards.json). The table kit is test/player-cards/tgor-kit.ts.
import { describe, expect, it } from "vitest";

import type { Effect } from "../../catalog/boundary.ts";
import { updateCard } from "../../rules/core/state.ts";
import { EFFECTS } from "../../effects/index.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { begin, type Run, type Table, idsOf } from "../../../test/harness/scene.ts";
import { BOB, BREEALLY, BRUTE, BREEHERO, CARD, CHARM, DWARF, GRIM, HALFPINT, HOBBIT, ITEM, ITEM2, MOUNT, NOB, PONYALLY, WARDEN, costOn, playOn, table, used } from "../../../test/player-cards/tgor-kit.ts";
import { choices, discarded, endRound, exhausted, fillers, hosts, play, sendUnledgered, triggers } from "../../../test/harness/player-table.ts";

const answered = (run: Run, tab: Table, optionId: string): Run => sendUnledgered(run, { type: "Choose", optionId }, tab.ctx);
const deckOf = (state: Run["state"]): string[] => [...(state.seats[0]?.deck ?? [])];
const handCodes = (run: Run, tab: Table): string[] => (run.state.seats[0]?.hand ?? []).map((id) => run.state.cards[id]?.code ?? "");
describe("Nob (303072)", () => {
  const scene = (extra: object = {}) => ({ heroes: [{ code: NOB, seat: 0 }, { code: BREEHERO, seat: 0 }, { code: HOBBIT, seat: 0 }, { code: WARDEN, seat: 0 }], hand: [{ code: ITEM, seat: 0 }, { code: ITEM2, seat: 0 }, { code: CHARM, seat: 0 }], playerDeck: fillers("card", 4), ...extra });

  // "Reduce the cost of the first Item attachment you play on another Bree or Hobbit character each round by 1.": a Bree hero other than Nob takes the Trinket for 1 instead of 2.
  lineSpec("303072:A:1", "Nob: the first Item attachment on another Bree or Hobbit character costs 1 less", (effects) => {
    const tab = table(effects, scene());
    const [item, bree] = [idsOf(tab, ITEM), idsOf(tab, BREEHERO)];
    const run = begin(tab.state);
    expect(costOn(run, tab, item)).toBe(2);
    expect(costOn(run, tab, item, bree)).toBe(1);
    expect(playOn(run, tab, item, bree).state.cards[item]?.zone).toBe("play");
  });

  // The cost on each host: 1 on a Bree or Hobbit character other than Nob, 2 on Nob himself (not "another") and on a Dúnedain hero (not Bree or Hobbit).
  it("303072:A:1 Nob: the reduction depends on the host", () => {
    const tab = table(EFFECTS, scene());
    const [run, item] = [begin(tab.state), idsOf(tab, ITEM)];
    expect(costOn(run, tab, item, idsOf(tab, BREEHERO))).toBe(1);
    expect(costOn(run, tab, item, idsOf(tab, HOBBIT))).toBe(1);
    expect(costOn(run, tab, item, idsOf(tab, NOB))).toBe(2);
    expect(costOn(run, tab, item, idsOf(tab, WARDEN))).toBe(2);
  });

  // "first ... each round": the second Item attachment of the round, and a card that is no Item, pay in full.
  it("303072:A:1 Nob: only the first Item attachment of the round is reduced", () => {
    const tab = table(EFFECTS, scene());
    const [item, item2, charm, bree] = [idsOf(tab, ITEM), idsOf(tab, ITEM2), idsOf(tab, CHARM), idsOf(tab, BREEHERO)];
    expect(costOn(begin(tab.state), tab, charm, bree)).toBe(2);
    const first = playOn(begin(tab.state), tab, item, bree);
    expect(costOn(first, tab, item2, bree)).toBe(2);
  });

  // "the first Item attachment you play on another Bree or Hobbit character each round" is one phrase: an Item played on Nob himself does not use the discount up.
  it("303072:A:1 Nob: an Item attachment played on Nob first leaves the discount for the next one", () => {
    const tab = table(EFFECTS, scene());
    const [item, item2, nob, bree] = [idsOf(tab, ITEM), idsOf(tab, ITEM2), idsOf(tab, NOB), idsOf(tab, BREEHERO)];
    const first = playOn(begin(tab.state), tab, item, nob);
    expect(first.state.cards[item]?.zone).toBe("play");
    expect(costOn(first, tab, item2, bree)).toBe(1);
  });

  // "another Bree or Hobbit character": any player's, not only the player's own.
  it("303072:A:1 Nob: the reduction works on another player's Bree or Hobbit character", () => {
    const tab = table(EFFECTS, scene({ seats: 2, heroes: [{ code: NOB, seat: 0 }, { code: WARDEN, seat: 0 }, { code: HOBBIT, seat: 1 }] }));
    const [run, item] = [begin(tab.state), idsOf(tab, ITEM)];
    expect(costOn(run, tab, item, idsOf(tab, HOBBIT))).toBe(1);
  });

  // "each round": the discount is back after the round ends. Just before the round ends it is still used up, just after it is there again.
  it("303072:A:1 Nob: the discount returns with the next round", () => {
    const tab = table(EFFECTS, scene());
    const [item, item2, bree] = [idsOf(tab, ITEM), idsOf(tab, ITEM2), idsOf(tab, BREEHERO)];
    const first = playOn(begin(tab.state), tab, item, bree);
    expect(costOn(first, tab, item2, bree)).toBe(2);
    const next = endRound(first.state, tab);
    expect(next.state.round).toBe(first.state.round + 1);
    expect(costOn(next, tab, item2, bree)).toBe(1);
  });

  // "Action: Exhaust Nob to draw a card. If that card is an Item attachment, ready a Bree character.": the Item is drawn, and the exhausted Barliman is readied (Nob's own card is a Bree character too).
  lineSpec("303072:A:2", "Nob: draws a card, and readies a Bree character when it is an Item attachment", (effects) => {
    const tab = table(effects, scene({ playerDeck: [{ code: ITEM, seat: 0 }, ...fillers("card", 3)], hand: [] }));
    const [nob, bree] = [idsOf(tab, NOB), idsOf(tab, BREEHERO)];
    const tired = exhausted(tab, bree);
    let run = used(begin(tired.state), tired, nob, "303072:action:1");
    expect(handCodes(run, tab)).toContain(ITEM);
    run = answered(run, tab, bree);
    expect(run.state.cards[bree]?.exhausted).toBe(false);
    expect(run.state.cards[nob]?.exhausted).toBe(true);
  });

  // Any other card: it is drawn, and nothing is readied (no question is asked).
  it("303072:A:2 Nob: a drawn card that is no Item attachment readies nothing", () => {
    const tab = table(EFFECTS, scene({ playerDeck: [{ code: CHARM, seat: 0 }, ...fillers("card", 3)], hand: [] }));
    const [nob, bree] = [idsOf(tab, NOB), idsOf(tab, BREEHERO)];
    const tired = exhausted(tab, bree);
    const run = used(begin(tired.state), tired, nob, "303072:action:1");
    expect(handCodes(run, tab)).toContain(CHARM);
    expect(run.state.window?.kind).not.toBe("choose");
    expect(run.state.cards[bree]?.exhausted).toBe(true);
  });

  // "ready a Bree character": a Bree ally of any player's may be readied, and a non-Bree character is not offered.
  it("303072:A:2 Nob: readies a Bree ally, never a character without the trait", () => {
    const tab = table(EFFECTS, scene({ playerDeck: [{ code: ITEM, seat: 0 }, ...fillers("card", 3)], hand: [], allies: [{ code: BREEALLY, seat: 0 }, { code: PONYALLY, seat: 0 }] }));
    const [nob, ally, pony] = [idsOf(tab, NOB), idsOf(tab, BREEALLY), idsOf(tab, PONYALLY)];
    const tired = exhausted(tab, ally, pony);
    const run = used(begin(tired.state), tired, nob, "303072:action:1");
    expect(run.state.window?.kind).toBe("choose");
    // Both exhausted allies are on the table: the Bree characters (Nob himself, the Bree hero and the Bree ally) are offered, the Pony ally is not.
    expect([...choices(run.state, tab)].sort()).toEqual([nob, idsOf(tab, BREEHERO), ally].sort());
    expect(choices(run.state, tab)).not.toContain(pony);
    const done = answered(run, tab, ally);
    expect(done.state.cards[ally]?.exhausted).toBe(false);
    expect(done.state.cards[pony]?.exhausted).toBe(true);
  });

  // "(Limit once per round.)", and an exhausted Nob cannot pay the cost.
  it("303072:A:2 Nob: a second use in the same round is not offered", () => {
    const tab = table(EFFECTS, scene({ playerDeck: [{ code: CHARM, seat: 0 }, ...fillers("card", 3)], hand: [] }));
    const nob = idsOf(tab, NOB);
    const run = used(begin(tab.state), tab, nob, "303072:action:1");
    expect(triggers(run.state, tab)).not.toContain("303072:action:1");
    // The limit holds on its own: Grim Resolve (a real ready effect) readies Nob after his use, and he is still not offered the same round; an exhausted Nob who has not used it is not either.
    const grim = table(EFFECTS, scene({ heroes: [{ code: NOB, seat: 0 }, { code: DWARF, seat: 0 }], hand: [{ code: GRIM, seat: 0 }], playerDeck: [{ code: CHARM, seat: 0 }, ...fillers("card", 3)] }));
    const grimNob = idsOf(grim, NOB);
    const spent = used(begin(grim.state), grim, grimNob, "303072:action:1");
    expect(spent.state.cards[grimNob]?.exhausted).toBe(true);
    const readied = play(spent, grim, idsOf(grim, GRIM));
    expect(readied.state.cards[grimNob]?.exhausted).toBe(false);
    expect(triggers(readied.state, grim)).not.toContain("303072:action:1");
    expect(triggers(begin(exhausted(tab, nob).state).state, tab)).not.toContain("303072:action:1");
  });
});

describe("Bob (303074:A:1)", () => {
  const scene = (deck: readonly string[]) => ({ heroes: [{ code: HOBBIT, seat: 0 }], hand: [{ code: BOB, seat: 0 }], playerDeck: deck.map((code) => ({ code, seat: 0 })) });

  // "Response: After Bob enters play, search your deck for a Mount or Pony card and add it to your hand. Shuffle your deck.": the Steed is found, and a Pony ally too.
  lineSpec("303074:A:1", "Bob: searches the deck for a Mount or Pony card", (effects) => {
    const tab = table(effects, scene([CARD, MOUNT, ...Array.from({ length: 8 }, () => CARD)]));
    const bob = idsOf(tab, BOB);
    const before = deckOf(tab.state).filter((id) => id !== idsOf(tab, MOUNT));
    let run = play(begin(tab.state), tab, bob);
    expect(run.state.window?.kind).toBe("response");
    run = used(run, tab, bob, "303074:response:1");
    run = run.state.window?.kind === "choose" ? answered(run, tab, idsOf(tab, MOUNT)) : run;
    expect(handCodes(run, tab)).toContain(MOUNT);
    // "Shuffle your deck": the 9 cards left are in another order (the seed is fixed, so the order is the same on every run).
    expect(deckOf(run.state)).toHaveLength(before.length);
    expect(deckOf(run.state)).not.toEqual(before);
    expect([...deckOf(run.state)].sort()).toEqual([...before].sort());
  });

  it("303074:A:1 Bob: a Pony card is found as well, and a card with neither trait is not offered", () => {
    const tab = table(EFFECTS, scene([CARD, PONYALLY, ITEM]));
    const bob = idsOf(tab, BOB);
    let run = used(play(begin(tab.state), tab, bob), tab, bob, "303074:response:1");
    if (run.state.window?.kind === "choose") run = answered(run, tab, idsOf(tab, PONYALLY));
    expect(handCodes(run, tab)).toContain(PONYALLY);
    expect(handCodes(run, tab)).not.toContain(CARD);
  });

  // No Mount or Pony in the deck: the Response is still offered, nothing is added, and the deck is shuffled (the reading in docs/brief.md).
  it("303074:A:1 Bob: offered with no Mount or Pony in the deck", () => {
    const tab = table(EFFECTS, scene([CARD, ITEM, ...Array.from({ length: 8 }, () => CARD)]));
    const bob = idsOf(tab, BOB);
    const before = deckOf(tab.state);
    const played = play(begin(tab.state), tab, bob);
    expect(triggers(played.state, tab)).toContain("303074:response:1");
    const run = used(played, tab, bob, "303074:response:1");
    expect(run.state.seats[0]?.hand.length).toBe(played.state.seats[0]?.hand.length);
    expect(deckOf(run.state)).not.toEqual(before);
    expect([...deckOf(run.state)].sort()).toEqual([...before].sort());
  });

  // Only Bob's own entry counts: another ally entering play does not offer it again.
  it("303074:A:1 Bob: not offered when another card enters play", () => {
    const tab = table(EFFECTS, { ...scene([MOUNT]), hand: [{ code: BOB, seat: 0 }, { code: PONYALLY, seat: 0 }] });
    const played = play(begin(tab.state), tab, idsOf(tab, PONYALLY));
    expect(triggers(played.state, tab)).not.toContain("303074:response:1");
  });
});

describe("Half-pint (303076)", () => {
  const scene = (extra: object = {}) => ({ heroes: [{ code: BREEHERO, seat: 0 }, { code: WARDEN, seat: 0 }], attached: [{ code: HALFPINT, host: BREEHERO }], playerDeck: fillers("card", 3), ...extra });
  /** The Refresh phase: the action window of the step. */
  const refreshed = (tab: Table): Table => ({ ...tab, state: { ...tab.state, phase: "Refresh", boundaryPhase: "Refresh", mode: "refresh", window: { kind: "pass" } } });
  const hurt = (tab: Table, id: string, damage: number): Table => ({ ...tab, state: updateCard(tab.state, id, { damage }) });
  /** The table in the Refresh phase with the Trinket in the discard pile and `damage` on Breehero. */
  const ready = (effects: readonly Effect[], damage: number, item = true) => {
    const base = table(effects, scene());
    const bree = idsOf(base, BREEHERO);
    const dropped = item ? discarded(hurt(base, bree, damage), [[ITEM, 0]]) : { tab: hurt(base, bree, damage), ids: [] };
    return { tab: refreshed(dropped.tab), bree, pint: idsOf(base, HALFPINT), item: dropped.ids[0] ?? "" };
  };

  // "Attach to a character.": a hero of any player and an ally may carry it, an enemy may not.
  // (An attachment with no restriction goes on a character as well, so this line has no check that fails without its record.)
  it("303076:A:1 Half-pint: attaches to a character and no other card", () => {
    const tab = table(EFFECTS, { heroes: [{ code: BREEHERO, seat: 0 }, { code: WARDEN, seat: 0 }], allies: [{ code: PONYALLY, seat: 0 }], engaged: [{ code: BRUTE, seat: 0 }], hand: [{ code: HALFPINT, seat: 0 }] });
    expect(hosts(tab, idsOf(tab, HALFPINT))).toEqual([idsOf(tab, BREEHERO), idsOf(tab, WARDEN), idsOf(tab, PONYALLY)].sort());
  });

  // "Refresh Action: Discard Half-pint to heal up to 2 damage from attached character. Then, put an Item attachment in your discard pile on the top of your deck.": 3 damage becomes 1, and the Trinket goes on the deck.
  lineSpec("303076:A:2", "Half-pint: heals 2 and puts an Item attachment from the discard pile on the deck", (effects) => {
    const { tab, bree, pint, item } = ready(effects, 3);
    let run = used(begin(tab.state), tab, pint, "303076:action:1");
    if (run.state.window?.kind === "choose") run = answered(run, tab, item);
    expect(run.state.cards[bree]?.damage).toBe(1);
    expect(run.state.seats[0]?.deck[0]).toBe(item);
    expect(run.state.cards[pint]?.zone).toBe("discard");
  });

  // Not offered outside the Refresh phase.
  it("303076:A:2 Half-pint: not offered in the planning phase", () => {
    const { tab, pint } = ready(EFFECTS, 3);
    const planning = { ...tab, state: { ...tab.state, phase: "Planning" as const, boundaryPhase: "Planning" as const, mode: "planning" as const } };
    expect(triggers(begin(planning.state).state, planning)).not.toContain("303076:action:1");
    expect(pint).not.toBe("");
  });

  // One damage on the character: "up to 2" heals it, and the Then goes on.
  it("303076:A:2 Half-pint: heals up to 2, so 1 damage heals fully", () => {
    const { tab, bree, pint, item } = ready(EFFECTS, 1);
    let run = used(begin(tab.state), tab, pint, "303076:action:1");
    if (run.state.window?.kind === "choose") run = answered(run, tab, item);
    expect(run.state.cards[bree]?.damage).toBe(0);
    expect(run.state.seats[0]?.deck[0]).toBe(item);
  });

  // No damage to heal: the Then still goes on (the reading in docs/brief.md) with the Trinket already in the discard pile.
  it("303076:A:2 Half-pint: heals nothing and still puts an Item attachment on the deck", () => {
    const { tab, bree, pint, item } = ready(EFFECTS, 0);
    let run = used(begin(tab.state), tab, pint, "303076:action:1");
    if (run.state.window?.kind === "choose") run = answered(run, tab, item);
    expect(run.state.cards[bree]?.damage).toBe(0);
    expect(run.state.seats[0]?.deck[0]).toBe(item);
  });

  // "attached character": on a card that is not a character (an enemy) the Action is not offered, damage and Item in the discard pile or not.
  it("303076:A:2 Half-pint: not offered when the host is not a character", () => {
    const base = table(EFFECTS, scene({ attached: [{ code: HALFPINT, host: BRUTE }], engaged: [{ code: BRUTE, seat: 0 }] }));
    const dropped = discarded({ ...base, state: updateCard(base.state, idsOf(base, BRUTE), { damage: 3 }) }, [[ITEM, 0]]);
    const tab = refreshed(dropped.tab);
    expect(triggers(begin(tab.state).state, tab)).not.toContain("303076:action:1");
  });

  // The ability must have the potential to change the game before the cost is paid (potential.ts): no damage and no Item attachment in the discard pile (Half-pint itself is not there yet) is not offered.
  it("303076:A:2 Half-pint: not offered when it could change nothing", () => {
    const { tab, pint } = ready(EFFECTS, 0, false);
    expect(() => used(begin(tab.state), tab, pint, "303076:action:1")).toThrow("would change nothing");
  });
});
