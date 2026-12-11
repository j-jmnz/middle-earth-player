// Rules: rr.response, rr.action, rr.limits, rr.search, rr.attachment-cards, rr.restricted, rr.cost, rr.exhaust, rr.lasting-effects (data/rules/entries.json).
// The player cards of The Shire's Reckoning (307001 to 307023; A Long-extended Party, fan-made: docs/brief.md, Fan-made content), each printed line tested from the words on the card
// (data/printed/player-cards.json, read against the publisher's pictures). The table kit is test/player-cards/tsr-kit.ts.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { heldAmount, updateCard } from "../../rules/core/state.ts";
import { hasTrait } from "../../rules/interpret/conditions.ts";
import { destroyCard } from "../../rules/core/destroy.ts";
import { settle } from "../../rules/engine/machine.ts";
import { begin, idsOf, send } from "../../../test/harness/scene.ts";
import { atDefense, canPlay, choices, chooseIfAsked, attach, combat, destroyed, discarded as discardedTo, enter, fillers, hosts, passAll, play, stat, threatened, triggers } from "../../../test/harness/player-table.ts";
import { BELL, BILBO, BILBO_HERO, BURGLAR, CARD, DAUGHTER, ELENA, ENT, FATTY, FOE1, FRODO, GEAR, GOLDBERRY, HEY_DOL, HOBBIT, HORN, ITEM, LAMENTER, LOBELIA, LYRE, MOUNT, PARTY, PLACE, SING, SLAYING, SLUMBER, SPIRIT, SPOONS, TOM, WALKING_SONG, WARRIOR, WEAK, started, table, trigger } from "../../../test/player-cards/tsr-kit.ts";

const hand = (state: { seats: readonly { hand: readonly string[] }[]; cards: Record<string, { code: string }> }, seat = 0): string[] => (state.seats[seat]?.hand ?? []).map((id) => state.cards[id]?.code ?? "");

describe("Elena (307001:A:1, A:2)", () => {
  // "Reduce the cost of each Instrument attachment you play by 1.": the Wooden Lyre (cost 2) costs 1; an Item that is no Instrument costs its full 2.
  lineSpec("307001:A:1", "Elena: each Instrument attachment you play costs 1 less", (effects) => {
    const tab = table(effects, { heroes: [{ code: ELENA, seat: 0 }], hand: [{ code: LYRE, seat: 0 }, { code: ITEM, seat: 0 }] });
    const elena = idsOf(tab, ELENA);
    const lyre = play(begin(tab.state), tab, idsOf(tab, LYRE), elena);
    expect(lyre.state.cards[elena]?.resources).toBe(5);
    const item = play(begin(tab.state), tab, idsOf(tab, ITEM), elena);
    expect(item.state.cards[elena]?.resources).toBe(4);
  });

  // "Setup: Search your deck for an Instrument attachment and add it to your hand. Shuffle your deck.": the opening hand of 7 and the Lyre fetched make 8 cards; a non-Instrument attachment is not taken.
  lineSpec("307001:A:2", "Elena: setup adds an Instrument attachment from the deck to the hand", (effects) => {
    const { state } = started(effects, [ELENA], [LYRE, ITEM, ...fillers(CARD, 24).map((entry) => entry.code)]);
    expect(hand(state)).toHaveLength(8);
    expect(hand(state)).toContain(LYRE);
    expect(state.seats[0]?.deck.map((id) => state.cards[id]?.code)).toContain(ITEM);
  });
});

describe("Tom Bombadil (307002:A:1, A:2)", () => {
  // "X is the number of Song cards attached to Tom Bombadil.": his Willpower X is 0 with no Song and 2 with two Song attachments; a Song attached to Elena does not count.
  lineSpec("307002:A:1", "Tom Bombadil: his Willpower is the number of Song cards attached to him", (effects) => {
    const bare = table(effects, { heroes: [{ code: TOM, seat: 0 }, { code: ELENA, seat: 0 }], attached: [{ code: WALKING_SONG, host: ELENA }] });
    expect(stat(begin(bare.state).state, bare, idsOf(bare, TOM), "willpower")).toBe(0);
    const tab = table(effects, { heroes: [{ code: TOM, seat: 0 }, { code: ELENA, seat: 0 }], attached: [{ code: WALKING_SONG, host: TOM }, { code: WALKING_SONG, host: TOM }] });
    expect(stat(begin(tab.state).state, tab, idsOf(tab, TOM), "willpower")).toBe(2);
  });

  // "Response: After you play a Song card, either deal 2 damage to an enemy engaged with a player or heal 2 damage from a character. (Limit once per phase.)":
  // a Song attachment played and a Song event resolved both open the Response; the damage option hits the engaged enemy, the heal option heals a damaged hero;
  // the one use per phase is shared by both triggers.
  lineSpec("307002:A:2", "Tom Bombadil: after a Song card is played, 2 damage to an engaged enemy or heal 2, once per phase", (effects) => {
    const tab = table(effects, { heroes: [{ code: TOM, seat: 0 }, { code: ELENA, seat: 0 }, { code: GOLDBERRY, seat: 0 }], hand: [{ code: WALKING_SONG, seat: 0 }, { code: HEY_DOL, seat: 0 }], engaged: [{ code: WEAK, seat: 0 }] });
    const [tom, elena, foe, bell, dol] = [idsOf(tab, TOM), idsOf(tab, ELENA), idsOf(tab, WEAK), idsOf(tab, WALKING_SONG), idsOf(tab, HEY_DOL)];
    let run = play(begin(tab.state), tab, bell, elena);
    expect(triggers(run.state, tab)).toContain("307002:response:1");
    run = trigger(run, tab, tom, "307002:response:1");
    // Only the damage option is open, so it resolves without a question.
    expect(run.state.cards[foe]?.damage).toBe(2);
    // The limit is spent for the phase: the Song event resolving does not offer the Response again.
    run = play(run, tab, dol);
    run = choices(run.state, tab).includes("decline") ? send(run, { type: "Choose", optionId: "decline" }, tab.ctx) : run;
    expect(triggers(run.state, tab)).not.toContain("307002:response:2");
    expect(triggers(run.state, tab)).not.toContain("307002:response:1");
    // A fresh table: the Song event alone opens the second trigger, and with no enemy engaged the heal option is the only one, on a damaged hero.
    const heal = table(effects, { heroes: [{ code: TOM, seat: 0 }, { code: ELENA, seat: 0 }], hand: [{ code: HEY_DOL, seat: 0 }] });
    const hurt = { ...heal, state: updateCard(heal.state, idsOf(heal, ELENA), { damage: 1 }) };
    let second = play(begin(hurt.state), hurt, idsOf(hurt, HEY_DOL));
    second = choices(second.state, hurt).includes("decline") ? send(second, { type: "Choose", optionId: "decline" }, hurt.ctx) : second;
    expect(triggers(second.state, hurt)).toContain("307002:response:2");
    second = trigger(second, hurt, idsOf(hurt, TOM), "307002:response:2");
    expect(second.state.cards[idsOf(hurt, ELENA)]?.damage).toBe(0);
  });
});

