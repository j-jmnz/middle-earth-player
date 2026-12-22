import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { attachmentTargets } from "../../../rules/player/planning.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { act, at, battle, card, codes, CODE, endRound, engaged, go, id, midday, night, prefer, reveal, table, targets, threat, wolfDeck, wolfDiscard, zone, type Game, type Setup } from "./audit-kit.ts";

// Sundown on the Shire tested from its printed lines (docs/agents/card-audit.md): the Chickens, Bloodfeather and the Hungry Wolf. Readings: docs/scenarios/fell-summer/sundown-on-the-shire.md.

const morning = (effects: readonly Effect[], setup: Setup = {}): Game => table(effects, { stage: CODE.woods, ...setup, staging: [CODE.morning, ...(setup.staging ?? [])] });
const SELF_PRESERVATION = "01072";

describe("the Chickens", () => {
  for (const [line, chicken] of [["307067:A:1", CODE.pig], ["307068:A:1", CODE.biddy], ["307069:A:1", CODE.mertle], ["307070:A:1", CODE.edith]] as const) {
    lineSpec(line, "cannot have player card attachments, and a hero still can", (effects) => {
      const game = morning(effects, { claimed: [{ code: chicken }], hand: [SELF_PRESERVATION], extra: [SELF_PRESERVATION] });
      const hosts = attachmentTargets({ ...game.state, activeSeat: 0 }, id(game.state, SELF_PRESERVATION), game.ctx).map((one) => game.state.cards[one]!.code);
      expect(hosts.sort()).toEqual(["dh1", "dh2"]);
    });
  }

  lineSpec("307067:A:2", "Pig puts 1 resource token on a Distracting active location", (effects) => {
    const game = endRound(morning(effects, { claimed: [{ code: CODE.pig }], active: "307028" }));
    expect(card(game, "307028").resources).toBe(1);
  });

  it("307067:A:2 does nothing for an active location without the trait, or a staged Distracting one", () => {
    const game = endRound(morning(EFFECTS, { claimed: [{ code: CODE.pig }], active: CODE.woodyEnd, staging: ["307028"] }));
    expect([card(game, CODE.woodyEnd).resources, card(game, "307028").resources]).toEqual([0, 0]);
  });

  lineSpec("307068:A:2", "Biddy puts a Savage Pup from the Wolf deck into play engaged with her controller, the second player", (effects) => {
    const game = endRound(morning(effects, { seats: 2, play: [{ code: CODE.biddy, seat: 1 }], wolves: [CODE.pup, CODE.scout] }));
    expect([engaged(game, 0), engaged(game, 1), wolfDeck(game)]).toEqual([[], [CODE.pup], [CODE.scout]]);
  });

  lineSpec("307068:A:2", "another card goes to the Wolf discard pile", (effects) => {
    const game = endRound(morning(effects, { claimed: [{ code: CODE.biddy }], wolves: [CODE.scout, CODE.pup] }));
    expect([engaged(game), wolfDeck(game), wolfDiscard(game)]).toEqual([[], [CODE.pup], [CODE.scout]]);
  });

  it("307068:A:2 with the Wolf deck and its discard pile empty no character is discarded", () => {
    const game = endRound(morning(EFFECTS, { claimed: [{ code: CODE.biddy }] }));
    expect(codes(game, "discard")).toEqual([]);
  });

  lineSpec("307069:A:2", "Mertle's controller deals 1 damage to a character they control, herself included", (effects) => {
    const game = endRound(morning(effects, { seats: 2, play: [{ code: CODE.mertle, seat: 1 }] }), prefer(CODE.mertle));
    expect([card(game, CODE.mertle).damage, card(game, "dh1").damage, card(game, "dh3").damage]).toEqual([1, 0, 0]);
  });

  describe("Edith", () => {
    const run = (effects: readonly Effect[], setup: Setup, time: unknown = CODE.morning): Game => endRound(table(effects, { stage: CODE.woods, claimed: [{ code: CODE.edith }], ...setup, staging: [time as never] }), prefer("wolf", "dh2"));

    lineSpec("307070:A:2", "Midday lowers threat by 1 and exhausts nothing", (effects) => {
      const game = run(effects, {}, midday());
      expect([threat(game), card(game, "dh2").exhausted]).toEqual([28, false]);
    });

    // The refresh phase readies every card before the end of the round, so an exhausted card here was exhausted by Edith.
    lineSpec("307070:A:2", "Sunset lowers threat by 1 and exhausts another character", (effects) => {
      const game = run(effects, { wolves: [CODE.hunter] }, CODE.sunset);
      expect([threat(game), card(game, "dh2").exhausted, card(game, CODE.edith).exhausted, engaged(game)]).toEqual([28, true, false, [CODE.hunter]]);
    });

    lineSpec("307070:A:2", "Night exhausts another character and lowers no threat", (effects) => {
      const game = run(effects, { wolves: [CODE.hunter] }, night);
      expect([threat(game), card(game, "dh2").exhausted]).toEqual([31, true]);
    });
  });

  describe("Duchess", () => {
    const held = (effects: readonly Effect[], setup: Setup = {}): Game => morning(effects, { claimed: [{ code: CODE.duchess, by: "dh2" }], ...setup });

    lineSpec("307071:A:1", "damage dealt to Duchess is dealt to the attached hero instead", (effects) => {
      const game = reveal(held(effects), CODE.fox, prefer("damage", CODE.duchess));
      expect([card(game, "dh2").damage, card(game, CODE.duchess).damage, zone(game, CODE.duchess)]).toEqual([1, 0, "attached"]);
    });

    lineSpec("307071:A:2", "the controller names a type and discards the top card: a match gives the hero 1 resource", (effects) => {
      // The refresh phase gives each hero 1 resource; Duchess's hero has one more.
      const game = endRound(held(effects), prefer("event"));
      expect([card(game, "dh2").resources - card(game, "dh1").resources, codes(game, "discard")]).toEqual([1, ["filler"]]);
    });

    it("307071:A:2 gives no resource when the discarded card has another type", () => {
      const game = endRound(held(EFFECTS), prefer("ally"));
      expect([card(game, "dh2").resources - card(game, "dh1").resources, codes(game, "discard")]).toEqual([0, ["filler"]]);
    });
  });
});

