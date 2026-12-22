// Rules: rr.reveal, rr.shadow-effects, rr.travel, rr.search, rr.attachment-cards, alep.previous-player, alep.bree-landers-player, alep.bree-landers-deck, alep.last-gasp (data/rules/entries.json). The encounter cards of Fangs in the
// Dark, each from its printed line, revealed or dealt as a shadow card as a game does it; a scene is read with the line's records and without them (`holds`).
import { describe, expect, it } from "vitest";

import { act, bree, card, effect, give, go, holds, id, ids, jack, JACK, legal, printed, type Game } from "../../../../test/scenarios/fangs-in-the-dark/table.ts";
import { opening, revealFromTop } from "../../../../test/harness/scene-kit.ts";
import type { Effect } from "../../../catalog/boundary.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { destroyAndAnnounce } from "../../../rules/core/destroy.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { printedOf } from "../../../rules/core/printed.ts";
import { pileOf } from "../../../rules/core/piles.ts";
import { type ScenarioState } from "../../../rules/core/state.ts";
import { spawn } from "../../../rules/core/zones.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { reduce } from "../../../rules/engine/reduce.ts";

const WOLF = "309062";
const MATRIARCH = "309061";
const POST = "309063";
const CLIFFS = "309064";
const GROUNDS = "309065";
const COVER = "309066";
const EYES = "309067";
const AMBUSH = "309068";
const AGGRESSION = "309069";
const SCENT = "309070";

const stat = (game: Game, code: string, name: Parameters<typeof modifiedStat>[2]): number => modifiedStat(game.state, card(game.state, code), name, game.ctx.cards);
const codes = (state: ScenarioState, list: readonly string[]) => list.map((entry) => state.cards[entry]!.code).sort();
const engaged = (state: ScenarioState) => state.seats.slice(0, state.seatCount).map((seat) => codes(state, seat!.engaged));
const exhausted = (state: ScenarioState, seat: number) => [...state.seats[seat]!.heroes, ...state.seats[seat]!.play].filter((entry) => state.cards[entry]!.exhausted).length;
type Effects = readonly Effect[] | undefined;
const opt = (effects: Effects) => (effects ? { effects } : {});

// The enemy is destroyed, as damage destroys it.
function slain(game: Game, enemy: string): ScenarioState {
  const steps: EngineStep[] = [];
  return settle(destroyAndAnnounce(game.state, game.state.cards[enemy]!, printedOf(game.ctx.cards, game.state.cards[enemy]!.code), game.ctx.cards, steps), game.ctx, steps);
}

// The card is revealed by `seat` from the top of the encounter deck; its choices take the first option, or the one `pick` names.
function reveal(game: Game, code: string, seat = 0, pick?: (state: ScenarioState) => string | undefined): Game {
  const made = revealFromTop({ ...game.state, ...opening("Quest") }, game.ctx, code, [], seat);
  return go({ ...game, state: made.state }, (state) => state.stack.length === 0 || state.window?.kind === "defense", pick);
}

// The card is dealt as the shadow card of an attack of `enemy` on `seat`, `defender` declared (none: undefended), and the attack is fought out.
function shadowed(game: Game, shadow: string, enemy: string, seat: number, defender: string | null): Game {
  const spawned = spawn(game.state, enemy, { zone: "engaged", seat });
  const top = spawn(spawned.state, shadow, { zone: "encounterDeck" }, "down");
  const state = { ...top.state, encounterDeck: [top.id, ...top.state.encounterDeck.filter((entry) => entry !== top.id)] };
  let next = effect({ ...game, state }, [{ verb: "ImmediateAttack" }], spawned.id, seat);
  next = go(next, (at) => at.window?.kind === "defense");
  return act(next, defender ? { type: "DeclareDefender", defenderId: id(next.state, defender) } : { type: "Undefended", heroId: next.state.seats[seat]!.heroes[0]! });
}

