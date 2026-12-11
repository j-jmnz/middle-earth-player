// Rules: rr.response, rr.action, rr.limits, rr.search, rr.attachment-cards, rr.restricted, rr.cost, rr.exhausted, rr.lasting-effects (data/rules/entries.json).
// The heroes, the Frodo ally, A Burglar Indeed!, the contract objective Keep It Secret and the limits of The Shire's Reckoning (307001 to 307023; A Long-extended Party, fan-made: docs/brief.md, Fan-made content), each printed line tested from the words on the card
// (data/printed/player-cards.json, read against the publisher's pictures). The table kit is test/player-cards/tsr-kit.ts.
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { heldAmount, updateCard } from "../../rules/core/state.ts";
import { } from "../../rules/interpret/conditions.ts";
import { textBlank } from "../../rules/families/attachments/hold.ts";
import { destroyCard } from "../../rules/core/destroy.ts";
import { settle } from "../../rules/engine/machine.ts";
import { eliminationLevel } from "../../rules/core/eliminate.ts";
import { secrecyLevel } from "../../rules/families/player-objectives/secrecy.ts";
import { begin, idsOf, send } from "../../../test/harness/scene.ts";
import { answerFirst, choices, chooseIfAsked, attach, destroyed, discarded as discardedTo, enter, hosts, play, stat, triggers } from "../../../test/harness/player-table.ts";
import { BILBO_HERO, BURGLAR, DAUGHTER, ELENA, FOE1, FRODO, GEAR, GOLDBERRY, HEY_DOL, HOBBIT, HORN, SECRET, ITEM, LOBELIA, LYRE, PLACE, SING, SPIRIT, TOM, WALKING_SONG, WEAK, table, trigger } from "../../../test/player-cards/tsr-kit.ts";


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

describe("Goldberry (307003:A:2)", () => {
  // "Response: After you play a Song event, attach it to a Minstrel character. It counts as a Song attachment with a blank text box. (Limit once per round.)":
  // the played Hey Dol! is attached to Tom and counts as one of his Song attachments (his Willpower X is 1), its text blank; a second Song event the same round is not offered the Response.
  lineSpec("307003:A:2", "Goldberry: a played Song event is attached to a Minstrel character as a Song attachment, once per round", (effects) => {
    const tab = table(effects, { heroes: [{ code: GOLDBERRY, seat: 0 }, { code: TOM, seat: 0 }], hand: [{ code: HEY_DOL, seat: 0 }, { code: HEY_DOL, seat: 0 }] });
    const [first, second] = tab.ids[HEY_DOL] ?? [];
    const tom = idsOf(tab, TOM);
    let run = play(begin(tab.state), tab, first ?? "");
    run = chooseIfAsked(run, tab, "decline");
    expect(triggers(run.state, tab)).toContain("307003:response:1");
    run = trigger(run, tab, idsOf(tab, GOLDBERRY), "307003:response:1");
    run = chooseIfAsked(run, tab, tom);
    expect(run.state.cards[first ?? ""]).toMatchObject({ zone: "attached", host: tom });
    expect(stat(run.state, tab, tom, "willpower")).toBe(1);
    expect(textBlank(run.state, first ?? "", tab.ctx.cards)).toBe(true);
    run = chooseIfAsked(play(run, tab, second ?? ""), tab, "decline");
    expect(triggers(run.state, tab)).not.toContain("307003:response:1");
  });
});

describe("Goldberry's limit", () => {
  it("307003:A:2 Goldberry: a second Song event in the same round is not offered the Response", () => {
    const tab = table(EFFECTS, { heroes: [{ code: GOLDBERRY, seat: 0 }, { code: TOM, seat: 0 }], hand: [{ code: HEY_DOL, seat: 0 }, { code: HEY_DOL, seat: 0 }] });
    const [first, second] = tab.ids[HEY_DOL] ?? [];
    let run = chooseIfAsked(play(begin(tab.state), tab, first ?? ""), tab, "decline");
    run = chooseIfAsked(trigger(run, tab, idsOf(tab, GOLDBERRY), "307003:response:1"), tab, idsOf(tab, TOM));
    run = chooseIfAsked(play(run, tab, second ?? ""), tab, "decline");
    expect(triggers(run.state, tab)).not.toContain("307003:response:1");
  });
});

