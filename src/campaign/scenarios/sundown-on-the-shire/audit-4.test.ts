import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import { reduce, startScenario } from "../../../rules/engine/reduce.ts";
import { sundownStart, sundownWorld } from "../../../../test/scenarios/sundown-on-the-shire/game.ts";
import { lineDefault, lineSpec } from "../../../../test/harness/line-spec.ts";
import { allyCard } from "../../../../test/harness/scene-kit.ts";
import { act, at, battle, card, codes, CODE, endRound, engaged, go, id, midday, night, legal, reveal, table, threat, wolfDeck, wolfDiscard, zone, type Game, type Pick, type Setup } from "./audit-kit.ts";

// Sundown on the Shire tested from its printed lines (docs/agents/card-audit.md): the Setup and the quest cards. Readings: docs/scenarios/fell-summer/sundown-on-the-shire.md.

const CHICKENS = [CODE.pig, CODE.biddy, CODE.mertle, CODE.edith, CODE.duchess] as const;
const world = await sundownWorld();

/** A game dealt as a player starts it, both hands kept. */
function dealt(effects: readonly Effect[], seats: 1 | 2, seed: number, cards = world.ctx.cards): Game {
  const ctx = { ...world.ctx, effects, cards };
  let state = startScenario(sundownStart(seats, seed, "Normal"), ctx);
  while (state.window?.kind === "mulligan") {
    const kept = reduce(state, { type: "Keep" }, ctx);
    if (!kept.ok) throw new Error(kept.reason);
    state = kept.state;
  }
  return { ctx, state };
}
const chooses = (leave: string): Pick => (state) => (state.window?.kind === "choose" ? (state.window.options.includes(leave) ? leave : state.window.options[0]!) : "");
/** The Setup answered with `leave`, to the first resource phase. */
function left(effects: readonly Effect[], leave: string, seats: 1 | 2 = 2, seed = 4, pick?: Pick, cards = world.ctx.cards): Game {
  return go(dealt(effects, seats, seed, cards), (state) => state.phase === "Resource" && state.window?.kind === "pass", pick ?? chooses(leave));
}
const chickensOf = (game: Game, seat: number): string[] =>
  Object.values(game.state.cards).filter((one) => CHICKENS.includes(one.code as never) && (one.zone === "play" || one.zone === "attached") && one.controller === seat).map((one) => one.code);
const heroes = (game: Game, seat: number) => game.state.seats[seat]!.heroes.map((one) => game.state.cards[one]!);
const time = (game: Game) => card(game, CODE.morning);