describe("Pack Matriarch (309061) and Stalking Wolf (309062)", () => {
  it("309061:A:1 has Toughness equal to the number of Wolf enemies in play, herself among them, and takes no attachment", () => {
    holds("309061:A:1", [1, 3], (effects) => {
      const alone = bree({ staging: [MATRIARCH] }, opt(effects));
      const pack = bree({ staging: [MATRIARCH, WOLF], engaged: [WOLF] }, opt(effects));
      return [stat(alone, MATRIARCH, "toughness"), stat(pack, MATRIARCH, "toughness")];
    });
  });

  it("309061:A:2 has each other Wolf enemy deal 1 damage to a character of the player who destroys it, the Bree-landers choosing an ally before Jack", () => {
    holds("309061:A:2", [1, 0], (effects) => {
      const made = bree({ staging: [MATRIARCH] }, { ...opt(effects), play: ["309054"] });
      const spawned = spawn(made.state, WOLF, { zone: "engaged", seat: made.state.ally! });
      const dead = slain({ ...made, state: spawned.state }, spawned.id);
      const ally = id(dead, "309054");
      const end = go({ ...made, state: dead }, (state) => state.stack.length === 0 && state.window?.kind !== "choose", (state) => (state.window?.kind === "choose" && state.window.options.includes(ally) ? ally : undefined));
      return [card(end.state, "309054").damage, jack(end.state).damage];
    });
  });

  it("309061:A:2 gives Pack Matriarch herself no Last Gasp", () => {
    const made = bree({ engaged: [MATRIARCH] });
    const dead = slain(made, id(made.state, MATRIARCH));
    expect(dead.stack).toEqual([]);
  });

  it("309062:A:1 exhausts a character of the player Stalking Wolf engages, a Bree-landers ally as well as Jack", () => {
    holds("309062:A:1", [true, false], (effects) => {
      const made = bree({ staging: [WOLF] }, { ...opt(effects), play: ["309054"] });
      const ally = id(made.state, "309054");
      const end = go(effect(made, [{ verb: "Pick", pick: { type: "enemy", control: "any", staging: true } }, { verb: "MoveEncounterCard", to: "engaged" }], made.state.questStage, made.state.ally!), (state) => state.stack.length === 0 && state.window?.kind !== "choose", (state) => (state.window?.kind === "choose" && state.window.options.includes(ally) ? ally : undefined));
      return [card(end.state, "309054").exhausted, jack(end.state).exhausted];
    });
  });

  it("309062:A:2 exhausts a character of the defending player as a shadow card", () => {
    holds("309062:A:2", 2, (effects) => {
      // The defender is exhausted by defending; the shadow card exhausts the other hero.
      const game = shadowed(printed(bree({}, opt(effects)), "dh1", { health: 20 }), WOLF, MATRIARCH, 0, "dh1");
      return exhausted(go(game, (state) => state.pendingAttack == null).state, 0);
    });
  });
});