describe("Goldberry (307003:A:1)", () => {
  // "Minstrel characters with at least 1 Song attachment do not exhaust to quest.": Goldberry (Minstrel) with a Song attachment stays ready when committed;
  // Elena (Minstrel, no Song) and a Hobbit hero with a Song attachment (not a Minstrel) exhaust.
  lineSpec("307003:A:1", "Goldberry: a Minstrel with a Song attachment does not exhaust to quest", (effects) => {
    const tab = table(effects, { start: "quest", heroes: [{ code: GOLDBERRY, seat: 0 }, { code: ELENA, seat: 0 }, { code: HOBBIT, seat: 0 }], attached: [{ code: WALKING_SONG, host: GOLDBERRY }, { code: WALKING_SONG, host: HOBBIT }] });
    const [goldberry, elena, hobbit] = [idsOf(tab, GOLDBERRY), idsOf(tab, ELENA), idsOf(tab, HOBBIT)];
    const run = send(begin(tab.state), { type: "Commit", cardIds: [goldberry, elena, hobbit] }, tab.ctx);
    expect(run.state.cards[goldberry]?.committed).toBe(true);
    expect(run.state.cards[goldberry]?.exhausted).toBe(false);
    expect(run.state.cards[elena]?.exhausted).toBe(true);
    expect(run.state.cards[hobbit]?.exhausted).toBe(true);
  });
});

describe("An Unexpected Party (307005:A:1)", () => {
  // "Search the top 10 cards of your deck for up to 2 cards with the Song, Instrument, or Minstrel trait and add them to your hand. Shuffle the other cards back into your deck.":
  // of the top 10 the Lyre (Instrument), a Song and Bilbo (Minstrel) are offered; two are taken; the Song in the 11th place and the Item are out of reach.
  lineSpec("307005:A:1", "An Unexpected Party: up to 2 Song, Instrument or Minstrel cards of the top 10", (effects) => {
    const deck = [LYRE, WALKING_SONG, BILBO, ...Array.from({ length: 7 }, () => CARD), HEY_DOL, ITEM].map((code) => ({ code, seat: 0 }));
    const tab = table(effects, { heroes: [{ code: ELENA, seat: 0 }], hand: [{ code: PARTY, seat: 0 }], playerDeck: deck });
    let run = play(begin(tab.state), tab, idsOf(tab, PARTY));
    expect(choices(run.state, tab)).toEqual([idsOf(tab, LYRE), idsOf(tab, WALKING_SONG), idsOf(tab, BILBO), "done"]);
    run = send(run, { type: "Choose", optionId: idsOf(tab, LYRE) }, tab.ctx);
    run = send(run, { type: "Choose", optionId: idsOf(tab, BILBO) }, tab.ctx);
    expect(hand(run.state).sort()).toEqual([LYRE, BILBO]);
    expect(run.state.window?.kind).not.toBe("choose");
    expect(run.state.seats[0]?.deck).toHaveLength(10);
  });
});

