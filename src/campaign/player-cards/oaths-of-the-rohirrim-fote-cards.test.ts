// Rules: rr.action, rr.response, rr.cost, rr.then, rr.limits, rr.ownership-and-control, rr.play-restrictions-and-permissions, rr.lasting-effects, rr.encounter-deck, hrd.encounter-keyword (data/rules/entries.json).
// The attachments and events of Fire on the Eastemnet (302043 to 302044, 302048 to 302051; A Long-extended Party, fan-made: docs/brief.md, Fire on the Eastemnet player card readings), written from their printed lines
// (data/printed/player-cards.json). Box of Earth 302043:A:2 and Guided by Fate 302051:A:1 are in oaths-of-the-rohirrim.test.ts. The table kit is test/player-cards/fote-kit.ts.
import { describe, expect, it } from "vitest";

import type { Effect } from "../../catalog/boundary.ts";
import { settle } from "../../rules/engine/machine.ts";
import { runInstruction } from "../../rules/interpret/interpret.ts";
import { EFFECTS } from "../../effects/index.ts";
import { updateCard, withThreat } from "../../rules/core/state.ts";
import { hasTrait } from "../../rules/interpret/conditions.ts";
import { lineSpec } from "../../../test/harness/line-spec.ts";
import { type Run, begin, idsOf } from "../../../test/harness/scene.ts";
import { BOX, CROWN, EAGLE, EAGLEHERO, FATE, FLIGHT, HERBMASTER, LESSON, LURKER, NOBLE, NORTH, PAL, PLACE, ROAD, SAGE, SCHOLAR, ROOSTS, BIGEAGLE, BREATH, CRITTER, table, used } from "../../../test/player-cards/fote-kit.ts";
import { canPlay, choices, endRound, fillers, play, sendUnledgered, triggers } from "../../../test/harness/player-table.ts";

const answered = (run: Run, tab: ReturnType<typeof table>, optionId: string): Run => sendUnledgered(run, { type: "Choose", optionId }, tab.ctx);
const handOf = (tab: ReturnType<typeof table>, code: string, run: Run = begin(tab.state)): string => tab.ids[code]?.find((id) => run.state.cards[id]?.zone === "hand") ?? "";

describe("Box of Earth (302043:A:1; 302043:A:3: the Forest trait ends with the round)", () => {
  // "Play only if you control a Noldor or Silvan hero.": the Noldor hero lets it be played, a Lore hero of another Trait does not.
  lineSpec("302043:A:1", "Box of Earth: played only with a Noldor or Silvan hero", (effects) => {
    const noldor = table(effects, { heroes: [{ code: PAL, seat: 0 }, { code: SAGE, seat: 0 }], hand: [{ code: BOX, seat: 0 }] });
    expect(canPlay(noldor.state, noldor, idsOf(noldor, BOX))).toBe(true);
    const none = table(effects, { heroes: [{ code: SCHOLAR, seat: 0 }], hand: [{ code: BOX, seat: 0 }] });
    expect(canPlay(none.state, none, idsOf(none, BOX))).toBe(false);
  });

  const withBox = (effects: readonly Effect[], staging: readonly string[]) => {
    const tab = table(effects, { heroes: [{ code: SAGE, seat: 0 }], attached: [{ code: BOX, host: SAGE }], staging });
    return { tab, box: idsOf(tab, BOX) };
  };
  // "Action: Exhaust Box of Earth to choose a location. Place 1 progress on that location and give it the Forest trait until the end of the round.": 1 progress, the trait for the round on that card only, the Box exhausted.
  lineSpec("302043:A:3", "Box of Earth: 1 progress and the Forest trait until the end of the round", (effects) => {
    const { tab, box } = withBox(effects, [PLACE, ROAD]);
    const [place, road] = [idsOf(tab, PLACE), idsOf(tab, ROAD)];
    const run = begin(tab.state);
    expect(triggers(run.state, tab)).toContain("302043:action:1");
    const asked = used(run, tab, box, "302043:action:1");
    expect(asked.state.cards[box]?.exhausted).toBe(true);
    expect(choices(asked.state, tab).sort()).toEqual([place, road].sort());
    const done = answered(asked, tab, road);
    expect(done.state.cards[road]?.progress).toBe(1);
    expect(done.state.cards[place]?.progress ?? 0).toBe(0);
    expect(hasTrait(done.state, road, "Forest", tab.ctx)).toBe(true);
    expect(hasTrait(done.state, place, "Forest", tab.ctx)).toBe(false);
    // The trait ends with the round; the progress stays.
    const next = endRound(done.state, tab);
    expect(hasTrait(next.state, road, "Forest", tab.ctx)).toBe(false);
    expect(next.state.cards[road]?.progress).toBe(1);
    // The Box is exhausted, so a second use is not offered.
    expect(triggers(done.state, tab)).not.toContain("302043:action:1");
  });

  it("302043:A:3 Box of Earth: not offered with no location in play", () => {
    const { tab } = withBox(EFFECTS, []);
    expect(triggers(begin(tab.state).state, tab)).not.toContain("302043:action:1");
  });
});

