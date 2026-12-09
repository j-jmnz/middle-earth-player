// Rules: rr.discard-pile-and-victory-display, rr.attachment-cards, rr.unique-cards, rr.step-6-8b, rr.step-6-8-2 (data/rules/entries.json).
// Gaeronel (304101) and Glorfindel (304102) of The Glittering Caves (A Long-extended Party, fan-made: docs/brief.md, The Glittering Caves player card readings), written from their printed lines (data/printed/player-cards.json).
// The table kit is test/player-cards/tgc-kit.ts.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { begin, idsOf } from "../../../test/harness/scene.ts";
import { HUNTER, PIPE, BOTTOM, SEARCH, TWINS, BRUTE, DWARF, ELDER, EVENT, FALLEN, GAERONEL, GLORFINDEL, BALIN, GRUNT, HOBBIT, DELVE, ELFLING, LOOKOUT, NOLDOR, PLAIN, PURGE, TRINKET, WARRIOR, offeredLater, table, used } from "../../../test/player-cards/tgc-kit.ts";
import { answerFirst, attacking, chooseIfAsked, destroyed, discarded as piled, discarded, endRound, exhausted, passAll, play, sendUnledgered, stat } from "../../../test/harness/player-table.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";

describe("Gaeronel (304101:A:1)", () => {
  const scene = (extra: object = {}) => ({ heroes: [{ code: GAERONEL, seat: 0 }, { code: NOLDOR, seat: 0 }], ...extra });
  const stats = (tab: ReturnType<typeof table>, state = tab.state) => {
    const id = idsOf(tab, GAERONEL);
    const synced = syncConstants(state, tab.ctx);
    return [stat(synced, tab, id, "willpower"), stat(synced, tab, id, "attack"), stat(synced, tab, id, "defense")];
  };

  // "While there is a top card of your discard pile, Gaeronel gets +2 Willpower if it is an event": the top card is the last one put on the pile.
  lineSpec("304101:A:1", "Gaeronel: the top card of the pile gives +2 of the stat its type names", (effects) => {
    const tab = table(effects, scene());
    const [willpower, attack, defense] = stats(tab);
    const withEvent = discarded(tab, [[TRINKET, 0], [EVENT, 0]]);
    expect(stats(withEvent.tab)).toEqual([willpower + 2, attack, defense]);
    const withAlly = discarded(tab, [[EVENT, 0], [ELDER, 0]]);
    expect(stats(withAlly.tab)).toEqual([willpower, attack + 2, defense]);
    const withAttachment = discarded(tab, [[ELDER, 0], [TRINKET, 0]]);
    expect(stats(withAttachment.tab)).toEqual([willpower, attack, defense + 2]);
  });

  it("304101:A:1 Gaeronel: an empty pile and a hero card on top give nothing", () => {
    const tab = table(EFFECTS, scene());
    const plain = stats(tab);
    expect(stats(discarded(tab, [[FALLEN, 0]]).tab)).toEqual(plain);
    expect(stats(discarded(tab, [[EVENT, 0], [FALLEN, 0]]).tab)).toEqual(plain);
  });
});