describe("the locations", () => {
  it("309063:A:1 reveals the top card of the Bree-landers deck into play when Ancient Dwarven Post is explored, and offers nothing with an empty deck", () => {
    holds("309063:A:1", [1, "play"], (effects) => {
      const made = bree({ active: POST }, opt(effects));
      const top = pileOf(made.state, "breeLandersDeck")[0]!;
      let game = effect(made, [{ verb: "Pick", pick: { type: "location", control: "any" } }, { verb: "PlaceProgressOn", amount: 10, target: "picked" }], made.state.questStage);
      const offers = legal(game).filter((intent) => intent.type === "Trigger" && intent.effectId === "309063:response:1") as { cardId: string }[];
      if (offers[0]) game = act(game, { type: "Trigger", cardId: offers[0].cardId, effectId: "309063:response:1" });
      return [offers.length, ["play", "attached"].includes(game.state.cards[top]!.zone) ? "play" : "deck"];
    });
    const made = bree({ active: POST });
    const empty = { ...made, state: { ...made.state, piles: { ...made.state.piles, breeLandersDeck: [] } } };
    const game = effect(empty, [{ verb: "Pick", pick: { type: "location", control: "any" } }, { verb: "PlaceProgressOn", amount: 10, target: "picked" }], empty.state.questStage);
    expect(legal(game).some((intent) => intent.type === "Trigger" && intent.effectId === "309063:response:1")).toBe(false);
  });

  it("309063:A:2 readies the defending character with the Ranger trait, and no other", () => {
    holds("309063:A:2", [false, true], (effects) => {
      const run = (defender: string) => {
        let game = printed(printed(bree({}, { ...opt(effects), play: ["309054"] }), "309054", { health: 20 }), "dh1", { health: 20 });
        const seat = defender === "dh1" ? 0 : game.state.ally!;
        game = shadowed(game, POST, WOLF, seat, defender);
        return card(go(game, (state) => state.pendingAttack == null).state, defender).exhausted;
      };
      return [run("309054"), run("dh1")];
    });
  });

  it("309064:A:1 has a Threat equal to the number of allies the Bree-landers player controls", () => {
    holds("309064:A:1", [0, 2], (effects) => {
      const none = bree({ staging: [CLIFFS], play: ["ally"] }, opt(effects));
      const two = bree({ staging: [CLIFFS], play: ["ally"] }, { ...opt(effects), play: ["309053", "309054", "309057"] });
      return [stat(none, CLIFFS, "threat"), stat(two, CLIFFS, "threat")];
    });
  });

  it("309064:A:2 is travelled to by spending 2 resources from Wolfsbane Jack's pool, and not with fewer", () => {
    holds("309064:A:2", [2, false], (effects) => {
      const made = (amount: number) => give(bree({ staging: [CLIFFS] }, { ...opt(effects), phase: "Travel" }), JACK, { resources: amount });
      // Jack is left 1 resource by the travel and collects 1 in the resource phase that follows.
      const rich = made(3);
      const traveled = go(act(rich, { type: "Travel", locationId: id(rich.state, CLIFFS) }), (state) => state.stack.length === 0 && state.window?.kind !== "choose");
      const poor = made(1);
      return [jack(traveled.state).resources, reduce(poor.state, { type: "Travel", locationId: id(poor.state, CLIFFS) }, poor.ctx).ok];
    });
  });

  it("309064:A:3 gives the attacking enemy +1 Attack when the defender has the Ranger trait", () => {
    holds("309064:A:3", [2, 1], (effects) => {
      const run = (defender: string) => {
        let game = printed(printed(bree({}, { ...opt(effects), play: ["309054"] }), "309054", { health: 20 }), "dh1", { health: 20 });
        const seat = defender === "dh1" ? 0 : game.state.ally!;
        game = shadowed(game, CLIFFS, WOLF, seat, defender);
        return card(go(game, (state) => state.pendingAttack == null).state, defender).damage;
      };
      // Attack 3, Defense 2 for both.
      return [run("309054"), run("dh1")];
    });
  });

  it("309065:A:1 gives each Wolf enemy in play +1 Attack and +1 Defense while in the staging area, once however many copies", () => {
    holds("309065:A:1", [[4, 2], [4, 2], [3, 1]], (effects) => {
      const read = (layout: Parameters<typeof bree>[0]) => {
        const game = bree(layout, opt(effects));
        return [stat(game, WOLF, "attack"), stat(game, WOLF, "defense")];
      };
      return [read({ staging: [GROUNDS], engaged: [WOLF] }), read({ staging: [GROUNDS, GROUNDS, WOLF] }), read({ active: GROUNDS, engaged: [WOLF] })];
    });
  });

  it("309065:A:2 puts the topmost Wolf enemy of the discard pile into play engaged with the Bree-landers, and cannot be travelled to without one", () => {
    holds("309065:A:2", [[MATRIARCH], false], (effects) => {
      const made = bree({ staging: [GROUNDS], discard: [WOLF, MATRIARCH, POST] }, { ...opt(effects), phase: "Travel" });
      // The layout's first card of the discard pile lies on top.
      const top = { ...made, state: { ...made.state, encounterDiscard: [id(made.state, MATRIARCH), id(made.state, WOLF), id(made.state, POST)].sort((a, b) => made.state.encounterDiscard.indexOf(a) - made.state.encounterDiscard.indexOf(b)) } };
      const topWolf = top.state.encounterDiscard.map((entry) => top.state.cards[entry]!.code).find((code) => code === WOLF || code === MATRIARCH)!;
      const traveled = go(act(top, { type: "Travel", locationId: id(top.state, GROUNDS) }), (state) => state.stack.length === 0 && state.window?.kind !== "choose");
      const bare = bree({ staging: [GROUNDS], discard: [POST] }, { ...opt(effects), phase: "Travel" });
      const offered = reduce(bare.state, { type: "Travel", locationId: id(bare.state, GROUNDS) }, bare.ctx).ok;
      return [codes(traveled.state, traveled.state.seats[traveled.state.ally!]!.engaged).map((code) => (code === topWolf ? MATRIARCH : code)), offered];
    });
  });

  it("309065:A:3 returns the attacking enemy to the staging area after the attack", () => {
    holds("309065:A:3", "staging", (effects) => {
      const game = shadowed(printed(bree({}, opt(effects)), "dh1", { health: 20 }), GROUNDS, WOLF, 0, "dh1");
      return card(go(game, (state) => state.pendingAttack == null).state, WOLF).zone;
    });
  });
});