describe("Roving Herbmaster (302044:A:1: the limit once per round holds again after a change of control)", () => {
  // Two players: seat 0 holds the Herbmaster and a damaged Leadership hero, and plays A Lesson in Caution (draw, then lower the threat by 2), which lowers its threat.
  const lowered = (effects: readonly Effect[], seats: 1 | 2 = 2, damage = 1) => {
    const heroes = [{ code: PAL, seat: 0 }, ...(seats === 2 ? [{ code: NOBLE, seat: 1 }] : [])];
    const made = table(effects, { seats, heroes, allies: [{ code: HERBMASTER, seat: 0 }], hand: [{ code: LESSON, seat: 0 }, { code: LESSON, seat: 0 }], playerDeck: fillers("card", 6) });
    const pal = idsOf(made, PAL);
    const tab = { ...made, state: updateCard(withThreat(made.state, 0, 30), pal, { damage }) };
    let run = play(begin(tab.state), tab, handOf(tab, LESSON));
    run = answered(run, tab, "threat");
    return { tab, run, pal, herb: idsOf(tab, HERBMASTER) };
  };

  // "Response: After a player reduces their threat, heal 1 damage from a character you control. Then, you may give control of Roving Herbmaster to another player.": the damage is healed, then control may pass.
  lineSpec("302044:A:1", "Roving Herbmaster: heals 1 damage after a threat reduction, then may give control", (effects) => {
    const { tab, run, pal, herb } = lowered(effects);
    expect(triggers(run.state, tab)).toContain("302044:response:1");
    const asked = used(run, tab, herb, "302044:response:1");
    expect(asked.state.cards[pal]?.damage ?? 0).toBe(0);
    expect(choices(asked.state, tab).sort()).toEqual(["give", "keep"]);
    const given = answered(asked, tab, "give");
    expect(given.state.cards[herb]?.controller).toBe(1);
    const kept = answered(used(run, tab, herb, "302044:response:1"), tab, "keep");
    expect(kept.state.cards[herb]?.controller).toBe(0);
  });

  // "(Limit once per round.)": the limit is the card's, so after it is passed on the new controller cannot use it again this round, and it is offered again next round.
  lineSpec("302044:A:1", "Roving Herbmaster: the limit stays with the card after a change of control", (effects) => {
    const { tab, run, pal, herb } = lowered(effects, 2, 2);
    const given = answered(used(run, tab, herb, "302044:response:1"), tab, "give");
    const second = play(given, tab, handOf(tab, LESSON, given));
    const again = answered(second, tab, "threat");
    expect(again.state.cards[pal]?.damage).toBe(1);
    expect(triggers(again.state, tab)).not.toContain("302044:response:1");
  });

  // "heal 1 damage from a character you control": with no damaged character, or alone at the table, the Response is not offered or cannot give control.
  it("302044:A:1 Roving Herbmaster: not offered with no damage, and no give option in a game of one", () => {
    const clean = lowered(EFFECTS, 2, 0);
    expect(triggers(clean.run.state, clean.tab)).not.toContain("302044:response:1");
    const solo = lowered(EFFECTS, 1);
    const asked = used(solo.run, solo.tab, solo.herb, "302044:response:1");
    expect(asked.state.cards[solo.pal]?.damage ?? 0).toBe(0);
    expect(asked.state.cards[solo.herb]?.controller).toBe(0);
    expect(choices(asked.state, solo.tab)).not.toContain("give");
  });
});