describe("Song of Slumber (307006:A:1, A:2)", () => {
  // "Play only if you control a Minstrel hero.": with Elena (Minstrel) the event is offered in the combat phase; with Pal (Leadership, no Minstrel) only it is not.
  lineSpec("307006:A:1", "Song of Slumber: play only if you control a Minstrel hero", (effects) => {
    const withMinstrel = table(effects, { heroes: [{ code: ELENA, seat: 0 }], hand: [{ code: SLUMBER, seat: 0 }], engaged: [{ code: WEAK, seat: 0 }] });
    expect(canPlay(combat(withMinstrel.state, withMinstrel).state, withMinstrel, idsOf(withMinstrel, SLUMBER))).toBe(true);
    const without = table(effects, { heroes: [{ code: "pal", seat: 0 }], hand: [{ code: SLUMBER, seat: 0 }], engaged: [{ code: WEAK, seat: 0 }] });
    expect(canPlay(combat(without.state, without).state, without, idsOf(without, SLUMBER))).toBe(false);
  });

  // "Combat Action: Choose up to 2 enemies engaged with you. Those enemies cannot attack you this phase.": of three engaged enemies two are chosen; only the third attacks.
  lineSpec("307006:A:2", "Song of Slumber: up to 2 chosen enemies cannot attack you this phase", (effects) => {
    const tab = table(effects, { heroes: [{ code: ELENA, seat: 0 }], hand: [{ code: SLUMBER, seat: 0 }], engaged: [{ code: WEAK, seat: 0 }, { code: WEAK, seat: 0 }, { code: WEAK, seat: 0 }] });
    const [first, second, third] = tab.ids[WEAK] ?? [];
    let run = play(combat(tab.state, tab), tab, idsOf(tab, SLUMBER));
    expect(choices(run.state, tab)).toEqual([first, second, third, "done"]);
    run = send(run, { type: "Choose", optionId: first ?? "" }, tab.ctx);
    run = send(run, { type: "Choose", optionId: second ?? "" }, tab.ctx);
    run = passAll(run, tab.ctx);
    expect(run.state.window?.kind).toBe("defense");
    expect(run.state.pendingAttack?.enemyId).toBe(third);
  });
});

describe("Songs of Slaying (307007:A:1)", () => {
  // "Action: Each Minstrel character gets +1 Attack until the end of the phase. Each character with a Song attachment gets +1 Attack until the end of the phase.": Elena (Minstrel) +1;
  // the Warrior with a Song attachment +1; Goldberry (both) +2; Lobelia (neither) +0. The bonus is gone when the round has ended.
  lineSpec("307007:A:1", "Songs of Slaying: Minstrels and Song bearers get +1 Attack until the end of the phase", (effects) => {
    const tab = table(effects, { heroes: [{ code: ELENA, seat: 0 }, { code: WARRIOR, seat: 0 }, { code: GOLDBERRY, seat: 0 }, { code: LOBELIA, seat: 0 }], hand: [{ code: SLAYING, seat: 0 }], attached: [{ code: WALKING_SONG, host: WARRIOR }, { code: WALKING_SONG, host: GOLDBERRY }] });
    const [elena, warrior, goldberry, lobelia] = [ELENA, WARRIOR, GOLDBERRY, LOBELIA].map((code) => idsOf(tab, code));
    const before = [elena, warrior, goldberry, lobelia].map((id) => stat(tab.state, tab, id, "attack"));
    const run = play(begin(tab.state), tab, idsOf(tab, SLAYING));
    expect([elena, warrior, goldberry, lobelia].map((id) => stat(run.state, tab, id, "attack") - (before[[elena, warrior, goldberry, lobelia].indexOf(id)] ?? 0))).toEqual([1, 1, 2, 0]);
    expect(stat(endRoundOf(run.state, tab), tab, elena, "attack")).toBe(before[0]);
  });
});

describe("Wooden Lyre (307008:A:1, A:2)", () => {
  // "Attach to a Leadership or Minstrel hero.": Elena (Leadership, Minstrel), Tom (Lore, Minstrel) and Pal (Leadership) are offered; Lobelia (Tactics, Hobbit) is not.
  lineSpec("307008:A:1", "Wooden Lyre: attach to a Leadership or Minstrel hero", (effects) => {
    const tab = table(effects, { heroes: [{ code: ELENA, seat: 0 }, { code: TOM, seat: 0 }, { code: "pal", seat: 0 }, { code: LOBELIA, seat: 0 }], hand: [{ code: LYRE, seat: 0 }] });
    expect(hosts(tab, idsOf(tab, LYRE))).toEqual([ELENA, TOM, "pal"].map((code) => idsOf(tab, code)).sort());
  });

  // "Action: Exhaust an Instrument attachment to give a character defending an attack +1 Defense for that attack.": Elena defends; the Lyre exhausts; she has +1 Defense, gone after the attack.
  lineSpec("307008:A:2", "Wooden Lyre: exhaust an Instrument attachment, a defender gets +1 Defense for the attack", (effects) => {
    const tab = table(effects, { heroes: [{ code: ELENA, seat: 0 }], engaged: [{ code: WEAK, seat: 0 }], attached: [{ code: LYRE, host: ELENA }] });
    const [elena, lyre] = [idsOf(tab, ELENA), idsOf(tab, LYRE)];
    let run = send(atDefense(tab), { type: "DeclareDefender", defenderId: elena }, tab.ctx);
    expect(triggers(run.state, tab)).toContain("307008:action:1");
    const before = stat(run.state, tab, elena, "defense");
    run = trigger(run, tab, lyre, "307008:action:1");
    expect(run.state.cards[lyre]?.exhausted).toBe(true);
    expect(stat(run.state, tab, elena, "defense")).toBe(before + 1);
    expect(triggers(run.state, tab)).not.toContain("307008:action:1");
  });
});