describe("Bloodfeather 307072", () => {
  const bird = (effects: readonly Effect[], setup: Setup = {}): Game => at(morning(effects, { ...setup, staging: [CODE.bloodfeather, ...(setup.staging ?? [])] }), "Encounter");

  lineSpec("307072:A:1", "he attacks each player from the staging area, first player first", (effects) => {
    let game = battle(bird(effects, { seats: 2, firstPlayer: 1 }), (state) => state.window?.kind === "defense");
    const order: number[] = [];
    while (game.state.window?.kind === "defense") {
      const seat = game.state.window.seat;
      order.push(seat);
      game = act(game, { type: "Undefended", heroId: game.state.seats[seat]!.heroes[0]! });
      game = go(game, (state) => state.window?.kind === "defense" || state.window?.kind === "playerAttack" || state.phase !== "Combat");
    }
    expect([order, zone(game, CODE.bloodfeather), engaged(game, 0), engaged(game, 1)]).toEqual([[1, 0], "staging", [], []]);
  });

  lineSpec("307072:A:1", "he cannot be optionally engaged, and a Wolf in the staging area still can", (effects) => {
    const game = bird(effects, { staging: [CODE.scout] });
    expect(targets(game, "Engage")).toEqual([id(game.state, CODE.scout)]);
  });

  it("307072:A:1 a player he is considered engaged with can attack him where he stands, with one player", () => {
    let game = at(morning(EFFECTS, { staging: [CODE.bloodfeather] }), "PlayerAttacks");
    game = act(game, { type: "DeclareAttackers", enemyId: id(game.state, CODE.bloodfeather), attackerIds: [id(game.state, "dh1")] });
    game = go(game, (state) => state.pendingAttack == null && state.window?.kind !== "choose");
    // Attack 2 against Defense 1 and 1 hit point.
    expect(zone(game, CODE.bloodfeather)).not.toBe("staging");
  });

  lineSpec("307072:A:2", "only a Chicken can be declared as a defender against him", (effects) => {
    const game = battle(bird(effects, { claimed: [{ code: CODE.pig }] }), (state) => state.window?.kind === "defense");
    expect(targets(game, "DeclareDefender")).toEqual([id(game.state, CODE.pig)]);
  });
});