describe("Journey to Woodhall 307099", () => {
  lineSpec("307099:A:1", "Setup: the Wolf deck, one Chicken each, the rest set aside, Morning in staging", (effects) => {
    for (const seats of [1, 2] as const) {
      const game = left(effects, "secondBreakfast", seats);
      const held = [...chickensOf(game, 0), ...(seats === 2 ? chickensOf(game, 1) : [])];
      expect(held.length).toBe(seats);
      expect(CHICKENS.filter((code) => zone(game, code) === "setAside").length).toBe(5 - seats);
      expect([zone(game, CODE.pack), zone(game, CODE.woodyEnd), zone(game, CODE.sunset), zone(game, CODE.morning), zone(game, CODE.bloodfeather) === "setAside"]).toEqual(["setAside", "setAside", "setAside", "staging", false]);
      // The non-unique Wolves of the Wolves set; Hungry Wolf is one of them.
      expect(wolfDeck(game).filter((code) => code === CODE.pack).length).toBe(0);
      expect(wolfDeck(game).length).toBeGreaterThan(5);
      expect(Object.values(game.state.cards).filter((one) => one.zone === "encounterDeck" && printedOf(game.ctx.cards, one.code).traits.includes("Wolf") && printedOf(game.ctx.cards, one.code).type === "enemy").length).toBe(0);
    }
  });

  lineSpec("307099:A:1", "After Breakfast: 1 damage to each hero, 1 hero each player exhausted, Morning stays", (effects) => {
    const game = left(effects, "breakfast");
    for (const seat of [0, 1]) {
      expect(heroes(game, seat).map((hero) => hero.damage)).toEqual(heroes(game, seat).map(() => 1));
      expect(heroes(game, seat).filter((hero) => hero.exhausted).length).toBe(1);
    }
    expect([time(game).face === "B", time(game).resources]).toEqual([false, 0]);
  });

  lineSpec("307099:A:1", "After Second Breakfast: Morning is flipped to Midday with no token and nothing else happens", (effects) => {
    const game = left(effects, "secondBreakfast");
    expect([time(game).face, time(game).resources, heroes(game, 0).some((hero) => hero.damage > 0 || hero.exhausted)]).toEqual(["B", 0, false]);
  });

  lineSpec("307099:A:1", "After Luncheon: each player may trade for a set-aside Chicken and put a card of their hand into play, and Midday takes 1 token", (effects) => {
    // The filler decks hold events, which cannot be put into play: their cards are allies here.
    const before = left(effects, "secondBreakfast");
    const cards = new Map(before.ctx.cards);
    for (const one of before.state.seats.flatMap((seat) => seat.hand)) {
      const code = before.state.cards[one]!.code;
      cards.set(code, allyCard(code, 1));
    }
    const held = [chickensOf(before, 0)[0]!, chickensOf(before, 1)[0]!];
    const offered: string[][] = [];
    const game = left(effects, "luncheon", 2, 4, (state) => {
      if (state.window?.kind !== "choose") return "";
      const options = state.window.options;
      if (options.includes("luncheon")) return "luncheon";
      const chickenOptions = options.filter((one) => CHICKENS.includes(state.cards[one]?.code as never));
      if (chickenOptions.length > 0) {
        offered.push(chickenOptions.map((one) => state.cards[one]!.code));
        return chickenOptions.find((one) => state.cards[one]!.zone === "setAside") ?? options[0]!;
      }
      return options.find((one) => state.cards[one]?.zone === "hand") ?? options[0]!;
    }, cards);
    // Each player is offered the set-aside Chickens and the other player's.
    expect(offered.length).toBeGreaterThanOrEqual(2);
    expect([chickensOf(game, 0).length, chickensOf(game, 1).length]).toEqual([1, 1]);
    expect([chickensOf(game, 0)[0] === held[0], chickensOf(game, 1)[0] === held[1]]).toEqual([false, false]);
    expect([time(game).face, time(game).resources]).toEqual(["B", 1]);
    // Six cards in hand after the draw, one of which was put into play.
    expect([game.state.seats[0].hand.length, game.state.seats[1].hand.length]).toEqual([before.state.seats[0].hand.length - 1, before.state.seats[1].hand.length - 1]);
  });

  lineSpec("307099:B:1", "When Revealed: each player discards until a location, and adds it to the staging area", (effects) => {
    for (const seats of [1, 2] as const) {
      const game = left(effects, "secondBreakfast", seats);
      const locations = game.state.staging.filter((one) => printedOf(game.ctx.cards, game.state.cards[one]!.code).type === "location");
      expect(locations.length).toBe(seats);
      expect(game.state.encounterDiscard.some((one) => printedOf(game.ctx.cards, game.state.cards[one]!.code).type === "location")).toBe(false);
    }
  });

  const dusk = (effects: readonly Effect[], stage: string): Game => endRound(table(effects, { stage, wolves: [CODE.scout, CODE.great], staging: [{ code: CODE.sunset, resources: 2 }] }), (state) => (state.window?.kind === "choose" ? (state.window.options.includes("threat") ? "threat" : state.window.options[0]!) : ""));

  lineSpec("307099:B:2", "when Sunset turns to Night on stage 1B the players lose", (effects) => {
    expect(dusk(effects, CODE.journey).state.lost).toBe(true);
  });

  it("307099:B:2 Night on stage 2B does not lose the game", () => {
    expect(dusk(EFFECTS, CODE.woods).state.lost ?? false).toBe(false);
  });
});

/** The quest phase of `stage` with `progress` on it, dh1 committing with 20 Willpower, to the travel step or the end of the game. */
function quest(effects: readonly Effect[], stage: string, progress: number, setup: Setup = {}): Game {
  let game = table(effects, { stage, progress, wolves: [CODE.scout, CODE.great, CODE.hunter], ...setup });
  const cards = new Map(game.ctx.cards);
  cards.set("dh1", { ...cards.get("dh1")!, willpower: 20, health: 30 });
  game = { ...game, ctx: { ...game.ctx, cards } };
  game = act(game, { type: "Commit", cardIds: [id(game.state, "dh1")] });
  return go(game, (state) => state.window?.kind === "travel" || state.phase === "Encounter" || state.window?.kind === "defense");
}
const stage = (game: Game): string => game.state.cards[game.state.questStage!]!.code;