describe("Golden Crown (302050:A:1, A:2)", () => {
  const crowned = (effects: readonly Effect[], seats: 1 | 2 = 2) => {
    const tab = table(effects, {
      seats,
      heroes: [{ code: PAL, seat: 0 }, { code: EAGLEHERO, seat: 0 }, ...(seats === 2 ? [{ code: NOBLE, seat: 1 }] : [])],
      allies: [{ code: EAGLE, seat: 0 }],
      attached: [{ code: CROWN, host: EAGLEHERO }],
    });
    return { tab, crown: idsOf(tab, CROWN), eagle: idsOf(tab, EAGLE), host: idsOf(tab, EAGLEHERO), pal: idsOf(tab, PAL) };
  };

  // "Attach to an Eagle hero. Attached hero gains the Noble trait.": the Eagle hero is a Noble while the Crown is on it, the other hero is not.
  lineSpec("302050:A:1", "Golden Crown: attached hero gains Noble and the Crown goes on an Eagle hero", (effects) => {
    const { tab, host, pal } = crowned(effects, 1);
    expect(hasTrait(tab.state, host, "Noble", tab.ctx)).toBe(true);
    expect(hasTrait(tab.state, pal, "Noble", tab.ctx)).toBe(false);
  });

  // "Action: Exhaust Golden Crown to choose an Eagle ally you own. Either discard that ally and add 1 resource to attached hero's pool, or give control of it to another player.": the discard option.
  lineSpec("302050:A:2", "Golden Crown: discard the ally and add 1 resource to the attached hero", (effects) => {
    const { tab, crown, eagle, host } = crowned(effects);
    const run = used(begin(tab.state), tab, crown, "302050:action:1");
    expect(choices(run.state, tab).sort()).toEqual(["discard", "give"]);
    const done = answered(run, tab, "discard");
    expect(done.state.cards[eagle]?.zone).toBe("discard");
    expect(done.state.cards[host]?.resources).toBe((tab.state.cards[host]?.resources ?? 0) + 1);
    expect(done.state.cards[crown]?.exhausted).toBe(true);
    expect(triggers(done.state, tab)).not.toContain("302050:action:1");
  });

  // Same line: the give option passes control to the other player, and an ally the actor owns but another player controls can be chosen. Giving it is not leaving play.
  lineSpec("302050:A:2", "Golden Crown: give control of an Eagle ally to another player", (effects) => {
    const { tab, crown, eagle } = crowned(effects);
    const given = answered(used(begin(tab.state), tab, crown, "302050:action:1"), tab, "give");
    expect(given.state.cards[eagle]?.controller).toBe(1);
    expect(given.state.cards[eagle]?.zone).toBe("play");
    // Seat 1 now controls an Eagle that seat 0 owns: the Crown (seat 0) can pick it again, and giving it can only name the other player (seat 0).
    const ready = { ...given, state: updateCard(given.state, crown, { exhausted: false }) };
    const again = answered(used(ready, tab, crown, "302050:action:1"), tab, "give");
    expect(again.state.cards[eagle]?.controller).toBe(0);
  });

  // "give control of it to another player": alone at the table there is no give option.
  it("302050:A:2 Golden Crown: no give option in a game of one", () => {
    const { tab, crown, eagle } = crowned(EFFECTS, 1);
    // One option is left, so it resolves with no question.
    const run = used(begin(tab.state), tab, crown, "302050:action:1");
    expect(run.state.cards[eagle]?.zone).toBe("discard");
  });

  // The Action needs an Eagle ally the actor owns.
  it("302050:A:2 Golden Crown: not offered with no Eagle ally", () => {
    const tab = table(EFFECTS, { heroes: [{ code: PAL, seat: 0 }, { code: EAGLEHERO, seat: 0 }], allies: [{ code: CRITTER, seat: 0 }], attached: [{ code: CROWN, host: EAGLEHERO }] });
    expect(triggers(begin(tab.state).state, tab)).not.toContain("302050:action:1");
  });
});