describe("Hungry Wolf 307073", () => {
  const hungry = (effects: readonly Effect[], setup: Setup = {}): Game => at(morning(effects, { engaged: [{ code: CODE.hungry, seat: 0 }], ...setup }), "Encounter");
  const defence = (game: Game): Game => battle(game, (state) => state.window?.kind === "defense");
  const over = (game: Game): Game => go(game, (state) => state.pendingAttack == null && state.window?.kind !== "choose");
  const bare = (game: Game): Game => over(act(game, { type: "Undefended", heroId: id(game.state, "dh1") }));

  lineSpec("307073:A:1", "an undefended attack is placed on the Chicken, and Pig leaving play on stage 2B loses the game", (effects) => {
    const game = bare(defence(hungry(effects, { claimed: [{ code: CODE.pig }] })));
    expect([card(game, "dh1").damage, game.state.lost ?? false]).toEqual([0, true]);
  });

  lineSpec("307073:A:1", "a Chicken with more hit points than the attack keeps the damage, and a defending hero takes none", (effects) => {
    const game = defence(hungry(effects, { claimed: [{ code: CODE.mertle }] }));
    const after = over(act(game, { type: "DeclareDefender", defenderId: id(game.state, "dh1") }));
    // Attack 3 against the hero's Defense 2.
    expect([card(after, "dh1").damage, card(after, CODE.mertle).damage]).toEqual([0, 1]);
  });

  lineSpec("307073:A:1", "with Duchess the damage goes on her hero, not the one the attack was on", (effects) => {
    const game = bare(defence(hungry(effects, { claimed: [{ code: CODE.duchess, by: "dh2" }] })));
    expect([card(game, "dh1").damage, card(game, "dh2").damage]).toEqual([0, 3]);
  });

  lineSpec("307073:A:1", "it is the defending player's Chicken: the second player's, not the first player's", (effects) => {
    let game = hungry(effects, { stage: CODE.flight, seats: 2, engaged: [{ code: CODE.hungry, seat: 1 }], claimed: [{ code: CODE.mertle }], play: [{ code: CODE.biddy, seat: 1 }] });
    game = defence(game);
    game = over(act(game, { type: "Undefended", heroId: id(game.state, "dh3") }));
    // Attack 3 destroys Biddy (3 hit points): stage 4B removes her. Mertle and the hero take nothing.
    expect([card(game, CODE.mertle).damage, card(game, "dh3").damage, zone(game, CODE.biddy)]).toEqual([0, 0, "removed"]);
  });

  it("307073:A:1 with no Chicken the hero takes the damage", () => {
    const game = bare(defence(hungry(EFFECTS)));
    expect(card(game, "dh1").damage).toBe(3);
  });
});