describe("Hey Dol! Merry Dol! (307010:A:1)", () => {
  // "Action: Reduce your threat by 1. Then, if this is the first time you played a copy of Hey Dol! Merry Dol! this round, you may exhaust a Minstrel hero to return it to your hand.":
  // the first play lowers the threat by 1, exhausts Tom and returns the event; the second play lowers the threat again and offers no return.
  lineSpec("307010:A:1", "Hey Dol! Merry Dol!: reduce threat by 1, the first copy this round returns to the hand", (effects) => {
    const tab = threatened(table(effects, { heroes: [{ code: TOM, seat: 0 }], hand: [{ code: HEY_DOL, seat: 0 }] }), 30);
    const [tom, card] = [idsOf(tab, TOM), idsOf(tab, HEY_DOL)];
    let run = play(begin(tab.state), tab, card);
    expect(run.state.seats[0]?.threat).toBe(29);
    expect(choices(run.state, tab)).toEqual(["return", "decline"]);
    run = send(run, { type: "Choose", optionId: "return" }, tab.ctx);
    expect(run.state.cards[tom]?.exhausted).toBe(true);
    expect(run.state.cards[card]?.zone).toBe("hand");
    run = play({ ...run, state: updateCard(run.state, tom, { exhausted: false }) }, tab, card);
    expect(run.state.seats[0]?.threat).toBe(28);
    expect(run.state.window?.kind).not.toBe("choose");
    expect(run.state.cards[card]?.zone).toBe("discard");
  });

  // No ready Minstrel hero (Tom is exhausted, the other hero is no Minstrel): the event is played, the threat falls, and it goes to the discard pile.
  it("307010:A:1 Hey Dol! Merry Dol!: no ready Minstrel hero, no return", () => {
    const scene = threatened(table(EFFECTS, { heroes: [{ code: TOM, seat: 0 }, { code: HOBBIT, seat: 0 }], hand: [{ code: HEY_DOL, seat: 0 }] }), 30);
    const tab = { ...scene, state: updateCard(scene.state, idsOf(scene, TOM), { exhausted: true }) };
    const run = play(begin(tab.state), tab, idsOf(tab, HEY_DOL));
    expect(run.state.seats[0]?.threat).toBe(29);
    expect(run.state.cards[idsOf(tab, HEY_DOL)]?.zone).toBe("discard");
  });
});

describe("Fatty Lumpkin (307011:A:1, A:2)", () => {
  // "Attach to Tom Bombadil or a Hobbit character.": Tom and the Hobbit hero are offered; Elena is not.
  lineSpec("307011:A:1", "Fatty Lumpkin: attach to Tom Bombadil or a Hobbit character", (effects) => {
    const tab = table(effects, { heroes: [{ code: TOM, seat: 0 }, { code: HOBBIT, seat: 0 }, { code: ELENA, seat: 0 }], hand: [{ code: FATTY, seat: 0 }] });
    expect(hosts(tab, idsOf(tab, FATTY))).toEqual([TOM, HOBBIT].map((code) => idsOf(tab, code)).sort());
  });

  // "Action: Exhaust Fatty Lumpkin to ready a character you control with a Mount attachment.": Elena, exhausted with a Mount, is readied; Tom, exhausted with no Mount, is not offered.
  lineSpec("307011:A:2", "Fatty Lumpkin: exhaust it to ready a character with a Mount attachment", (effects) => {
    const scene = table(effects, { heroes: [{ code: TOM, seat: 0 }, { code: HOBBIT, seat: 0 }, { code: ELENA, seat: 0 }], attached: [{ code: FATTY, host: TOM }, { code: MOUNT, host: ELENA }] });
    const [tom, elena, fatty] = [idsOf(scene, TOM), idsOf(scene, ELENA), idsOf(scene, FATTY)];
    const tab = { ...scene, state: [tom, elena, idsOf(scene, HOBBIT)].reduce((state, id) => ({ ...state, cards: { ...state.cards, [id]: { ...state.cards[id]!, exhausted: true } } }), scene.state) };
    let run = trigger(begin(tab.state), tab, fatty, "307011:action:1");
    expect(choices(run.state, tab).sort()).toEqual([elena, tom].sort());
    run = send(run, { type: "Choose", optionId: elena }, tab.ctx);
    expect(run.state.cards[fatty]?.exhausted).toBe(true);
    expect(run.state.cards[elena]?.exhausted).toBe(false);
    expect(run.state.cards[idsOf(tab, HOBBIT)]?.exhausted).toBe(true);
  });
});

describe("Bronze Bell (307012:A:1, A:2)", () => {
  // "Attach to a Lore or Minstrel hero.": Elena (Minstrel), Tom (Lore, Minstrel) and the Hobbit hero (Lore) are offered; Lobelia (Tactics) is not.
  lineSpec("307012:A:1", "Bronze Bell: attach to a Lore or Minstrel hero", (effects) => {
    const tab = table(effects, { heroes: [{ code: ELENA, seat: 0 }, { code: TOM, seat: 0 }, { code: HOBBIT, seat: 0 }, { code: LOBELIA, seat: 0 }], hand: [{ code: BELL, seat: 0 }] });
    expect(hosts(tab, idsOf(tab, BELL))).toEqual([ELENA, TOM, HOBBIT].map((code) => idsOf(tab, code)).sort());
  });

  // "Action: Exhaust an Instrument attachment to choose a player. Each enemy engaged with that player gets -1 Defense until the end of the phase.": the second player is chosen;
  // only the enemy engaged with that player loses 1 Defense; the Bell exhausts; the loss is gone at the end of the round.
  lineSpec("307012:A:2", "Bronze Bell: each enemy engaged with the chosen player gets -1 Defense", (effects) => {
    const tab = table(effects, { seats: 2, heroes: [{ code: TOM, seat: 0 }, { code: "pal", seat: 1 }], engaged: [{ code: WEAK, seat: 0 }, { code: WEAK, seat: 1 }, { code: WEAK, seat: 1 }], attached: [{ code: BELL, host: TOM }] });
    const [mine, theirs, theirsToo] = tab.ids[WEAK] ?? [];
    const bell = idsOf(tab, BELL);
    let run = trigger(begin(tab.state), tab, bell, "307012:action:1");
    expect(choices(run.state, tab)).toEqual(["seat:0", "seat:1"]);
    run = send(run, { type: "Choose", optionId: "seat:1" }, tab.ctx);
    const base = stat(tab.state, tab, mine ?? "", "defense");
    expect(run.state.cards[bell]?.exhausted).toBe(true);
    expect([mine, theirs, theirsToo].map((id) => stat(run.state, tab, id ?? "", "defense"))).toEqual([base, base - 1, base - 1]);
    expect(stat(endRoundOf(run.state, tab), tab, theirs ?? "", "defense")).toBe(base);
  });
});