describe("Hidden Roosts (302048:A:1)", () => {
  // The Crown's discard option makes the Eagle ally leave play; seat 0 holds Hidden Roosts, a card to draw and starts at threat 30.
  const leaving = (effects: readonly Effect[], ally: string) => {
    const made = table(effects, {
      heroes: [{ code: PAL, seat: 0 }, { code: EAGLEHERO, seat: 0 }],
      allies: [{ code: ally, seat: 0 }],
      attached: [{ code: CROWN, host: EAGLEHERO }],
      hand: [{ code: ROOSTS, seat: 0 }],
      playerDeck: fillers("card", 4),
    });
    const tab = { ...made, state: withThreat(made.state, 0, 30) };
    const run = used(begin(tab.state), tab, idsOf(tab, CROWN), "302050:action:1");
    // Only the discard option exists in a game of one, so the Eagle has left play and Roosts is offered.
    return { tab, run, roosts: idsOf(tab, ROOSTS) };
  };

  // "Response: When an Eagle ally leaves play, that ally's controller reduces their threat by X, where X is the printed cost of the ally. If X is 2 or less, that player also draws 1 card.": cost 2 lowers by 2 and draws.
  lineSpec("302048:A:1", "Hidden Roosts: threat falls by the printed cost and a cost of 2 draws 1 card", (effects) => {
    const { tab, run, roosts } = leaving(effects, EAGLE);
    expect(triggers(run.state, tab)).toContain("302048:response:1");
    const hand = run.state.seats[0].hand.length;
    const done = used(run, tab, roosts, "302048:response:1");
    expect(done.state.seats[0].threat).toBe(28);
    expect(done.state.seats[0].hand.length).toBe(hand);
  });

  // Same line: a printed cost of 3 lowers the threat by 3 and draws nothing.
  lineSpec("302048:A:1", "Hidden Roosts: a printed cost above 2 draws no card", (effects) => {
    const { tab, run, roosts } = leaving(effects, BIGEAGLE);
    const hand = run.state.seats[0].hand.length;
    const done = used(run, tab, roosts, "302048:response:1");
    expect(done.state.seats[0].threat).toBe(27);
    // Roosts left the hand and nothing came in.
    expect(done.state.seats[0].hand.length).toBe(hand - 1);
  });
});

describe("Hidden Roosts: that ally's controller (302048:A:1)", () => {
  // Seat 0 holds Roosts and the Crown. It gives its Eagle ally to seat 1, then discards it with the Crown: the ally's controller is seat 1 (at threat 30, with cards to draw), not the owner or the player of Roosts.
  lineSpec("302048:A:1", "Hidden Roosts: another player's Eagle leaving play lowers that player's threat and draws for that player", (effects) => {
    const made = table(effects, { seats: 2, heroes: [{ code: PAL, seat: 0 }, { code: EAGLEHERO, seat: 0 }, { code: NOBLE, seat: 1 }], allies: [{ code: EAGLE, seat: 0 }], attached: [{ code: CROWN, host: EAGLEHERO }], hand: [{ code: ROOSTS, seat: 0 }], playerDeck: [...fillers("card", 4, 0), ...fillers("card", 4, 1)] });
    const tab = { ...made, state: withThreat(withThreat(made.state, 1, 30), 0, 30) };
    const crown = idsOf(tab, CROWN);
    const given = answered(used(begin(tab.state), tab, crown, "302050:action:1"), tab, "give");
    expect(given.state.cards[idsOf(tab, EAGLE)]?.controller).toBe(1);
    const ready = { ...given, state: updateCard(given.state, crown, { exhausted: false }) };
    const gone = answered(used(ready, tab, crown, "302050:action:1"), tab, "discard");
    expect(triggers(gone.state, tab)).toContain("302048:response:1");
    const hands = [gone.state.seats[0].hand.length, gone.state.seats[1].hand.length];
    const done = used(gone, tab, idsOf(tab, ROOSTS), "302048:response:1");
    expect([done.state.seats[0].threat, done.state.seats[1].threat]).toEqual([30, 28]);
    // Roosts left seat 0's hand; seat 1 drew the card.
    expect([done.state.seats[0].hand.length, done.state.seats[1].hand.length]).toEqual([hands[0]! - 1, hands[1]! + 1]);
  });
});

