// Rules: rr.play-and-put-into-play, rr.removed-from-game, rr.unique-cards, rr.cannot, rr.attachment-cards, rr.limits (data/rules/entries.json).
// Lay of the Nauglamír (304106), Onward Into Battle (304109) and Legacy of Gondolin (304110) of The Glittering Caves (A Long-extended Party, fan-made: docs/brief.md, The Glittering Caves player card readings).
// The table kit is test/player-cards/tgc-kit.ts.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { begin, idsOf } from "../../../test/harness/scene.ts";
import { DELVE, DELVER, DWARF, ELDER, ELFLING, EVENT, HOBBIT, LAY, LEGACY, LORD, NOLDOR, ONWARD, PLAIN, RELIC, SPIRIT, TRINKET, WARRIOR, table, used } from "../../../test/player-cards/tgc-kit.ts";
import { canPlay, choices, chooseIfAsked, discarded, enter, exhausted, hosts, play, sendUnledgered, triggers } from "../../../test/harness/player-table.ts";
import { playWindowReason } from "../../rules/player/planning.ts";
import { havenPlayRefusal } from "../../rules/families/eorl/havens/plays.ts";
import { legalIntents } from "../../rules/engine/reduce.ts";

describe("Lay of the Nauglamír (304106:A:2)", () => {
  // Top to bottom: Elfling, Elder, Lord, Delver, Hobbit, Spirit, Event, Trinket, Elfling, Elfling (discarded), then a Delver that stays in the deck.
  const deck = [ELFLING, ELDER, LORD, DELVER, HOBBIT, SPIRIT, EVENT, TRINKET, ELFLING, ELFLING, DELVER];
  const scene = (extra: object = {}) => ({ heroes: [{ code: NOLDOR, seat: 0 }, { code: PLAIN, seat: 0 }], hand: [{ code: LAY, seat: 0 }], playerDeck: deck.map((code) => ({ code, seat: 0 })), ...extra });
  // Answers every question the event asks with "done" (no ally chosen, no card shuffled back).
  const finish = (run: ReturnType<typeof play>, tab: ReturnType<typeof table>) => {
    let next = run;
    for (let guard = 0; guard < 6 && next.state.window?.kind === "choose"; guard += 1) next = chooseIfAsked(next, tab, "done");
    return next;
  };
  const codeOf = (tab: ReturnType<typeof table>, id: string) => tab.state.cards[id]?.code;

  // "Discard the top 10 cards of your deck. Choose up to 2 different Noldor or Dwarf allies discarded by this effect and put them into play. Each chosen ally must have a printed cost of 2 or less.": only the Elfling, the Elder and the Delver qualify (cost 3, a Hobbit, and the Spirit that cannot enter play do not).
  lineSpec("304106:A:2", "Lay of the Nauglamír: discard 10, put up to 2 Noldor or Dwarf allies of cost 2 or less into play, shuffle back any, remove it", (effects) => {
    const tab = table(effects, scene());
    const run = play(begin(tab.state), tab, idsOf(tab, LAY));
    expect(run.state.seats[0]?.deck).toHaveLength(1);
    const options = choices(run.state, tab);
    expect(options.filter((option) => option !== "done").map((id) => codeOf({ ...tab, state: run.state }, id)).sort()).toEqual([DELVER, ELDER, ELFLING]);
    const [elfling, elder] = options;
    const second = chooseIfAsked(run, tab, elder ?? "");
    expect(choices(second.state, tab)).not.toContain(elder);
    const third = chooseIfAsked(second, tab, elfling ?? "");
    const done = finish(third, tab);
    expect([elder, elfling].map((id) => done.state.cards[id ?? ""]?.zone)).toEqual(["play", "play"]);
    expect(done.state.cards[idsOf(tab, LAY)]?.zone).toBe("removed");
  });

  // "Remove Lay of the Nauglamír from the game": it is never in the discard pile, so Gaeronel sees no event on top.
  it("304106:A:2 Lay of the Nauglamír: removed from the game after it resolves, with no ally chosen too", () => {
    const tab = table(EFFECTS, scene());
    const lay = idsOf(tab, LAY);
    const run = finish(play(begin(tab.state), tab, lay), tab);
    expect(run.state.cards[lay]?.zone).toBe("removed");
    expect(run.state.seats[0]?.discard).not.toContain(lay);
  });

  // "up to 2 different ... allies": different means two distinct cards, so two copies of one non-unique ally may both be chosen (research-2: the official cards use "different" for distinct targets; a title is named where one is meant), and one card is never chosen twice.
  it("304106:A:2 Lay of the Nauglamír: two copies of one non-unique ally may both be put into play", () => {
    const twins = [DELVER, DELVER, LORD, HOBBIT, SPIRIT, EVENT, TRINKET, LORD, LORD, LORD, ELFLING];
    const tab = table(EFFECTS, scene({ playerDeck: twins.map((code) => ({ code, seat: 0 })) }));
    const run = play(begin(tab.state), tab, idsOf(tab, LAY));
    // The window lists one of two identical copies; once it is chosen the other copy is still a choice, and the one chosen is not.
    const [one] = choices(run.state, tab).filter((option) => option !== "done");
    expect(run.state.cards[one ?? ""]?.code).toBe(DELVER);
    const second = chooseIfAsked(run, tab, one ?? "");
    const [two] = choices(second.state, tab).filter((option) => option !== "done");
    expect(two).not.toBe(one);
    expect(second.state.cards[two ?? ""]?.code).toBe(DELVER);
    const done = finish(chooseIfAsked(second, tab, two ?? ""), tab);
    expect([one, two].map((id) => done.state.cards[id ?? ""]?.zone)).toEqual(["play", "play"]);
  });

  // A unique ally already in play cannot be put into play a second time (rr.unique-cards).
  it("304106:A:2 Lay of the Nauglamír: a unique ally already in play is not a choice", () => {
    const tab = table(EFFECTS, scene({ allies: [{ code: ELDER, seat: 0 }] }));
    const run = play(begin(tab.state), tab, idsOf(tab, LAY));
    const offered = choices(run.state, tab).filter((option) => option !== "done").map((id) => run.state.cards[id]?.code);
    expect(offered).not.toContain(ELDER);
  });
});