describe("Searching Woody End 307100", () => {
  const second = (effects: readonly Effect[], timeCard: unknown, seats: 1 | 2 = 1): Game => quest(effects, CODE.journey, 14, { seats, staging: [timeCard as never], setAside: [CODE.woodyEnd] });

  lineSpec("307100:A:1", "Woody End joins the staging area, and in Sunset each player takes a Wolf card", (effects) => {
    const game = second(effects, CODE.sunset, 2);
    expect([stage(game), zone(game, CODE.woodyEnd) === "setAside", wolfDeck(game)]).toEqual([CODE.woods, false, [CODE.hunter]]);
  });

  it("307100:A:1 no Wolf card is revealed in Morning or in Midday", () => {
    for (const timeCard of [CODE.morning, midday()]) {
      const game = second(EFFECTS, timeCard);
      expect([stage(game), wolfDeck(game).length]).toEqual([CODE.woods, 3]);
    }
  });

  lineSpec("307100:B:2", "the players cannot advance while Woody End is in play", (effects) => {
    const game = quest(effects, CODE.woods, 9, { staging: [CODE.morning, CODE.woodyEnd] });
    expect([stage(game), game.state.cards[game.state.questStage!]!.progress >= 10]).toEqual([CODE.woods, true]);
  });
});

describe("Ambushed at the Campsite 307101", () => {
  const third = (effects: readonly Effect[], seats: 1 | 2): Game => quest(effects, CODE.woods, 9, { seats, staging: [CODE.morning], setAside: [CODE.pack] });

  lineSpec("307101:A:1", "in the quest phase the phase ends, each player engages a Wolf and Packleader arrives without attacking", (effects) => {
    const game = third(effects, 2);
    expect([stage(game), engaged(game, 0), engaged(game, 1), zone(game, CODE.pack), game.state.window?.kind === "defense", game.state.phase === "Quest"]).toEqual([CODE.camp, [CODE.scout], [CODE.great], "staging", false, false]);
  });

  const atCamp = (effects: readonly Effect[], setup: Setup): Game => endRound(table(effects, { stage: CODE.camp, wolves: [CODE.scout, CODE.great], ...setup }));

  lineSpec("307101:B:3", "at the end of the round with Packleader in the victory display the players win", (effects) => {
    const game = atCamp(effects, { staging: [CODE.morning], victory: [CODE.pack] });
    expect([game.state.stageCleared === true, game.state.lost ?? false, stage(game)]).toEqual([true, false, CODE.camp]);
  });

  lineSpec("307101:B:3", "otherwise they advance to stage 4A", (effects) => {
    const game = atCamp(effects, { staging: [CODE.morning, CODE.pack] });
    expect([stage(game), game.state.lost ?? false]).toEqual([CODE.flight, false]);
  });
});

describe("Flight to Woodhall 307102", () => {
  lineSpec("307102:A:1", "the encounter discard pile is shuffled into the deck and each player takes a Wolf card", (effects) => {
    const game = endRound(table(effects, { stage: CODE.camp, seats: 2, wolves: [CODE.scout, CODE.great, CODE.hunter], staging: [CODE.morning], discard: ["f3", "f3"] }));
    expect([stage(game), codes(game, "encounterDiscard").includes("f3"), wolfDeck(game)]).toEqual([CODE.flight, false, [CODE.hunter]]);
  });

  lineSpec("307102:B:1", "X is 15 per player: 15 with one player, 30 with two", (effects) => {
    const points = [1, 2].map((seats) => {
      const game = table(effects, { stage: CODE.flight, seats: seats as 1 | 2, staging: [CODE.morning] });
      return modifiedStat(game.state, game.state.cards[game.state.questStage!]!, "questPoints", game.ctx.cards);
    });
    expect(points).toEqual([15, 30]);
  });

  lineSpec("307102:B:1", "the card of the staging step comes from the Wolf deck", (effects) => {
    const game = quest(effects, CODE.flight, 0, { staging: [CODE.morning], deck: ["f0", "f0"] });
    expect([codes(game, "staging").includes("f0"), wolfDeck(game)]).toEqual([false, [CODE.great, CODE.hunter]]);
  });

  lineDefault("307102:B:3", "when the stage is defeated the players win", (effects) => {
    const game = quest(effects, CODE.flight, 14, { staging: [CODE.morning] });
    expect(game.state.stageCleared).toBe(true);
  });
});