describe("Hidden Roosts: only an Eagle ally leaving play is heard (302048:A:1)", () => {
  // "When an Eagle ally leaves play": an ally that is not an Eagle is discarded from play and the event is not offered; the same discard of an Eagle ally offers it.
  const discarded = (code: string) => {
    const tab = table(EFFECTS, { heroes: [{ code: PAL, seat: 0 }, { code: EAGLEHERO, seat: 0 }], allies: [{ code, seat: 0 }], hand: [{ code: ROOSTS, seat: 0 }] });
    const gone = settle(runInstruction({ ...tab.state, window: null }, { verb: "Discard", target: { kind: "self" } }, { seat: 0, sourceId: idsOf(tab, code) }, tab.ctx, []), tab.ctx, []);
    return { tab, state: gone, ally: idsOf(tab, code) };
  };
  it("302048:A:1 Hidden Roosts: a non-Eagle ally leaving play is not heard", () => {
    const control = discarded(EAGLE);
    expect(control.state.cards[control.ally]?.zone).toBe("discard");
    expect(triggers(control.state, control.tab)).toContain("302048:response:1");
    const other = discarded(CRITTER);
    expect(other.state.cards[other.ally]?.zone).toBe("discard");
    expect(triggers(other.state, other.tab)).not.toContain("302048:response:1");
  });
});

describe("Breath of Arda (302049:A:1)", () => {
  // Seat 0 owns two Eagles: Eagle Ally under its own control and Big Eagle, which seat 1 controls. Seat 0 pays X for the event in the Encounter phase.
  const scene = (effects: readonly Effect[]) => {
    const made = table(effects, { seats: 2, start: "encounter", heroes: [{ code: EAGLEHERO, seat: 0 }, { code: NOBLE, seat: 1 }], allies: [{ code: EAGLE, seat: 0 }, { code: BIGEAGLE, seat: 1 }], hand: [{ code: BREATH, seat: 0 }] });
    const big = idsOf(made, BIGEAGLE);
    // The action window of the Encounter phase: a pass window.
    const opened = { ...updateCard(made.state, big, { owner: 0 }), window: { kind: "pass" as const } };
    return { tab: { ...made, state: opened }, small: idsOf(made, EAGLE), big, breath: idsOf(made, BREATH), pal: idsOf(made, EAGLEHERO) };
  };
  const cast = (run: Run, tab: ReturnType<typeof table>, breath: string, pal: string, x: number): Run => sendUnledgered(run, { type: "PlayCard", cardId: breath, payments: [{ heroId: pal, amount: x }] }, tab.ctx);

  // "Return X Eagle allies you own (under any player's control) to your hand. Then, put each of those allies into play under any player's control, one at a time. Remove Breath of Arda from the game.": X is 2, so both Eagles come back, including the one seat 1 controls, and each enters under the player chosen for it.
  lineSpec("302049:A:1", "Breath of Arda: X owned Eagles return and enter play under a chosen player", (effects) => {
    const { tab, small, big, breath, pal } = scene(effects);
    let run = cast(begin(tab.state), tab, breath, pal, 2);
    expect(choices(run.state, tab).sort()).toEqual([small, big].sort());
    run = answered(run, tab, small);
    run = answered(run, tab, "seat:1");
    run = answered(run, tab, "seat:0");
    expect(run.state.cards[small]).toMatchObject({ zone: "play", controller: 1 });
    expect(run.state.cards[big]).toMatchObject({ zone: "play", controller: 0 });
    expect(run.state.cards[breath]?.zone).toBe("removed");
  });

  // Same line: X is 1, so only the Eagle chosen is returned; the other stays where it was.
  it("302049:A:1 Breath of Arda: X of 1 moves one Eagle only", () => {
    const { tab, small, big, breath, pal } = scene(EFFECTS);
    let run = cast(begin(tab.state), tab, breath, pal, 1);
    run = answered(run, tab, big);
    run = answered(run, tab, "seat:0");
    expect(run.state.cards[big]).toMatchObject({ zone: "play", controller: 0 });
    expect(run.state.cards[small]).toMatchObject({ zone: "play", controller: 0 });
    expect(run.state.cards[breath]?.zone).toBe("removed");
  });

  // X is offered only up to the Eagle allies the player owns in play: with 2 owned Eagles a payment of 3 is refused with a reason and 2 is accepted; the pay sheet stops at 2.
  it("302049:A:1 Breath of Arda: X above the number of owned Eagle allies is not offered", () => {
    const { tab, small, big, breath, pal } = scene(EFFECTS);
    expect(() => cast(begin(tab.state), tab, breath, pal, 3)).toThrow("X cannot be more than 2");
    const run = cast(begin(tab.state), tab, breath, pal, 2);
    expect(choices(run.state, tab).sort()).toEqual([small, big].sort());
    // One Eagle fewer owned in play: the top is 1.
    const gone = { ...tab, state: updateCard(tab.state, big, { owner: 1 }) };
    expect(() => cast(begin(gone.state), gone, breath, pal, 2)).toThrow("X cannot be more than 1");
  });

  // The Action needs an Eagle ally you own, and the Encounter phase.
  it("302049:A:1 Breath of Arda: not offered with no owned Eagle ally or outside the Encounter phase", () => {
    const { tab, breath } = scene(EFFECTS);
    expect(canPlay(tab.state, tab, breath)).toBe(true);
    const other = { ...tab.state, phase: "Quest" as const, boundaryPhase: "Quest" as const };
    expect(canPlay(other, tab, breath)).toBe(false);
    const none = table(EFFECTS, { seats: 2, heroes: [{ code: EAGLEHERO, seat: 0 }, { code: NOBLE, seat: 1 }], allies: [{ code: CRITTER, seat: 0 }], hand: [{ code: BREATH, seat: 0 }] });
    const ready = { ...none.state, phase: "Encounter" as const, boundaryPhase: "Encounter" as const, window: { kind: "pass" as const } };
    expect(canPlay(ready, none, idsOf(none, BREATH))).toBe(false);
  });
});