describe("Glorfindel (304102:A:1, A:2)", () => {
  const scene = (engaged: readonly string[]) => ({ heroes: [{ code: GLORFINDEL, seat: 0 }, { code: WARRIOR, seat: 0 }], engaged: engaged.map((code) => ({ code, seat: 0 })) });
  // The damage on the enemy after the attack of `attackers` (Defense 0, so the damage is the attack strength).
  const damageDealt = (code: string, attackers: readonly string[], effects = EFFECTS): number => {
    const tab = table(effects, scene([code]));
    const enemy = idsOf(tab, code);
    const attackerIds = attackers.map((attacker) => idsOf(tab, attacker));
    const run = passAll(sendUnledgered(begin(attacking(tab.state)), { type: "DeclareAttackers", enemyId: enemy, attackerIds }, tab.ctx), tab.ctx, { responses: true });
    return run.state.cards[enemy]?.damage ?? 0;
  };

  // "+2 Attack while attacking alone": Glorfindel (Attack 3) alone strikes a non-unique enemy for 5; with the Warrior declared beside him the attack strength is 3 + 1 and he is not alone.
  lineSpec("304102:A:1", "Glorfindel: +2 Attack while attacking alone", (effects) => {
    expect(damageDealt(GRUNT, [GLORFINDEL], effects)).toBe(5);
    expect(damageDealt(GRUNT, [GLORFINDEL, WARRIOR], effects)).toBe(4);
  });

  // "+2 Attack while attacking a unique enemy": with the Warrior beside him (no "alone") a unique enemy takes 3 + 1 + 2; a non-unique one takes 4.
  lineSpec("304102:A:2", "Glorfindel: +2 Attack while attacking a unique enemy", (effects) => {
    expect(damageDealt(BRUTE, [GLORFINDEL, WARRIOR], effects)).toBe(6);
    expect(damageDealt(GRUNT, [GLORFINDEL, WARRIOR], effects)).toBe(4);
  });

  // The two bonuses stack (the publisher's "incredible seven attack"): alone against a unique enemy, 3 + 2 + 2.
  it("304102:A:1-2 Glorfindel: attacking a unique enemy alone gives both bonuses", () => {
    expect(damageDealt(BRUTE, [GLORFINDEL])).toBe(7);
  });

  // The bonus holds while attacking only (rr.step-6-8-2): outside the attack the stat is the printed 3.
  it("304102:A:1-2 Glorfindel: the bonus ends with the attack", () => {
    const tab = table(EFFECTS, scene([BRUTE]));
    const glorfindel = idsOf(tab, GLORFINDEL);
    expect(stat(tab.state, tab, glorfindel, "attack")).toBe(3);
    const run = passAll(sendUnledgered(begin(attacking(tab.state)), { type: "DeclareAttackers", enemyId: idsOf(tab, BRUTE), attackerIds: [glorfindel] }, tab.ctx), tab.ctx, { responses: true });
    expect(stat(run.state, tab, glorfindel, "attack")).toBe(3);
  });
});

describe("Harlond Lookout (304103:A:2)", () => {
  const scene = (extra: object = {}) => ({ heroes: [{ code: NOLDOR, seat: 0 }, { code: DWARF, seat: 0 }, { code: GAERONEL, seat: 0 }], allies: [{ code: LOOKOUT, seat: 0 }], ...extra });
  const destroyLookout = (tab: ReturnType<typeof table>) => destroyed(tab.state, tab, idsOf(tab, LOOKOUT));

  // "Response: After Harlond Lookout is destroyed, ready a character you control.": the Lookout lies in the discard pile when the Response is offered, and the hero it readies is the one the player picks.
  lineSpec("304103:A:2", "Harlond Lookout: after it is destroyed, ready a character you control", (effects) => {
    const base = table(effects, scene());
    const [noldor, lookout] = [idsOf(base, NOLDOR), idsOf(base, LOOKOUT)];
    const tab = exhausted(base, noldor);
    const run = destroyLookout(tab);
    expect(run.state.cards[lookout]?.zone).toBe("discard");
    expect(offeredLater(run, tab).offered).toContain("304103:response:1");
    const done = used(run, tab, lookout, "304103:response:1");
    expect(done.state.cards[noldor]?.exhausted).toBe(false);
  });

  // "ready a character you control": no exhausted character of the player's own, and a character of another player, are no reason to offer it (rr.triggered-ability).
  it("304103:A:2 Harlond Lookout: not offered when no character the player controls is exhausted", () => {
    const base = table(EFFECTS, scene({ seats: 2, heroes: [{ code: NOLDOR, seat: 0 }, { code: DWARF, seat: 1 }] }));
    const tab = exhausted(base, idsOf(base, DWARF));
    expect(offeredLater(destroyLookout(tab), tab).offered).not.toContain("304103:response:1");
    expect(offeredLater(destroyLookout(base), base).offered).not.toContain("304103:response:1");
  });

  // "destroyed" is damage: a Lookout that leaves play another way is not heard (rr.destroy).
  it("304103:A:2 Harlond Lookout: not offered when it is discarded and not destroyed", () => {
    const base = table(EFFECTS, scene({ hand: [{ code: PURGE, seat: 0 }] }));
    const tab = exhausted(base, idsOf(base, NOLDOR));
    const run = play(begin(tab.state), tab, idsOf(tab, PURGE));
    expect(run.state.cards[idsOf(tab, LOOKOUT)]?.zone).toBe("discard");
    expect(offeredLater(run, tab).offered).not.toContain("304103:response:1");
  });

  // The Lookout is the top card of the pile once the Response is used: Gaeronel is +2 Attack, an ally on top.
  it("304103:A:2 Harlond Lookout: lies on top of the pile after the ready (Gaeronel)", () => {
    const base = table(EFFECTS, scene());
    const [noldor, gaeronel] = [idsOf(base, NOLDOR), idsOf(base, GAERONEL)];
    const tab = exhausted(base, noldor);
    const run = used(destroyLookout(tab), tab, idsOf(tab, LOOKOUT), "304103:response:1");
    expect(stat(run.state, tab, gaeronel, "attack")).toBe(stat(tab.state, tab, gaeronel, "attack") + 2);
  });
});