describe("the Wolf deck and a card that leaves play in the middle of another effect", () => {
  it("307099:A:1 a destroyed Wolf goes to the Wolf discard pile, which is shuffled back at once when the deck is empty", () => {
    let game = travelTo();
    expect([zone(game, CODE.scout), engaged(game)]).toEqual(["engaged", [CODE.scout]]);
    game = strike(game);
    expect([wolfDeck(game), wolfDiscard(game), game.state.encounterDiscard.some((one) => game.state.cards[one]!.code === CODE.scout)]).toEqual([[CODE.scout], [], false]);
  });

  it("307066:B:1 a Chicken destroyed by Night's damage on stage 4B: the player still engages a Wolf", () => {
    let game = table(EFFECTS, { stage: CODE.flight, claimed: [{ code: CODE.mertle }], engaged: [{ code: CODE.scout, seat: 0 }], wolves: [CODE.great, CODE.hunter], staging: [night] });
    game = hurt(game, CODE.mertle, 2);
    game = endRound(game, (state) => (state.window?.kind === "choose" ? (state.window.options.find((one) => state.cards[one]?.code === CODE.mertle) ?? state.window.options[0]!) : ""));
    expect([zone(game, CODE.mertle), engaged(game), threat(game), game.state.lost ?? false]).toEqual(["removed", [CODE.scout, CODE.great], 31, false]);
  });

  it("307065:A:2 a Chicken destroyed by its own Fowl on stage 4B: the next player's Chicken still resolves and the card flips", () => {
    let game = table(EFFECTS, { stage: CODE.flight, seats: 2, claimed: [{ code: CODE.mertle }], play: [{ code: CODE.edith, seat: 1 }], staging: [CODE.morning] });
    game = hurt(game, CODE.mertle, 2);
    game = endRound(game, (state) => (state.window?.kind === "choose" ? (state.window.options.find((one) => state.cards[one]?.code === CODE.mertle) ?? state.window.options[0]!) : ""));
    expect([zone(game, CODE.mertle), threat(game, 1), card(game, CODE.morning).face, game.state.lost ?? false]).toEqual(["removed", 28, "B", false]);
  });

  it("307066:A:1 a player eliminated by 'Short' Conversation on stage 3B: their Chicken is removed and the game goes on", () => {
    const game = reveal(table(EFFECTS, { stage: CODE.camp, seats: 2, threat: [47, 28], claimed: [{ code: CODE.pig }], wolves: [CODE.scout, CODE.great], staging: [CODE.sunset] }), CODE.talk, (state) => (state.window?.kind === "choose" ? (state.window.options.includes("threat") ? "threat" : state.window.options[0]!) : ""));
    expect([game.state.seats[0].eliminated, zone(game, CODE.pig), card(game, CODE.sunset).resources, game.state.lost ?? false]).toEqual([true, "removed", 1, false]);
  });
});

function hurt(game: Game, code: string, damage: number): Game {
  const one = id(game.state, code);
  return { ...game, state: { ...game.state, cards: { ...game.state.cards, [one]: { ...game.state.cards[one]!, damage } } } };
}
/** Woody End is travelled to: the player engages the top Wolf card. */
function travelTo(): Game {
  const staged = table(EFFECTS, { stage: CODE.woods, staging: [CODE.morning, CODE.woodyEnd], claimed: [{ code: CODE.biddy }], wolves: [CODE.scout], deck: [CODE.peck, "f0"] });
  const travel = at(staged, "Travel");
  return go(act(travel, { type: "Travel", locationId: id(travel.state, CODE.woodyEnd) }), (state) => state.window?.kind !== "choose");
}
/** The engaged Scout Wolf, on its last hit point, attacks and Peck and Scratch is its shadow card. */
function strike(game: Game): Game {
  let next = battle(at(hurt(game, CODE.scout, 2), "Encounter"), (state) => state.window?.kind === "defense");
  next = act(next, { type: "Undefended", heroId: id(next.state, "dh1") });
  return go(next, (state) => state.pendingAttack == null && state.window?.kind !== "choose");
}

it("307101:A:1 reached outside the quest phase (Legolas in the players' attacks), the phase goes on and Packleader arrives", () => {
  let game = table(EFFECTS, { stage: CODE.woods, progress: 9, wolves: [CODE.great, CODE.hunter], staging: [CODE.morning], setAside: [CODE.pack], engaged: [{ code: CODE.scout, damage: 2 }], heroes: [{ code: "01005", seat: 0 }], extra: ["01005"] });
  game = at(game, "PlayerAttacks");
  game = act(game, { type: "DeclareAttackers", enemyId: id(game.state, CODE.scout), attackerIds: [id(game.state, "01005")] });
  for (let guard = 0; guard < 5 && stage(game) !== CODE.camp; guard += 1) {
    const response = legal(game).find((intent) => intent.type === "Trigger");
    game = act(game, game.state.window?.kind === "choose" ? { type: "Choose", optionId: game.state.window.options[0]! } : (response ?? { type: "Pass" }));
  }
  expect([stage(game), game.state.phase, zone(game, CODE.pack), engaged(game)]).toEqual([CODE.camp, "Combat", "staging", [CODE.great]]);
});