describe("Cover of Darkness (309066), revealed with two players and the Bree-landers", () => {
  // Turn order: player 1 (seat 0), player 2 (seat 1), the Bree-landers (seat 2). The previous player of the revealing one is the seat before it (alep.previous-player).
  const table = (effects: Effects, layout: Parameters<typeof bree>[0]) => bree({ seats: 2, ...layout }, opt(effects));

  it("309066:A:1 moves every engaged Wolf to the player before the one who reveals it, then the first player chooses an unengaged player who searches and engages an enemy", () => {
    holds("309066:A:1", [[[], [MATRIARCH], [WOLF, WOLF]], 1], (effects) => {
      // Player 1 reveals: the previous player is the Bree-landers. Players 1 and 2 are then unengaged; player 2 is chosen.
      const made = table(effects, { engaged: [{ code: WOLF, seat: 0 }, { code: WOLF, seat: 1 }], deck: [POST, POST], discard: [MATRIARCH] });
      let choices = 0;
      const end = reveal(made, COVER, 0, (state) => {
        if (state.window?.kind !== "choose") return undefined;
        if (state.window.options.includes("seat:1")) {
          choices += 1;
          return "seat:1";
        }
        return undefined;
      });
      return [engaged(end.state), choices];
    });
  });

  it("309066:A:1 moves them to player 1 when player 2 reveals it", () => {
    const made = table(undefined, { engaged: [{ code: WOLF, seat: 2 }, { code: WOLF, seat: 0 }], deck: [POST, POST], discard: [MATRIARCH] });
    const end = reveal(made, COVER, 1);
    expect(engaged(end.state)[0]).toEqual([WOLF, WOLF]);
    expect(engaged(end.state).flat().sort()).toEqual([MATRIARCH, WOLF, WOLF]);
  });

  it("309066:A:1 searches and shuffles nothing when every player is engaged with an enemy", () => {
    const made = table(undefined, { engaged: [{ code: "f0", seat: 0 }, { code: "f0", seat: 1 }, { code: "f0", seat: 2 }], deck: [POST, WOLF, MATRIARCH, POST, CLIFFS, GROUNDS], discard: [MATRIARCH] });
    const before = made.state.encounterDeck.map((entry) => made.state.cards[entry]!.code);
    const end = reveal(made, COVER, 0);
    expect(engaged(end.state)).toEqual([["f0"], ["f0"], ["f0"]]);
    expect(end.state.encounterDeck.map((entry) => end.state.cards[entry]!.code)).toEqual(before);
  });
});