describe("Balin (304104:A:2)", () => {
  const deck = [{ code: ELFLING, seat: 0 }, { code: HOBBIT, seat: 0 }, { code: ELFLING, seat: 0 }, { code: HOBBIT, seat: 0 }, { code: ELFLING, seat: 0 }];
  const scene = (extra: object = {}) => ({ heroes: [{ code: NOLDOR, seat: 0 }], allies: [{ code: BALIN, seat: 0 }], hand: [{ code: DELVE, seat: 0 }], playerDeck: deck, ...extra });
  const delve = (tab: ReturnType<typeof table>) => play(begin(tab.state), tab, idsOf(tab, DELVE));

  // "Response: After a card is discarded from your deck, ready Balin. (Limit once per round.)": heard after the first card of a discard of three, while the other two still lie in the deck.
  lineSpec("304104:A:2", "Balin: after a card is discarded from the top of your deck, ready him", (effects) => {
    const base = table(effects, scene());
    const balin = idsOf(base, BALIN);
    const tab = exhausted(base, balin);
    const run = delve(tab);
    expect(run.state.window?.kind).toBe("response");
    expect(run.state.seats[0]?.deck.length).toBe(4);
    const readied = used(run, tab, balin, "304104:response:1");
    expect(readied.state.cards[balin]?.exhausted).toBe(false);
  });

  // "(Limit once per round.)": the limit counts the use that readied him, so the next card of the same discard does not offer it a second time, though he is exhausted again; once the round has ended a discard offers it again.
  it("304104:A:2 Balin: a second use in the round is not offered again, he exhausted or not, and is offered in the next round", () => {
    const base = table(EFFECTS, scene({ hand: [{ code: DELVE, seat: 0 }, { code: DELVE, seat: 0 }] }));
    const balin = idsOf(base, BALIN);
    const tab = exhausted(base, balin);
    const [first, second] = tab.state.seats[0]?.hand ?? [];
    const readied = used(play(begin(tab.state), tab, first ?? ""), tab, balin, "304104:response:1");
    const again = exhausted({ ...tab, state: readied.state }, balin);
    expect(offeredLater({ state: again.state, steps: readied.steps }, again).offered).not.toContain("304104:response:1");
    const next = exhausted({ ...tab, state: endRound(again.state, tab).state }, balin);
    expect(next.state.round).toBe(1);
    expect(offeredLater(play(begin(next.state), next, second ?? ""), next).offered).toContain("304104:response:1");
  });

  // "from the top of your deck": a card that leaves the deck from the bottom, or one picked out of it, or a copy searched out, is not heard (rr.triggered-ability).
  const exhaustedBalin = (cards: readonly string[], extra: object = {}) => {
    const base = table(EFFECTS, scene({ hand: cards.map((code) => ({ code, seat: 0 })), ...extra }));
    return exhausted(base, idsOf(base, BALIN));
  };
  const offeredAfter = (code: string, extra: object = {}, pile: readonly string[] = []) => {
    const made = piled(exhaustedBalin([code], extra), pile.map((card) => [card, 0] as const));
    const tab = made.tab;
    return { tab, offered: offeredLater(answerFirst(play(begin(tab.state), tab, idsOf(tab, code)), tab), tab).offered };
  };

  it("304104:A:2 Balin: hears the top card of the deck and not the bottom card", () => {
    expect(offeredAfter(DELVE).offered).toContain("304104:response:1");
    const bottom = offeredAfter(BOTTOM);
    expect(bottom.tab.state.seats[0]?.deck).toHaveLength(5);
    expect(bottom.offered).not.toContain("304104:response:1");
  });

  // The stand-in Search lets the player pick any card of the deck: the top card is heard (it is a card discarded from the top), the card below it is not.
  it("304104:A:2 Balin: a card picked out of the deck below the top is not heard, the top card is", () => {
    const picked = (at: number) => {
      const tab = exhaustedBalin([SEARCH]);
      const run = play(begin(tab.state), tab, idsOf(tab, SEARCH));
      const card = tab.state.seats[0]?.deck[at] ?? "";
      expect(run.state.window).toMatchObject({ kind: "choose" });
      return offeredLater(chooseIfAsked(run, tab, card), tab).offered;
    };
    expect(picked(1)).not.toContain("304104:response:1");
    expect(picked(0)).toContain("304104:response:1");
  });

  // The copies of an ally of the pile that are searched out of the deck: the first copy lies below the top card here, so it is not heard.
  it("304104:A:2 Balin: copies searched out of the deck below the top are not heard", () => {
    const tab = piled(exhaustedBalin([TWINS], { playerDeck: [{ code: HOBBIT, seat: 0 }, ...deck] }), [[ELFLING, 0]]).tab;
    const run = answerFirst(play(begin(tab.state), tab, idsOf(tab, TWINS)), tab);
    expect(run.state.seats[0]?.deck[0]).toBeDefined();
    expect(offeredLater(run, tab).offered).not.toContain("304104:response:1");
  });

  // A card Hunter of Lamedon picks from the top of the deck and discards (05014:A:1, Pick top 1 then DiscardPicked) is the top card, so Balin hears it; a card picked from below the top (SEARCH) is not heard.
  it("304104:A:2 Balin: hears the top card that Hunter of Lamedon discards", () => {
    const base = table(EFFECTS, scene({ hand: [{ code: HUNTER, seat: 0 }], heroes: [{ code: NOLDOR, seat: 0 }, { code: PLAIN, seat: 0 }] }));
    const tab = exhausted(base, idsOf(base, BALIN));
    const hunter = idsOf(tab, HUNTER);
    const run = play(begin(tab.state), tab, hunter);
    expect(offeredLater(run, tab).offered).toContain("05014:response:1");
    const revealed = answerFirst(used(run, tab, hunter, "05014:response:1"), tab);
    expect(revealed.state.seats[0]?.discard.length).toBe(1);
    expect(offeredLater(revealed, tab).offered).toContain("304104:response:1");
  });

  // A ready Balin has nothing to ready: the Response is not offered (rr.triggered-ability).
  it("304104:A:2 Balin: not offered while he is ready", () => {
    const tab = table(EFFECTS, scene());
    expect(offeredLater(delve(tab), tab).offered).not.toContain("304104:response:1");
  });
});

// Balin's reading changes what the events carry, not what the older listeners hear: Dwarf Pipe (17007:A:2, "After a card is discarded from your deck") hears every deck discard, the bottom card, a picked card and a copy included.
describe("Dwarf Pipe hears every deck discard (17007:A:2)", () => {
  const deck = [{ code: ELFLING, seat: 0 }, { code: HOBBIT, seat: 0 }, { code: ELFLING, seat: 0 }, { code: HOBBIT, seat: 0 }];
  const offeredAfter = (code: string, pile: readonly string[] = []) => {
    const base = table(EFFECTS, { heroes: [{ code: DWARF, seat: 0 }], attached: [{ code: PIPE, host: DWARF }], hand: [{ code, seat: 0 }], playerDeck: deck });
    const tab = discarded(base, pile.map((card) => [card, 0] as const)).tab;
    return offeredLater(answerFirst(play(begin(tab.state), tab, idsOf(tab, code)), tab), tab).offered;
  };

  it.each([[DELVE, []], [BOTTOM, []], [SEARCH, []], [TWINS, [ELFLING]]] as const)("17007:A:2 Dwarf Pipe: offered after %s", (code, pile) => {
    expect(offeredAfter(code, pile)).toContain("17007:response:1");
  });
});