describe("Guided by Fate (302051:A:2, A:3)", () => {
  // Seat 0 plays Flight of the Eagles with the Eagle of the North set aside, over an encounter deck of 12 cards. `fate` is the seat that holds Guided by Fate (none: no copy in play).
  const deck12 = Array.from({ length: 12 }, () => LURKER);
  const flown = (effects: readonly Effect[], seed: number, fate: 0 | 1 | null, answer: string | false | null = null) => {
    const made = table(effects, {
      seats: 2,
      start: "planning",
      heroes: [{ code: EAGLEHERO, seat: 0 }, { code: NOBLE, seat: 1 }],
      allies: [{ code: EAGLE, seat: 0 }],
      hand: [{ code: FLIGHT, seat: 0 }],
      deck: deck12,
      setAside: [NORTH],
      attached: fate === null ? [] : [{ code: FATE, host: fate === 0 ? EAGLEHERO : NOBLE }],
    });
    // The scene gives every attachment to seat 0: Guided by Fate on the other player's hero is made theirs.
    const given = fate === 1 ? updateCard(made.state, idsOf(made, FATE), { controller: 1 }) : made.state;
    const tab = { ...made, state: { ...given, seed } };
    let run = sendUnledgered(begin(tab.state), { type: "PlayCard", cardId: idsOf(tab, FLIGHT), payments: [] }, tab.ctx);
    if (answer !== false && run.state.window?.kind === "choose") run = answered(run, tab, answer ?? choices(run.state, tab)[0] ?? "");
    return { tab, run, north: idsOf(tab, NORTH) };
  };
  const seeds = Array.from({ length: 16 }, (_, index) => index + 1);

  // "Response: When you would shuffle a set-aside card with the encounter keyword into the encounter deck, shuffle it into the top 5 cards instead.": the card lands among the top 6, and the cards below stay in their order.
  lineSpec("302051:A:2", "Guided by Fate: a set-aside Encounter card is shuffled into the top 5 cards", (effects) => {
    const positions = seeds.map((seed) => {
      const { tab, run, north } = flown(effects, seed, 0);
      expect(run.state.cards[north]?.zone).toBe("encounterDeck");
      expect(run.state.encounterDeck.length).toBe(13);
      // The cards below the top 6 are the deck's own, in their order.
      const before = tab.state.encounterDeck;
      expect(run.state.encounterDeck.slice(6)).toEqual(before.slice(5));
      return run.state.encounterDeck.indexOf(north);
    });
    expect(Math.max(...positions)).toBeLessThan(6);
    // The six cards are shuffled, so the card is not always on top.
    expect(new Set(positions).size).toBeGreaterThan(1);
  });

  // Same line: the Response is optional (rr.triggered-ability): its controller is asked "top" or "deck" when the card would be shuffled in, and the answer "deck" shuffles it into the whole encounter deck.
  it("302051:A:2 Guided by Fate: its controller is asked, and the answer deck shuffles into the whole deck", () => {
    const asked = flown(EFFECTS, 1, 0, false);
    // Nothing is answered yet.
    expect(asked.run.state.window).toMatchObject({ kind: "choose", seat: 0 });
    expect(choices(asked.run.state, asked.tab)).toEqual(["top", "deck"]);
    expect(asked.run.state.cards[asked.north]?.zone).toBe("setAside");
    const positions = seeds.map((seed) => {
      const { run, north } = flown(EFFECTS, seed, 0, "deck");
      expect(run.state.cards[north]?.zone).toBe("encounterDeck");
      expect(run.state.encounterDeck.length).toBe(13);
      return run.state.encounterDeck.indexOf(north);
    });
    expect(Math.max(...positions)).toBeGreaterThan(5);
    const top = seeds.map((seed) => flown(EFFECTS, seed, 0, "top")).map(({ run, north }) => run.state.encounterDeck.indexOf(north));
    expect(Math.max(...top)).toBeLessThan(6);
  });

  // Same line: only the controller's Guided by Fate applies to a card that player would shuffle; a copy another player controls does not. Without it the card goes anywhere in the deck.
  it("302051:A:2 Guided by Fate: another player's copy does not apply, so the card can go below the top 6", () => {
    const positions = seeds.map((seed) => {
      const { run, north } = flown(EFFECTS, seed, 1);
      return run.state.encounterDeck.indexOf(north);
    });
    expect(Math.max(...positions)).toBeGreaterThan(5);
    const none = seeds.map((seed) => {
      const { run, north } = flown(EFFECTS, seed, null);
      return run.state.encounterDeck.indexOf(north);
    });
    expect(Math.max(...none)).toBeGreaterThan(5);
  });
});