describe("Lobelia Sackville-Baggins (307004:A:2)", () => {
  const pool = (state: Parameters<typeof heldAmount>[0], ...ids: string[]) => ids.reduce((sum, id) => sum + (state.cards[id]?.resources ?? 0), 0);
  // "Action: Choose an Item attachment in play or in a player's hand. Pay X resources to attach it to Lobelia Sackville-Baggins, even if she is ineligible for it. X is its printed cost. (Limit once per round.)":
  // the Item (cost 2) in the hand is attached to Lobelia and paid with the pools of both heroes whatever their sphere; the Item on Elena moves to Lobelia the same way; a second use in the round is refused;
  // with 1 resource left in all, the cost of 2 cannot be paid and the Action is not offered.
  lineSpec("307004:A:2", "Lobelia: pay an Item's printed cost from any hero to attach it to her, once per round", (effects) => {
    const hand = table(effects, { heroes: [{ code: LOBELIA, seat: 0 }, { code: ELENA, seat: 0 }], hand: [{ code: ITEM, seat: 0 }] }, 1);
    const [lobelia, elena, item] = [idsOf(hand, LOBELIA), idsOf(hand, ELENA), idsOf(hand, ITEM)];
    const before = pool(hand.state, lobelia, elena);
    const run = answerFirst(trigger(begin(hand.state), hand, lobelia, "307004:action:1"), hand);
    expect(run.state.cards[item]).toMatchObject({ host: lobelia });
    expect(pool(run.state, lobelia, elena)).toBe(before - 2);
    const play = table(effects, { heroes: [{ code: LOBELIA, seat: 0 }, { code: ELENA, seat: 0 }], attached: [{ code: ITEM, host: ELENA }] }, 2);
    const moved = answerFirst(trigger(begin(play.state), play, idsOf(play, LOBELIA), "307004:action:1"), play);
    expect(moved.state.cards[idsOf(play, ITEM)]?.host).toBe(idsOf(play, LOBELIA));
    const poor = table(effects, { heroes: [{ code: LOBELIA, seat: 0 }], hand: [{ code: ITEM, seat: 0 }] }, 1);
    expect(triggers(begin(poor.state).state, poor)).not.toContain("307004:action:1");
  });

  it("307004:A:2 Lobelia: a second use in the same round is refused", () => {
    const tab = table(EFFECTS, { heroes: [{ code: LOBELIA, seat: 0 }, { code: ELENA, seat: 0 }], hand: [{ code: ITEM, seat: 0 }, { code: ITEM, seat: 0 }] }, 4);
    const run = answerFirst(trigger(begin(tab.state), tab, idsOf(tab, LOBELIA), "307004:action:1"), tab);
    expect(tab.ids[ITEM]?.map((id) => run.state.cards[id]?.host)).toContain(idsOf(tab, LOBELIA));
    expect(triggers(run.state, tab)).not.toContain("307004:action:1");
  });
});