describe("Daughter of Withywindle (307013:A:1)", () => {
  // "Response: After Daughter of Withywindle enters play, choose a hero with a Song attachment. Until the end of the round, that hero gains the Leadership, Lore, Spirit, and Tactics icons.":
  // Goldberry pays for the Daughter; Elena (Song attached) gains the four icons; Tom (no Song) does not; the icons are gone when the round has ended.
  lineSpec("307013:A:1", "Daughter of Withywindle: a hero with a Song attachment gains the four icons until the end of the round", (effects) => {
    const tab = table(effects, { heroes: [{ code: GOLDBERRY, seat: 0 }, { code: ELENA, seat: 0 }, { code: TOM, seat: 0 }], hand: [{ code: DAUGHTER, seat: 0 }], attached: [{ code: WALKING_SONG, host: ELENA }] });
    const [elena, tom, daughter] = [idsOf(tab, ELENA), idsOf(tab, TOM), idsOf(tab, DAUGHTER)];
    let run = play(begin(tab.state), tab, daughter);
    expect(triggers(run.state, tab)).toContain("307013:response:1");
    run = trigger(run, tab, daughter, "307013:response:1");
    const icons = (state: typeof run.state, id: string) => (["leadershipIcon", "loreIcon", "spiritIcon", "tacticsIcon"] as const).map((icon) => heldAmount(state, id, icon));
    expect(icons(run.state, elena)).toEqual([1, 1, 1, 1]);
    expect(icons(run.state, tom)).toEqual([0, 0, 0, 0]);
    expect(icons(endRoundOf(run.state, tab), elena)).toEqual([0, 0, 0, 0]);
  });

  // No hero with a Song attachment: the Response is not offered.
  it("307013:A:1 Daughter of Withywindle: not offered without a hero with a Song attachment", () => {
    const tab = table(EFFECTS, { heroes: [{ code: GOLDBERRY, seat: 0 }, { code: ELENA, seat: 0 }], hand: [{ code: DAUGHTER, seat: 0 }] });
    const run = play(begin(tab.state), tab, idsOf(tab, DAUGHTER));
    expect(triggers(run.state, tab)).not.toContain("307013:response:1");
  });
});

describe("Bilbo's Walking Song (307015:A:1, A:2)", () => {
  // "Attach to a Hobbit or Minstrel character.": the Hobbit hero and Elena (Minstrel) are offered; the Warrior is not.
  lineSpec("307015:A:1", "Bilbo's Walking Song: attach to a Hobbit or Minstrel character", (effects) => {
    const tab = table(effects, { heroes: [{ code: HOBBIT, seat: 0 }, { code: ELENA, seat: 0 }, { code: WARRIOR, seat: 0 }], hand: [{ code: WALKING_SONG, seat: 0 }] });
    expect(hosts(tab, idsOf(tab, WALKING_SONG))).toEqual([HOBBIT, ELENA].map((code) => idsOf(tab, code)).sort());
  });

  // "Action: Exhaust attached character to place 1 progress on a location.": the Hobbit exhausts and the location in the staging area gets 1 progress; with no location in play it is not offered.
  lineSpec("307015:A:2", "Bilbo's Walking Song: exhaust the attached character to place 1 progress on a location", (effects) => {
    const tab = table(effects, { heroes: [{ code: HOBBIT, seat: 0 }], staging: [PLACE], attached: [{ code: WALKING_SONG, host: HOBBIT }] });
    const [hobbit, song, place] = [idsOf(tab, HOBBIT), idsOf(tab, WALKING_SONG), idsOf(tab, PLACE)];
    const run = trigger(begin(tab.state), tab, song, "307015:action:1");
    expect(run.state.cards[hobbit]?.exhausted).toBe(true);
    expect(run.state.cards[place]?.progress).toBe(1);
    const none = table(effects, { heroes: [{ code: HOBBIT, seat: 0 }], attached: [{ code: WALKING_SONG, host: HOBBIT }] });
    expect(triggers(begin(none.state).state, none)).not.toContain("307015:action:1");
  });
});