describe("Guided by Fate action (302051:A:3)", () => {
  // Seat 0 holds Guided by Fate, with `deck` cards in the encounter deck and `discard` in the encounter discard pile.
  const fated = (effects: readonly Effect[], deck: number, discard: number) => {
    const tab = table(effects, {
      heroes: [{ code: EAGLEHERO, seat: 0 }],
      attached: [{ code: FATE, host: EAGLEHERO }],
      deck: Array.from({ length: deck }, () => LURKER),
      discard: Array.from({ length: discard }, () => PLACE),
    });
    return { tab, fate: idsOf(tab, FATE), threat: tab.state.seats[0].threat };
  };

  // "Action: If the encounter deck has 5 or more cards in it, exhaust Guided by Fate and raise your threat by 1 to shuffle the top card of the encounter discard pile into the top 5 cards of the encounter deck.": the discard card joins the top 6, the deck grows by 1, the threat rises by 1 and the card is exhausted.
  lineSpec("302051:A:3", "Guided by Fate: shuffles the top discard card into the top 5 cards of the encounter deck", (effects) => {
    const positions = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((seed) => {
      const { tab, fate, threat } = fated(effects, 8, 2);
      const start = { ...tab.state, seed };
      const done = used(begin(start), tab, fate, "302051:action:1");
      expect(done.state.encounterDeck.length).toBe(9);
      expect(done.state.encounterDiscard.length).toBe(1);
      expect(done.state.seats[0].threat).toBe(threat + 1);
      expect(done.state.cards[fate]?.exhausted).toBe(true);
      const moved = done.state.encounterDeck.find((id) => start.encounterDiscard.includes(id));
      return done.state.encounterDeck.indexOf(moved ?? "");
    });
    expect(Math.max(...positions)).toBeLessThan(6);
    expect(new Set(positions).size).toBeGreaterThan(1);
  });

  // The Action needs 5 cards in the encounter deck and a card in the discard pile.
  it("302051:A:3 Guided by Fate: not offered with fewer than 5 deck cards or an empty discard pile", () => {
    const short = fated(EFFECTS, 4, 2);
    expect(triggers(begin(short.tab.state).state, short.tab)).not.toContain("302051:action:1");
    const empty = fated(EFFECTS, 8, 0);
    expect(triggers(begin(empty.tab.state).state, empty.tab)).not.toContain("302051:action:1");
    const exactly = fated(EFFECTS, 5, 1);
    expect(triggers(begin(exactly.tab.state).state, exactly.tab)).toContain("302051:action:1");
  });

  it("302051:A:3 Guided by Fate: exhausted, it is not offered again", () => {
    const { tab, fate } = fated(EFFECTS, 8, 2);
    const done = used(begin(tab.state), tab, fate, "302051:action:1");
    expect(triggers(done.state, tab)).not.toContain("302051:action:1");
  });
});