describe("Lobelia's payment (307004:A:2, alep.faq-307004)", () => {
  // "You can spend her resources, but also those in the resource pool of a player card that collects resources": with no resource on any hero, the 2 on an ally in play pay the Item's cost.
  it("307004:A:2 Lobelia: the pool of a player card that collects resources pays the cost", () => {
    const tab = table(EFFECTS, { heroes: [{ code: LOBELIA, seat: 0 }], allies: [{ code: FRODO, seat: 0 }], hand: [{ code: ITEM, seat: 0 }] }, 0);
    const [lobelia, frodo, item] = [idsOf(tab, LOBELIA), idsOf(tab, FRODO), idsOf(tab, ITEM)];
    expect(triggers(begin(tab.state).state, tab)).not.toContain("307004:action:1");
    const stocked = { ...tab, state: updateCard(tab.state, frodo, { resources: 2 }) };
    const run = answerFirst(trigger(begin(stocked.state), stocked, lobelia, "307004:action:1"), stocked);
    expect(run.state.cards[item]).toMatchObject({ host: lobelia });
    expect(run.state.cards[frodo]?.resources).toBe(0);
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

describe("Keep It Secret (307021:B:1, B:2)", () => {
  // Keep It Secret in play on side B with the seat opted in: what the Setup of side A leaves.
  const opened = (effects: typeof EFFECTS, seats: 1 | 2 = 1) => {
    const tab = table(effects, { heroes: [{ code: ELENA, seat: 0 }, ...(seats > 1 ? [{ code: TOM, seat: 1 }] : [])], allies: [{ code: SECRET, seat: 0 }], seats });
    const secret = idsOf(tab, SECRET);
    const state = updateCard({ ...tab.state, modifiers: [...tab.state.modifiers, { instanceId: secret, sourceId: secret, stat: "optedIn" as const, amount: 1, until: "endOfGame" as const }] }, secret, { face: "B" });
    return { tab: { ...tab, state }, secret };
  };

  // "Action: Raise your secrecy level by 1 for the remainder of the game and reduce your threat elimination level by 2 for the remainder of the game.": the seat's secrecy level is 21 and its elimination level 48;
  // a second use stacks; the other seat keeps 20 and 50.
  lineSpec("307021:B:1", "Keep It Secret: raise the secrecy level by 1 and lower the elimination level by 2", (effects) => {
    const { tab, secret } = opened(effects, 2);
    let run = trigger(begin(tab.state), tab, secret, "307021:action:1");
    expect([secrecyLevel(run.state, 0), eliminationLevel(run.state, 0)]).toEqual([21, 48]);
    run = trigger(run, tab, secret, "307021:action:1");
    expect([secrecyLevel(run.state, 0), eliminationLevel(run.state, 0)]).toEqual([22, 46]);
    expect([secrecyLevel(run.state, 1), eliminationLevel(run.state, 1)]).toEqual([20, 50]);
  });

  // "Response: At the beginning of the planning phase, if there are at least 3 players in the game and each player is in secrecy, ...": the app has at most 2 players, so the Response is never offered, in secrecy or not.
  it("307021:B:2 Keep It Secret: never offered with fewer than 3 players", () => {
    for (const seats of [1, 2] as const) {
      const { tab, secret } = opened(EFFECTS, seats);
      const run = enter(begin(tab.state).state, { ...tab, state: tab.state }, "planning");
      expect(triggers(run.state, tab)).not.toContain("307021:response:1");
      expect(run.state.cards[secret]?.face).toBe("B");
    }
  });
});

describe("limits and durations of the Shire's Reckoning cards", () => {
  it("307002:A:2 Tom Bombadil: a second use in the same phase is refused, whichever Song card the first came from", () => {
    const tab = table(EFFECTS, { heroes: [{ code: TOM, seat: 0 }, { code: ELENA, seat: 0 }, { code: GOLDBERRY, seat: 0 }], hand: [{ code: WALKING_SONG, seat: 0 }, { code: LYRE, seat: 0 }, { code: SING, seat: 0 }], engaged: [{ code: WEAK, seat: 0 }] });
    const [tom, song, other] = [idsOf(tab, TOM), idsOf(tab, WALKING_SONG), idsOf(tab, SING)];
    let run = trigger(play(begin(tab.state), tab, song, idsOf(tab, ELENA)), tab, tom, "307002:response:1");
    run = play(run, tab, other, idsOf(tab, ELENA));
    expect(triggers(run.state, tab)).not.toContain("307002:response:1");
    expect(triggers(run.state, tab)).not.toContain("307002:response:2");
  });

  it("307013:A:1 Daughter of Withywindle: the four icons end at the end of the round", () => {
    const tab = table(EFFECTS, { heroes: [{ code: GOLDBERRY, seat: 0 }, { code: ELENA, seat: 0 }], hand: [{ code: DAUGHTER, seat: 0 }], attached: [{ code: WALKING_SONG, host: ELENA }] });
    const [elena, daughter] = [idsOf(tab, ELENA), idsOf(tab, DAUGHTER)];
    const run = trigger(play(begin(tab.state), tab, daughter), tab, daughter, "307013:response:1");
    expect(heldAmount(run.state, elena, "tacticsIcon")).toBe(1);
    expect(heldAmount(endRoundOf(run.state, tab), elena, "tacticsIcon")).toBe(0);
  });

  it("307014:A:1 Frodo Baggins: a second use in the same game is refused, after Frodo readies again", () => {
    const tab = table(EFFECTS, { heroes: [{ code: ELENA, seat: 0 }], allies: [{ code: FRODO, seat: 0 }] });
    const { tab: held } = discardedTo(tab, [[LYRE, 0], [ITEM, 0]]);
    const frodo = idsOf(held, FRODO);
    let run = trigger(begin(held.state), held, frodo, "307014:action:1");
    run = { ...run, state: updateCard(enter(run.state, held, "endRound").state, frodo, { exhausted: false }) };
    expect(triggers(run.state, held)).not.toContain("307014:action:1");
  });

  it("307016:A:2 Let Us Sing Together: a second copy on the same character is refused (limit 1 per character)", () => {
    const tab = table(EFFECTS, { heroes: [{ code: GOLDBERRY, seat: 0 }, { code: SPIRIT, seat: 0 }], hand: [{ code: SING, seat: 0 }, { code: SING, seat: 0 }] });
    const [first, second] = tab.ids[SING] ?? [];
    const pal = idsOf(tab, SPIRIT);
    const run = play(begin(tab.state), tab, first ?? "", pal);
    expect(hosts(tab, second ?? "", run.state)).not.toContain(pal);
  });

  it("307020:A:2 Golden Horn: the -1 Threat ends at the end of the phase", () => {
    const tab = table(EFFECTS, { heroes: [{ code: LOBELIA, seat: 0 }], attached: [{ code: HORN, host: LOBELIA }], staging: [WEAK] });
    const weak = idsOf(tab, WEAK);
    const run = trigger(begin(tab.state), tab, idsOf(tab, HORN), "307020:action:1");
    expect(stat(run.state, tab, weak, "threat")).toBe(1);
    expect(stat(enter(run.state, tab, "questCommit").state, tab, weak, "threat")).toBe(2);
  });
});

function endRoundOf(state: Parameters<typeof enter>[0], tab: Parameters<typeof enter>[1]) {
  return enter(state, tab, "endRound").state;
}