describe("Let Us Sing Together (307016:A:1, A:2)", () => {
  // "Play only if you control a hero with the printed Minstrel trait.": Goldberry allows it; a hero that gained Minstrel from a copy of the card does not.
  lineSpec("307016:A:1", "Let Us Sing Together: play only if you control a hero with the printed Minstrel trait", (effects) => {
    const printedMinstrel = table(effects, { heroes: [{ code: GOLDBERRY, seat: 0 }], hand: [{ code: SING, seat: 0 }] });
    expect(canPlay(printedMinstrel.state, printedMinstrel, idsOf(printedMinstrel, SING))).toBe(true);
    const gained = table(effects, { heroes: [{ code: SPIRIT, seat: 0 }], hand: [{ code: SING, seat: 0 }], attached: [{ code: SING, host: SPIRIT }] });
    const inHand = gained.ids[SING]?.find((id) => gained.state.cards[id]?.zone === "hand") ?? "";
    expect(hasTrait(gained.state, idsOf(gained, SPIRIT), "Minstrel", gained.ctx)).toBe(true);
    expect(canPlay(gained.state, gained, inHand)).toBe(false);
  });

  // "Attach to a character. Limit 1 per character. Attached character gets +1 Willpower and gains the Minstrel trait.": the Spirit hero gets +1 Willpower and the Minstrel trait; a second copy cannot go on it.
  lineSpec("307016:A:2", "Let Us Sing Together: +1 Willpower and the Minstrel trait, limit 1 per character", (effects) => {
    const tab = table(effects, { heroes: [{ code: GOLDBERRY, seat: 0 }, { code: SPIRIT, seat: 0 }], hand: [{ code: SING, seat: 0 }, { code: SING, seat: 0 }] });
    const [first, second] = tab.ids[SING] ?? [];
    const pal = idsOf(tab, SPIRIT);
    const before = stat(tab.state, tab, pal, "willpower");
    expect(hasTrait(tab.state, pal, "Minstrel", tab.ctx)).toBe(false);
    const run = play(begin(tab.state), tab, first ?? "", pal);
    expect(stat(run.state, tab, pal, "willpower")).toBe(before + 1);
    expect(hasTrait(run.state, pal, "Minstrel", tab.ctx)).toBe(true);
    expect(hosts(tab, second ?? "", run.state)).not.toContain(pal);
    expect(hosts(tab, second ?? "", run.state)).toContain(idsOf(tab, GOLDBERRY));
  });
});

describe("Lamenter of the Lost (307017:A:1, A:2, A:3)", () => {
  // "Devoted. Enters play exhausted.": played from the hand (Lobelia pays 2), it enters play exhausted.
  lineSpec("307017:A:1", "Lamenter of the Lost: enters play exhausted", (effects) => {
    const tab = table(effects, { heroes: [{ code: LOBELIA, seat: 0 }], hand: [{ code: LAMENTER, seat: 0 }] });
    const run = play(begin(tab.state), tab, idsOf(tab, LAMENTER));
    expect(run.state.cards[idsOf(tab, LAMENTER)]).toMatchObject({ zone: "play", exhausted: true });
  });

  // "Cannot have restricted attachments.": a restricted attachment goes on the hero, not on the Lamenter.
  lineSpec("307017:A:2", "Lamenter of the Lost: cannot have restricted attachments", (effects) => {
    const tab = table(effects, { heroes: [{ code: LOBELIA, seat: 0 }], allies: [{ code: LAMENTER, seat: 0 }, { code: ENT, seat: 0 }], hand: [{ code: GEAR, seat: 0 }] });
    const gear = idsOf(tab, GEAR);
    expect(hosts(tab, gear)).toContain(idsOf(tab, ENT));
    expect(hosts(tab, gear)).not.toContain(idsOf(tab, LAMENTER));
  });

  // "Response: After Lamenter of the Lost enters play, discard an Ent or Song card from your hand to ready it.": the Ent ally is discarded (a plain card is not offered) and the Lamenter readies.
  lineSpec("307017:A:3", "Lamenter of the Lost: discard an Ent or Song card from your hand to ready it", (effects) => {
    const tab = table(effects, { heroes: [{ code: LOBELIA, seat: 0 }], hand: [{ code: LAMENTER, seat: 0 }, { code: ENT, seat: 0 }, { code: CARD, seat: 0 }] });
    const [lamenter, ent] = [idsOf(tab, LAMENTER), idsOf(tab, ENT)];
    let run = play(begin(tab.state), tab, lamenter);
    expect(triggers(run.state, tab)).toContain("307017:response:1");
    run = trigger(run, tab, lamenter, "307017:response:1");
    expect(run.state.cards[ent]?.zone).toBe("discard");
    expect(run.state.cards[idsOf(tab, CARD)]?.zone).toBe("hand");
    expect(run.state.cards[lamenter]?.exhausted).toBe(false);
  });

  // No Ent or Song card in the hand: the Response is not offered.
  it("307017:A:3 Lamenter of the Lost: not offered without an Ent or Song card in the hand", () => {
    const tab = table(EFFECTS, { heroes: [{ code: LOBELIA, seat: 0 }], hand: [{ code: LAMENTER, seat: 0 }, { code: CARD, seat: 0 }] });
    const run = play(begin(tab.state), tab, idsOf(tab, LAMENTER));
    expect(triggers(run.state, tab)).not.toContain("307017:response:1");
  });
});