describe("Legacy of Gondolin (304110:A:1 to A:3)", () => {
  const scene = (extra: object = {}) => ({ seats: 2 as const, heroes: [{ code: NOLDOR, seat: 0 }, { code: PLAIN, seat: 0 }, { code: DWARF, seat: 1 }, { code: WARRIOR, seat: 1 }], attached: [{ code: LEGACY, host: NOLDOR }], playerDeck: [{ code: LORD, seat: 0 }, { code: LORD, seat: 0 }], ...extra });
  const hand = (...codes: string[]) => codes.map((code) => ({ code, seat: 0 }));

  // "Attach to a Noldor hero you control. Limit 1 per hero.": a Noldor hero of the player, no other hero, and not the hero that holds one.
  lineSpec("304110:A:1", "Legacy of Gondolin: attaches to a Noldor hero the player controls", (effects) => {
    const tab = table(effects, { seats: 2, heroes: [{ code: NOLDOR, seat: 0 }, { code: PLAIN, seat: 0 }, { code: NOLDOR, seat: 1 }], hand: hand(LEGACY, LEGACY) });
    const [first, second] = tab.ids[LEGACY] ?? [];
    expect(hosts(tab, first ?? "")).toEqual([tab.ids[NOLDOR]?.[0]]);
    const played = play(begin(tab.state), tab, first ?? "", tab.ids[NOLDOR]?.[0]);
    expect(hosts(tab, second ?? "", played.state)).toEqual([]);
  });

  // "Limit 1 per hero.": a second Legacy is offered for the other Noldor hero, never again for the hero that holds one.
  it("304110:A:1 Legacy of Gondolin: a second Legacy is offered for another Noldor hero and not again for the same hero", () => {
    const tab = table(EFFECTS, { heroes: [{ code: NOLDOR, seat: 0 }, { code: NOLDOR, seat: 0 }], hand: hand(LEGACY, LEGACY).map((card) => ({ ...card, seat: 0 })) });
    const [first, second] = tab.ids[LEGACY] ?? [];
    const [one, two] = tab.ids[NOLDOR] ?? [];
    const played = play(begin(tab.state), tab, first ?? "", one);
    expect(hosts(tab, second ?? "", played.state)).toEqual([two]);
  });

  // "You cannot play allies or attachments from your hand unless you have 2 or fewer cards in your hand.": the card being played counts, so 2 in hand play and 3 do not.
  lineSpec("304110:A:2", "Legacy of Gondolin: no ally or attachment from the hand with more than 2 cards in it", (effects) => {
    const few = table(effects, scene({ hand: hand(ELFLING, DELVE) }));
    expect(canPlay(few.state, few, idsOf(few, ELFLING))).toBe(true);
    const many = table(effects, scene({ hand: hand(ELFLING, DELVE, TRINKET) }));
    expect(canPlay(many.state, many, idsOf(many, ELFLING))).toBe(false);
    expect(canPlay(many.state, many, idsOf(many, TRINKET))).toBe(false);
    // An event is not barred, and a hero's own player is the only one the card names ("you").
    expect(canPlay(many.state, many, idsOf(many, DELVE))).toBe(true);
  });

  it("304110:A:2 Legacy of Gondolin: another player's hand is not counted or barred", () => {
    const tab = table(EFFECTS, scene({ heroes: [{ code: NOLDOR, seat: 0 }, { code: PLAIN, seat: 0 }, { code: PLAIN, seat: 1 }], hand: [...hand(DELVE), { code: ELFLING, seat: 1 }, { code: ELFLING, seat: 1 }, { code: ELFLING, seat: 1 }] }));
    const other = { ...tab.state, activeSeat: 1, planningSeat: 1 };
    const elfling = tab.ids[ELFLING]?.[0] ?? "";
    expect(playWindowReason(other, elfling, tab.ctx)).toBeNull();
    expect(legalIntents(other, tab.ctx).some((intent) => intent.type === "PlayCard" && intent.cardId === elfling)).toBe(true);
  });

  // The words of a refusal name the hand that holds the card, not the active seat's: seat 0's hand of 3 bars its Elfling while seat 1 is the active seat.
  it("304110:A:2 Legacy of Gondolin: the refusal reads the hand of the card's own seat", () => {
    const tab = table(EFFECTS, scene({ hand: hand(ELFLING, DELVE, TRINKET) }));
    const other = { ...tab.state, activeSeat: 1, planningSeat: 1 };
    expect(havenPlayRefusal(other, idsOf(tab, ELFLING), tab.ctx)).toBe("You cannot play allies or attachments from a hand of more than 2 cards");
  });

  // An attachment played from the discard pile is not played from the hand (Relic of Nargothrond).
  it("304110:A:2 Legacy of Gondolin: a card played from the discard pile is not barred", () => {
    const base = table(EFFECTS, scene({ heroes: [{ code: NOLDOR, seat: 0 }, { code: WARRIOR, seat: 0 }, { code: DWARF, seat: 1 }], hand: hand(ELFLING, DELVE, TRINKET) }));
    const { tab, ids } = discarded(base, [[RELIC, 0]]);
    expect(canPlay(tab.state, tab, ids[0] ?? "")).toBe(true);
  });

  // "Exhaust Legacy of Gondolin to either draw 1 card or discard Legacy of Gondolin.": the cost is paid, then the player chooses.
  lineSpec("304110:A:3", "Legacy of Gondolin: exhaust it to draw 1 card or discard it", (effects) => {
    const tab = table(effects, scene({ hand: hand(DELVE), playerDeck: hand(ELFLING, LORD) }));
    const legacy = idsOf(tab, LEGACY);
    const asked = used(begin(tab.state), tab, legacy, "304110:action:1");
    expect(asked.state.cards[legacy]?.exhausted).toBe(true);
    expect(choices(asked.state, tab).sort()).toEqual(["discard", "draw"]);
    const drawn = sendUnledgered(asked, { type: "Choose", optionId: "draw" }, tab.ctx);
    expect(drawn.state.seats[0]?.hand).toHaveLength(2);
    const dropped = sendUnledgered(used(begin(tab.state), tab, legacy, "304110:action:1"), { type: "Choose", optionId: "discard" }, tab.ctx);
    expect(dropped.state.cards[legacy]?.zone).toBe("discard");
  });

  // An empty deck gives no draw: the discard is the only choice, so the card goes.
  it("304110:A:3 Legacy of Gondolin: with an empty deck only the discard is offered", () => {
    const tab = table(EFFECTS, scene({ hand: hand(DELVE), playerDeck: [] }));
    const legacy = idsOf(tab, LEGACY);
    const run = used(begin(tab.state), tab, legacy, "304110:action:1");
    expect(run.state.cards[legacy]?.zone).toBe("discard");
  });

  // An exhausted Legacy cannot pay its cost.
  it("304110:A:3 Legacy of Gondolin: not offered while exhausted", () => {
    const base = table(EFFECTS, scene({ hand: hand(DELVE), playerDeck: hand(ELFLING) }));
    const tab = exhausted(base, idsOf(base, LEGACY));
    expect(triggers(begin(tab.state).state, tab)).not.toContain("304110:action:1");
  });
});