describe("a Chicken leaves play", () => {
  // Each way, on the stage that answers it. Mertle's own Fowl deals the last point of damage to her.
  const destroyed = (effects: readonly Effect[], stage: string, setup: Setup = {}): Game => {
    const game = table(effects, { stage, ...setup, staging: [CODE.morning], claimed: [{ code: CODE.mertle }] });
    const hurt = { ...game, state: { ...game.state, cards: { ...game.state.cards, [id(game.state, CODE.mertle)]: { ...card(game, CODE.mertle), damage: 2 } } } };
    // The first player has the Time objective resolve before the stage card, so the Chicken leaves while this stage is up.
    return endRound(hurt, prefer(CODE.morning, CODE.mertle));
  };

  lineSpec("307099:B:2", "destroyed on stage 1B, the players lose", (effects) => {
    expect(destroyed(effects, CODE.journey).state.lost).toBe(true);
  });

  lineSpec("307100:B:1", "destroyed on stage 2B, the players lose", (effects) => {
    expect(destroyed(effects, CODE.woods).state.lost).toBe(true);
  });

  lineSpec("307101:B:2", "destroyed on stage 3B, the Chicken is removed from the game and its controller's threat rises by 3", (effects) => {
    const game = destroyed(effects, CODE.camp, { wolves: [CODE.scout] });
    expect([zone(game, CODE.mertle), threat(game), game.state.lost ?? false]).toEqual(["removed", 32, false]);
  });

  lineSpec("307102:B:2", "destroyed on stage 4B, the Chicken is removed from the game and no threat rises", (effects) => {
    const game = destroyed(effects, CODE.flight);
    expect([zone(game, CODE.mertle), threat(game), game.state.lost ?? false]).toEqual(["removed", 29, false]);
  });

  // The hero under Duchess is destroyed by the Hungry Wolf.
  const host = (effects: readonly Effect[], stage: string): Game => {
    const game = table(effects, { stage, staging: [CODE.morning], engaged: [{ code: CODE.hungry, seat: 0 }], claimed: [{ code: CODE.duchess, by: "dh2" }] });
    const hurt = { ...game, state: { ...game.state, cards: { ...game.state.cards, [id(game.state, "dh2")]: { ...card(game, "dh2"), damage: 5 } } } };
    let next = battle(at(hurt, "Encounter"), (state) => state.window?.kind === "defense");
    next = act(next, { type: "Undefended", heroId: id(next.state, "dh1") });
    return go(next, (state) => state.pendingAttack == null && state.window?.kind !== "choose");
  };

  lineSpec("307100:B:1", "Duchess leaves play with her destroyed hero, and the players lose", (effects) => {
    const game = host(effects, CODE.woods);
    expect([zone(game, "dh2") === "attached", game.state.lost ?? false]).toEqual([false, true]);
  });

  lineSpec("307101:B:2", "Duchess leaves play with her destroyed hero on stage 3B: removed, and 3 threat", (effects) => {
    const game = host(effects, CODE.camp);
    expect([zone(game, CODE.duchess), threat(game), game.state.lost ?? false]).toEqual(["removed", 31, false]);
  });

  // The first player is eliminated at the end of the round by Sunset's threat.
  const eliminated = (effects: readonly Effect[], stage: string, seat: 0 | 1 = 0): Game => {
    const game = table(effects, { stage, seats: 2, wolves: [CODE.scout, CODE.great, CODE.hunter], staging: [CODE.sunset], threat: seat === 0 ? [47, 28] : [28, 47], ...(seat === 0 ? { claimed: [{ code: CODE.pig }] } : { play: [{ code: CODE.pig, seat: 1 }] }) });
    return endRound(game, prefer("threat", CODE.sunset));
  };

  for (const [line, stage] of [["307099:B:2", CODE.journey], ["307100:B:1", CODE.woods]] as const) {
    lineSpec(line, "a player is eliminated: their Chicken leaves play and the players lose", (effects) => {
      expect(eliminated(effects, stage).state.lost).toBe(true);
    });
  }

  lineSpec("307102:B:2", "the Chicken of an eliminated player is removed from the game and the other player plays on", (effects) => {
    const game = eliminated(effects, CODE.flight);
    expect([game.state.seats[0].eliminated, zone(game, CODE.pig), game.state.lost ?? false]).toEqual([true, "removed", false]);
  });

  lineSpec("307101:B:2", "the Chicken of an eliminated player is removed and the other player plays on", (effects) => {
    const game = eliminated(effects, CODE.camp);
    expect([game.state.seats[0].eliminated, zone(game, CODE.pig), game.state.lost ?? false]).toEqual([true, "removed", false]);
  });
});