describe("Bilbo's Spoons (307018:A:1, A:2, A:3)", () => {
  // "Play only if you control a unique Hobbit character. Attach to a hero.": with the Warrior alone it cannot be played; with Lobelia (a unique Hobbit) it can, and only heroes are hosts (the Ent ally is not).
  lineSpec("307018:A:1", "Bilbo's Spoons: play only with a unique Hobbit character, attach to a hero", (effects) => {
    const without = table(effects, { heroes: [{ code: WARRIOR, seat: 0 }], hand: [{ code: SPOONS, seat: 0 }] });
    expect(canPlay(without.state, without, idsOf(without, SPOONS))).toBe(false);
    const tab = table(effects, { heroes: [{ code: LOBELIA, seat: 0 }, { code: WARRIOR, seat: 0 }], allies: [{ code: ENT, seat: 0 }], hand: [{ code: SPOONS, seat: 0 }] });
    expect(canPlay(tab.state, tab, idsOf(tab, SPOONS))).toBe(true);
    expect(hosts(tab, idsOf(tab, SPOONS))).toEqual([LOBELIA, WARRIOR].map((code) => idsOf(tab, code)).sort());
  });

  // "Attached hero collects 1 additional resource during the resource phase.": the hero with the Spoons gets 2 resources, the other hero 1.
  lineSpec("307018:A:2", "Bilbo's Spoons: the attached hero collects 1 additional resource", (effects) => {
    const tab = table(effects, { start: "quest", heroes: [{ code: HOBBIT, seat: 0 }, { code: ELENA, seat: 0 }], attached: [{ code: SPOONS, host: HOBBIT }] }, 0);
    const run = enter(tab.state, tab, "resourceGrant");
    expect([HOBBIT, ELENA].map((code) => run.state.cards[idsOf(tab, code)]?.resources)).toEqual([2, 1]);
  });

  // "Forced: At the beginning of the planning phase, either discard Bilbo's Spoons from play or attach it to a hero with a higher threat cost than the attached hero.": on Elena (threat 8) the
  // Hobbit hero (threat 9) is the one higher; the Spoons move to it, or are discarded. On the Hobbit hero (the highest) only the discard is left.
  lineSpec("307018:A:3", "Bilbo's Spoons: at the beginning of the planning phase discard it or attach it to a hero with a higher threat cost", (effects) => {
    const tab = table(effects, { start: "quest", heroes: [{ code: HOBBIT, seat: 0 }, { code: ELENA, seat: 0 }], attached: [{ code: SPOONS, host: ELENA }] });
    const [hobbit, elena, spoons] = [idsOf(tab, HOBBIT), idsOf(tab, ELENA), idsOf(tab, SPOONS)];
    const asked = enter(tab.state, tab, "planning");
    expect(choices(asked.state, tab)).toEqual(["discard", "attach"]);
    const moved = send(asked, { type: "Choose", optionId: "attach" }, tab.ctx);
    expect(moved.state.cards[spoons]?.host).toBe(hobbit);
    const discarded = send(asked, { type: "Choose", optionId: "discard" }, tab.ctx);
    expect(discarded.state.cards[spoons]?.zone).toBe("discard");
    const top = table(effects, { start: "quest", heroes: [{ code: HOBBIT, seat: 0 }, { code: ELENA, seat: 0 }], attached: [{ code: SPOONS, host: HOBBIT }] });
    const highest = enter(top.state, top, "planning");
    expect(highest.state.cards[idsOf(top, SPOONS)]?.zone).toBe("discard");
    expect(highest.state.cards[elena]?.attachments).not.toContain(idsOf(top, SPOONS));
  });
});

describe("Frodo Baggins (307014:A:1, A:2)", () => {
  // "Action: Exhaust Frodo Baggins to return a card from your discard pile to your hand. (Limit once per game.)": the Action exhausts Frodo and takes a discarded card to the hand;
  // after one use, even with Frodo readied again, it is not offered a second time.
  lineSpec("307014:A:1", "Frodo Baggins: exhaust to return a card from the discard pile to the hand, once per game", (effects) => {
    const base = table(effects, { heroes: [{ code: ELENA, seat: 0 }], allies: [{ code: FRODO, seat: 0 }] });
    const { tab, ids } = discardedTo(base, [[LYRE, 0]]);
    const frodo = idsOf(tab, FRODO);
    let run = trigger(begin(tab.state), tab, frodo, "307014:action:1");
    expect(run.state.cards[frodo]?.exhausted).toBe(true);
    expect(run.state.cards[ids[0] ?? ""]?.zone).toBe("hand");
    run = { ...run, state: updateCard(run.state, frodo, { exhausted: false }) };
    expect(triggers(run.state, tab)).not.toContain("307014:action:1");
  });

  // "If Frodo Baggins is destroyed, or if he is discarded from play by a card effect, the players lose the game.": 9 damage destroys him and the game is lost;
  // a card effect that discards him from play loses it too; a blank text box (the flag a card effect sets) does not save the players.
  lineSpec("307014:A:2", "Frodo Baggins: destroyed or discarded from play by a card effect, the players lose", (effects) => {
    const tab = table(effects, { heroes: [{ code: ELENA, seat: 0 }], allies: [{ code: FRODO, seat: 0 }] });
    const frodo = idsOf(tab, FRODO);
    const blanked = { ...tab.state, modifiers: [...tab.state.modifiers, { instanceId: frodo, sourceId: frodo, stat: "blankText" as const, amount: 1, until: "endOfGame" as const }] };
    expect(destroyed(blanked, tab, frodo).state.lost).toBe(true);
    const discard = settle(destroyCard(tab.state, frodo, tab.ctx.cards, []), tab.ctx, []);
    expect(discard.lost).toBe(true);
    expect(tab.state.lost).not.toBe(true);
  });
});