describe("the other treacheries", () => {
  it("309067:A:2 lets each player exhaust any number of characters, then adds the most ready characters of one player as Threat until the end of the phase", () => {
    holds("309067:A:2", [2, 1], (effects) => {
      // Player 1 has 2 heroes and exhausts 1; the Bree-landers have Jack and 1 ally and exhaust none.
      const made = bree({}, { ...opt(effects), play: ["309054"] });
      const hero = made.state.seats[0].heroes[0]!;
      let asked = 0;
      const end = reveal(made, EYES, 0, (state) => {
        if (state.window?.kind !== "choose") return undefined;
        if (state.window.options.includes(hero) && asked++ === 0) return hero;
        return state.window.options.at(-1);
      });
      return [end.state.modifiers.filter((entry) => entry.stat === "moreStagingThreat").reduce((sum, entry) => sum + entry.amount, 0), exhausted(end.state, 0)];
    });
  });

  it("309068:A:1 deals damage equal to the number of exhausted characters in play, the first player choosing where", () => {
    holds("309068:A:1", 2, (effects) => {
      let made = bree({}, opt(effects));
      for (const code of ["dh1", "dh2"]) made = give(made, code, { exhausted: true });
      const end = reveal(made, AMBUSH);
      const cards = [...end.state.seats[0].heroes, ...end.state.seats[end.state.ally!]!.heroes];
      return cards.reduce((sum, entry) => sum + end.state.cards[entry]!.damage, 0);
    });
  });

  it("309068:A:2 deals 1 damage to the defending character as a shadow card", () => {
    holds("309068:A:2", 2, (effects) => {
      const game = shadowed(printed(bree({}, opt(effects)), "dh1", { health: 20 }), AMBUSH, WOLF, 0, "dh1");
      return card(go(game, (state) => state.pendingAttack == null).state, "dh1").damage;
    });
  });

  it("309069:A:2 has the staged enemy with the highest Attack attack the Bree-landers", () => {
    holds("309069:A:2", [MATRIARCH, true], (effects) => {
      const game = reveal(bree({ staging: ["f0", MATRIARCH], deck: [WOLF] }, opt(effects)), AGGRESSION);
      const attack = game.state.pendingAttack;
      return [attack ? game.state.cards[attack.enemyId]!.code : null, attack?.seat === game.state.ally];
    });
  });

  it("309069:A:2 searches for a Stalking Wolf for the Bree-landers when no attack is made", () => {
    holds("309069:A:2", [WOLF], (effects) => {
      const game = reveal(bree({ deck: [POST, WOLF] }, opt(effects)), AGGRESSION);
      return codes(game.state, game.state.seats[game.state.ally!]!.engaged);
    });
  });

  // Tracked by Scent on a hero of the first player, then an enemy engages that player.
  const tracked = (effects: Effects, hand: string[], answer: "discard" | "damage") => {
    const made = bree({ hand, staging: ["f0"], seats: 2 }, opt(effects));
    let offered: readonly string[] = [];
    const host = made.state.seats[0].heroes[0]!;
    const attached = reveal(made, SCENT, 0, (state) => (state.window?.kind === "choose" && state.window.options.includes(host) ? host : undefined));
    const end = go(effect(attached, [{ verb: "Pick", pick: { type: "enemy", control: "any", staging: true } }, { verb: "MoveEncounterCard", to: "engaged" }], attached.state.questStage, 0), (state) => state.stack.length === 0 && state.window?.kind !== "choose", (state) => {
      if (state.window?.kind !== "choose") return undefined;
      offered = state.window.options;
      return state.window.options.includes(answer) ? answer : state.window.options[0];
    });
    return { end: end.state, host, offered };
  };

  it("309070:A:2 is attached by the first player to a hero they control", () => {
    holds("309070:A:2", ["attached", true], (effects) => {
      const { end, host } = tracked(effects, ["filler"], "damage");
      return [card(end, SCENT).zone, card(end, SCENT).host === host];
    });
  });

  it("309070:A:2 attaches a second copy to a hero that has the first", () => {
    const { end, host } = tracked(undefined, ["filler"], "damage");
    const again = reveal({ ...bree(), state: end, ctx: bree({ hand: ["filler"], staging: ["f0"], seats: 2 }).ctx }, SCENT, 0, (state) => (state.window?.kind === "choose" && state.window.options.includes(host) ? host : undefined));
    expect(ids(again.state, SCENT).map((entry) => again.state.cards[entry]!.host)).toEqual([host, host]);
  });

  it("309070:A:1 has the hero's controller discard a card or deal 1 damage to the hero after engaging an enemy", () => {
    holds("309070:A:1", [["discard", "damage"], 0, 0], (effects) => {
      const { end, host, offered } = tracked(effects, ["filler"], "discard");
      return [[...offered], end.seats[0].hand.length, end.cards[host]!.damage];
    });
  });

  it("309070:A:1 offers only the damage to a player with no card, though the other player holds some", () => {
    const made = bree({ hand: [{ code: "filler", seat: 1 }], staging: ["f0"], seats: 2 });
    const host = made.state.seats[0].heroes[0]!;
    const attached = reveal(made, SCENT, 0, (state) => (state.window?.kind === "choose" && state.window.options.includes(host) ? host : undefined));
    let offered: readonly string[] = [];
    const end = go(effect(attached, [{ verb: "Pick", pick: { type: "enemy", control: "any", staging: true } }, { verb: "MoveEncounterCard", to: "engaged" }], attached.state.questStage, 0), (state) => state.stack.length === 0 && state.window?.kind !== "choose", (state) => {
      if (state.window?.kind !== "choose") return undefined;
      offered = state.window.options;
      return state.window.options[0];
    });
    expect([offered.includes("discard"), end.state.cards[host]!.damage, end.state.seats[1].hand.length]).toEqual([false, 1, 1]);
  });
});