describe("Onward Into Battle (304109:A:1, A:2)", () => {
  const scene = (extra: object = {}) => ({ seats: 2 as const, heroes: [{ code: WARRIOR, seat: 0 }, { code: NOLDOR, seat: 0 }, { code: WARRIOR, seat: 1 }], hand: [{ code: ONWARD, seat: 0 }], ...extra });

  // "Attach to a Warrior hero.": any player's Warrior hero, and no other character.
  lineSpec("304109:A:1", "Onward Into Battle: attaches to a Warrior hero", (effects) => {
    const tab = table(effects, scene({ allies: [{ code: ELFLING, seat: 0 }] }));
    expect(hosts(tab, idsOf(tab, ONWARD)).sort()).toEqual([...(tab.ids[WARRIOR] ?? [])].sort());
  });

  // "Encounter Action: Exhaust Onward Into Battle to ready attached hero.": offered in an action window of the encounter phase only, and with the hero exhausted.
  lineSpec("304109:A:2", "Onward Into Battle: in the encounter phase, exhaust it to ready the attached hero", (effects) => {
    const base = table(effects, scene({ hand: [], attached: [{ code: ONWARD, host: WARRIOR }] }));
    const [warrior] = base.ids[WARRIOR] ?? [];
    const tab = exhausted(base, warrior ?? "");
    const onward = idsOf(tab, ONWARD);
    expect(triggers(enter(tab.state, tab, "optionalEngage").state, tab)).toContain("304109:action:1");
    expect(triggers(begin(tab.state).state, tab)).not.toContain("304109:action:1");
    const done = used(enter(tab.state, tab, "optionalEngage"), tab, onward, "304109:action:1");
    expect(done.state.cards[warrior ?? ""]?.exhausted).toBe(false);
    expect(done.state.cards[onward]?.exhausted).toBe(true);
  });

  it("304109:A:2 Onward Into Battle: not offered when the attached hero is ready", () => {
    const tab = table(EFFECTS, scene({ hand: [], attached: [{ code: ONWARD, host: WARRIOR }] }));
    expect(triggers(enter(tab.state, tab, "optionalEngage").state, tab)).not.toContain("304109:action:1");
  });
});