describe("A Burglar Indeed! (307019:A:2)", () => {
  // "Action: Exhaust A Burglar Indeed! to choose a card with a guarded attachment. Deal 1 damage to that card if it is an enemy, or place 1 progress on that card if it is a location
  // (deal 2 damage or place 2 progress instead if attached hero is Bilbo Baggins).": the Gear (set aside, guarding) makes the foe and the place pickable; an enemy with no guarded attachment is not.
  lineSpec("307019:A:2", "A Burglar Indeed!: 1 damage or 1 progress on a card with a guarded attachment, 2 for Bilbo Baggins", (effects) => {
    const guarded = (hero: string) => {
      const base = table(effects, { heroes: [{ code: hero, seat: 0 }], staging: [PLACE], engaged: [{ code: WEAK, seat: 0 }, { code: FOE1, seat: 0 }], attached: [{ code: BURGLAR, host: hero }] });
      const spare = discardedTo(base, [[GEAR, 0], [GEAR, 0]]);
      const [onFoe, onPlace] = spare.ids;
      const tab = attach(spare.tab, [[onFoe ?? "", idsOf(base, WEAK)], [onPlace ?? "", idsOf(base, PLACE)]]);
      // A Guarded attachment waits set aside on the card that guards it.
      const state = [onFoe ?? "", onPlace ?? ""].reduce((acc, id) => updateCard(acc, id, { zone: "setAside" }), tab.state);
      return { tab: { ...tab, state }, place: idsOf(tab, PLACE), weak: idsOf(tab, WEAK), foe: idsOf(tab, FOE1), burglar: idsOf(tab, BURGLAR) };
    };
    const plain = guarded(HOBBIT);
    let run = trigger(begin(plain.tab.state), plain.tab, plain.burglar, "307019:action:1");
    expect(choices(run.state, plain.tab)).toEqual(["enemy", "location"]);
    run = send(run, { type: "Choose", optionId: "enemy" }, plain.tab.ctx);
    expect(run.state.cards[plain.burglar]?.exhausted).toBe(true);
    // Only the enemy that has a guarded attachment is offered; the other foe takes nothing.
    run = chooseIfAsked(run, plain.tab, plain.weak);
    expect(run.state.cards[plain.weak]?.damage).toBe(1);
    expect(run.state.cards[plain.foe]?.damage ?? 0).toBe(0);
    let place = trigger(begin(plain.tab.state), plain.tab, plain.burglar, "307019:action:1");
    place = send(place, { type: "Choose", optionId: "location" }, plain.tab.ctx);
    expect(place.state.cards[plain.place]?.progress).toBe(1);
    const bilbo = guarded(BILBO_HERO);
    let strong = trigger(begin(bilbo.tab.state), bilbo.tab, bilbo.burglar, "307019:action:1");
    strong = send(strong, { type: "Choose", optionId: "enemy" }, bilbo.tab.ctx);
    strong = chooseIfAsked(strong, bilbo.tab, bilbo.weak);
    expect(strong.state.cards[bilbo.weak]?.damage).toBe(2);
  });
});

describe("Golden Horn (307020:A:1, A:2)", () => {
  // "Attach to a Tactics or Minstrel hero.": Lobelia (Tactics), Elena (Minstrel) and Tom (Minstrel) are offered; the Hobbit hero (Lore) is not.
  lineSpec("307020:A:1", "Golden Horn: attach to a Tactics or Minstrel hero", (effects) => {
    const tab = table(effects, { heroes: [{ code: LOBELIA, seat: 0 }, { code: ELENA, seat: 0 }, { code: TOM, seat: 0 }, { code: HOBBIT, seat: 0 }], hand: [{ code: HORN, seat: 0 }] });
    expect(hosts(tab, idsOf(tab, HORN))).toEqual([LOBELIA, ELENA, TOM].map((code) => idsOf(tab, code)).sort());
  });

  // "Action: Exhaust an Instrument attachment to give an enemy in the staging area -1 Threat until the end of the phase. If this effect reduces the enemy's Threat to 0, deal 1 damage to it.":
  // a Threat 2 enemy goes to 1 with no damage; a Threat 1 enemy goes to 0 and takes 1 damage.
  lineSpec("307020:A:2", "Golden Horn: -1 Threat to an enemy in the staging area, 1 damage if that makes it 0", (effects) => {
    const scene = { heroes: [{ code: LOBELIA, seat: 0 }], attached: [{ code: HORN, host: LOBELIA }] };
    const two = table(effects, { ...scene, staging: [WEAK] });
    const run = trigger(begin(two.state), two, idsOf(two, HORN), "307020:action:1");
    expect(run.state.cards[idsOf(two, HORN)]?.exhausted).toBe(true);
    expect(stat(run.state, two, idsOf(two, WEAK), "threat")).toBe(1);
    expect(run.state.cards[idsOf(two, WEAK)]?.damage).toBe(0);
    const one = table(effects, { ...scene, staging: [FOE1] });
    const done = trigger(begin(one.state), one, idsOf(one, HORN), "307020:action:1");
    expect(stat(done.state, one, idsOf(one, FOE1), "threat")).toBe(0);
    expect(done.state.cards[idsOf(one, FOE1)]?.damage).toBe(1);
  });
});

function endRoundOf(state: Parameters<typeof enter>[0], tab: Parameters<typeof enter>[1]) {
  return enter(state, tab, "endRound").state;
}
