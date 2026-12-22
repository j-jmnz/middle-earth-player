// Rules: alep.bree-landers-deck, alep.bree-landers-player, alep.faq-307014, rr.response, rr.forced, rr.attachment-cards, rr.shadow-effects, rr.travel, rr.restricted (data/rules/entries.json). The Bree-landers and location cards of Fangs in the
// Dark, each from its printed line; a scene is read with the line's records and without them (`holds`).
import { describe, expect, it } from "vitest";

import { act, bree, card, effect, give, go, holds, id, ids, jack, JACK, legal, onTop, printed, refusal, type Game } from "../../../../test/scenarios/fangs-in-the-dark/table.ts";
import { finish, opened, opening } from "../../../../test/harness/scene-kit.ts";
import type { Effect } from "../../../catalog/boundary.ts";
import { destroyCard } from "../../../rules/core/destroy.ts";
import { pileOf } from "../../../rules/core/piles.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { flagged, type ScenarioState } from "../../../rules/core/state.ts";
import { spawn } from "../../../rules/core/zones.ts";
import { sideBCode } from "../../../rules/families/fellsummer/side-b.ts";

const WOLF = "309062";
const MATRIARCH = "309061";
const CLOAK = "309057";
const BITER = "309058";
const POST = "309063";

const stat = (game: Game, code: string, name: Parameters<typeof modifiedStat>[2]): number => modifiedStat(game.state, card(game.state, code), name, game.ctx.cards);
// The Bree-landers' turn in a window of the round: the first player decides for them (alep.bree-landers-player).
const turn = (game: Game): Game => act(game, { type: "Pass" });
const planning = (state: ScenarioState) => state.phase === "Planning" && state.window != null;
const offeredIds = (game: Game): string[] => legal(game).flatMap((intent) => (intent.type === "Trigger" ? [intent.effectId] : []));
const zoneOf = (state: ScenarioState, code: string) => card(state, code).zone;
const onTable = (game: Game, code: string) => ids(game.state, code).filter((entry) => ["play", "heroes", "attached"].includes(game.state.cards[entry]!.zone)).length;

// The next planning phase, from the end of the combat phase of the round before.
const untilPlanning = (game: Game) => go({ ...game, state: { ...game.state, ...opening("Combat") } }, (state) => planning(state) && state.round > game.state.round);

// The enemy engaged with a seat attacks it, the defence window open.
function attacked(game: Game, enemy: string, seat: number, shadow = false): Game {
  const spawned = spawn(game.state, enemy, { zone: "engaged", seat });
  const next = effect({ ...game, state: spawned.state }, [{ verb: "ImmediateAttack", shadow }], spawned.id, seat);
  return go(next, (state) => state.window?.kind === "defense");
}

describe("the Bree-landers and Wolfsbane Jack", () => {
  it("309051:A:1 reveals cards for the Bree-landers only while their objective says they are a player", () => {
    holds("309051:A:1", "play", (effects) => zoneOf(bree({}, { effects, play: ["309053"] }).state, "309053"));
    const made = bree();
    expect(made.state.seats[made.state.ally!]!.threat).toBe(made.state.seats[0].threat);
  });

  it("309051:A:2 removes a card of the Bree-landers deck from the game once it leaves play, and only such a card", () => {
    const made = bree({}, { play: ["309053"] });
    const gone = destroyCard(made.state, id(made.state, "309053"), made.ctx.cards, []);
    expect(zoneOf(gone, "309053")).toBe("removed");
    expect(card(made.state, "309051").temporary).not.toBe(true);
    expect(jack(made.state).temporary).not.toBe(true);
  });

  it("309052:A:1 offers the Response as the planning phase begins: one of the top 2 enters play, the other goes to the bottom", () => {
    holds("309052:A:1", ["play", "breeLandersDeck", 5], (effects) => {
      const made = bree({}, { effects });
      let game = untilPlanning({ ...made, state: onTop(made.state, ["309053", "309054"]) });
      const offer = legal(game).find((intent) => intent.type === "Trigger" && intent.effectId === "309052:response:1");
      if (offer?.type !== "Trigger") throw new Error("no Response offered");
      game = act(game, { type: "Trigger", cardId: offer.cardId, effectId: offer.effectId });
      game = act(game, { type: "Choose", optionId: id(game.state, "309053") });
      const deck = pileOf(game.state, "breeLandersDeck");
      return [zoneOf(game.state, "309053"), zoneOf(game.state, "309054"), deck.indexOf(id(game.state, "309054")) + 1];
    });
  });

  it("309052:A:1 puts the only card left into play, and offers nothing with an empty deck", () => {
    const made = bree();
    const one = { ...made, state: { ...made.state, piles: { ...made.state.piles, breeLandersDeck: [id(made.state, "309054")] } } };
    const asked = untilPlanning(one);
    expect(offeredIds(asked)).toContain("309052:response:1");
    const offer = legal(asked).find((intent) => intent.type === "Trigger" && intent.effectId === "309052:response:1") as { cardId: string };
    expect(zoneOf(act(asked, { type: "Trigger", cardId: offer.cardId, effectId: "309052:response:1" }).state, "309054")).toBe("play");
    const empty = untilPlanning({ ...made, state: { ...made.state, piles: { ...made.state.piles, breeLandersDeck: [] } } });
    expect(offeredIds(empty)).not.toContain("309052:response:1");
  });

  it("309052:A:2 readies Jack for 1 resource of his own pool, once each phase", () => {
    holds("309052:A:2", [false, 1, false], (effects) => {
      let game = turn(give(bree({}, { effects, phase: "Planning" }), JACK, { exhausted: true, resources: 2 }));
      const offer = () => legal(game).find((intent) => intent.type === "Trigger" && intent.effectId === "309052:action:1");
      const first = offer() as { cardId: string } | undefined;
      if (!first) throw new Error("not offered");
      game = act(game, { type: "Trigger", cardId: first.cardId, effectId: "309052:action:1", payments: [{ heroId: jack(game.state).id, amount: 1 }] });
      const readied = [jack(game.state).exhausted, jack(game.state).resources] as const;
      game = give(game, JACK, { exhausted: true });
      return [...readied, offer() != null];
    });
  });

  it("309052:A:3 is lost when Wolfsbane Jack leaves play", () => {
    const made = bree();
    expect(destroyCard(made.state, jack(made.state).id, made.ctx.cards, [])).toMatchObject({ lost: true, lossReason: "Wolfsbane Jack left play" });
  });
});

describe("the Bree-landers cards", () => {
  it("309053:A:1 places 1 progress on a location as Buckland Adventurer commits to the quest", () => {
    holds("309053:A:1", 1, (effects) => {
      let game = bree({ staging: ["309065"] }, { effects, play: ["309053"], phase: "Quest" });
      game = act(game, { type: "Pass" });
      game = act(game, { type: "Commit", cardIds: [id(game.state, "309053")] });
      const offer = legal(game).find((intent) => intent.type === "Trigger") as { cardId: string; effectId: string } | undefined;
      if (!offer) throw new Error("not offered");
      game = finishIn(act(game, { type: "Trigger", cardId: offer.cardId, effectId: offer.effectId }));
      return card(game.state, "309065").progress;
    });
  });

  const hunter = (effects: readonly Effect[], how: "attacks" | "defends"): number => {
    let game = printed(bree({ staging: ["f3"] }, { effects, play: ["309054"] }), JACK, { health: 100 });
    const ally = game.state.ally!;
    if (how === "defends") {
      game = attacked(game, WOLF, ally);
      game = act(game, { type: "DeclareDefender", defenderId: id(game.state, "309054") });
    } else {
      const spawned = spawn(game.state, WOLF, { zone: "engaged", seat: ally });
      game = { ...game, state: { ...spawned.state, ...opening("PlayerAttacks"), activeSeat: ally } };
      game = act(game, { type: "DeclareAttackers", enemyId: spawned.id, attackerIds: [id(game.state, "309054")] });
    }
    for (let guard = 0; guard < 10; guard += 1) {
      const offer = legal(game).find((intent) => intent.type === "Trigger" && intent.effectId.startsWith("309054")) as { cardId: string; effectId: string } | undefined;
      if (offer) {
        game = act(game, { type: "Trigger", cardId: offer.cardId, effectId: offer.effectId });
        game = game.state.window?.kind === "choose" ? act(game, { type: "Choose", optionId: id(game.state, "f3") }) : game;
        break;
      }
      if (game.state.window?.kind !== "pass") break;
      game = act(game, { type: "Pass" });
    }
    return card(game.state, "f3").damage;
  };

  it("309054:A:2 deals 1 damage to an enemy in play after Northern Hunter attacks", () => {
    holds("309054:A:2", 1, (effects) => hunter(effects, "attacks"));
  });

  it("309054:A:2 deals 1 damage to an enemy in play after Northern Hunter defends", () => {
    holds("309054:A:2", 1, (effects) => hunter(effects, "defends"));
  });

  it("309055:A:2 gives the defending Vigilant Road-warden +2 Defense after a shadow effect is resolved", () => {
    // The shadow card: Midnight Ambush, "deal 1 damage to the defending character". A Stalking Wolf attacks with 3 against 2 Defense, so the Warden takes 1 from the shadow alone once he has 4.
    holds("309055:A:2", 1, (effects) => {
      let game = printed(bree({ deck: ["309068"] }, { effects, play: ["309055"] }), "309055", { health: 20 });
      game = attacked(game, WOLF, game.state.ally!, true);
      game = act(game, { type: "DeclareDefender", defenderId: id(game.state, "309055") });
      for (let guard = 0; guard < 6 && game.state.pendingAttack; guard += 1) {
        const offer = legal(game).find((intent) => intent.type === "Trigger" && intent.effectId === "309055:response:1") as { cardId: string } | undefined;
        game = act(game, offer ? { type: "Trigger", cardId: offer.cardId, effectId: "309055:response:1" } : { type: "Pass" });
      }
      return card(game.state, "309055").damage;
    });
  });

  it("309056:A:1 exhausts Woman of the Woods to heal up to 2 damage from a character, Jack too", () => {
    holds("309056:A:1", [1, true], (effects) => {
      let game = turn(give(bree({}, { effects, play: ["309056"], phase: "Planning" }), JACK, { damage: 3 }));
      const offer = legal(game).find((intent) => intent.type === "Trigger" && intent.effectId === "309056:action:1") as { cardId: string } | undefined;
      if (!offer) throw new Error("not offered");
      game = act(game, { type: "Trigger", cardId: offer.cardId, effectId: "309056:action:1" });
      game = game.state.window?.kind === "choose" ? act(game, { type: "Choose", optionId: jack(game.state).id }) : game;
      return [jack(game.state).damage, card(game.state, "309056").exhausted];
    });
  });

  it("309057:A:2 attaches White Wolf-pelt Cloak to Jack with +2 Defense and sentinel", () => {
    holds("309057:A:2", ["attached", 4, true], (effects) => {
      const game = bree({}, { effects, play: [CLOAK] });
      return [zoneOf(game.state, CLOAK), stat(game, JACK, "defense"), flagged(game.state, jack(game.state).id, "sentinel")];
    });
  });

  it("309057:A:2 lets Jack defend for another player", () => {
    let game = bree({}, { play: [CLOAK] });
    game = attacked(game, WOLF, 0);
    expect(refusal(game, { type: "DeclareDefender", defenderId: jack(game.state).id })).toBeNull();
    const bare = attacked(bree(), WOLF, 0);
    expect(refusal(bare, { type: "DeclareDefender", defenderId: jack(bare.state).id })).not.toBeNull();
  });

  // Jack destroys a Wolf (a Creature) that was engaged with the Bree-landers, the Cloak on him.
  const slay = (effects: readonly Effect[], enemy: string): number => {
    let game = printed(bree({ threat: { 0: 30 } }, { effects, play: [CLOAK] }), JACK, { attack: 30 });
    const ally = game.state.ally!;
    const spawned = spawn(game.state, enemy, { zone: "engaged", seat: ally });
    game = { ...game, state: { ...spawned.state, ...opening("PlayerAttacks"), activeSeat: ally } };
    game = act(game, { type: "DeclareAttackers", enemyId: spawned.id, attackerIds: [jack(game.state).id] });
    for (let guard = 0; guard < 6; guard += 1) {
      const offer = legal(game).find((intent) => intent.type === "Trigger" && intent.effectId === "309057:response:1") as { cardId: string } | undefined;
      if (offer) return act(game, { type: "Trigger", cardId: offer.cardId, effectId: "309057:response:1" }).state.seats[0].threat;
      if (game.state.window?.kind !== "pass") break;
      game = act(game, { type: "Pass" });
    }
    return game.state.seats[0].threat;
  };

  it("309057:A:3 reduces the first player's threat by 1 after Jack's attack destroys a Creature enemy, his Cloak having no controller", () => {
    holds("309057:A:3", 29, (effects) => slay(effects, WOLF));
    expect(card(bree({}, { play: [CLOAK] }).state, CLOAK).controller).toBeNull();
  });

  it("309058:A:2 attaches Wolf-biter to Jack with +2 Attack and ranged", () => {
    holds("309058:A:2", ["attached", 5, true], (effects) => {
      const game = bree({}, { effects, play: [BITER] });
      return [zoneOf(game.state, BITER), stat(game, JACK, "attack"), flagged(game.state, jack(game.state).id, "ranged")];
    });
  });

  it("309058:A:2 lets Jack attack an enemy engaged with another player", () => {
    const aim = (play: string[]) => {
      let game = bree({}, { play });
      const spawned = spawn(game.state, WOLF, { zone: "engaged", seat: 0 });
      game = { ...game, state: { ...spawned.state, ...opening("PlayerAttacks"), activeSeat: 0 } };
      return refusal(game, { type: "DeclareAttackers", enemyId: spawned.id, attackerIds: [jack(game.state).id] });
    };
    expect(aim([BITER])).toBeNull();
    expect(aim([])).not.toBeNull();
  });

  // The damage an attack of Pack Matriarch (Attack 3) puts on Jack (Defense 2) with and without Wolf-biter.
  const biten = (effects: readonly Effect[], defended: boolean, shadow: string | null = null): number => {
    let game = printed(bree(shadow ? { deck: [shadow] } : {}, { effects, play: [BITER] }), JACK, { health: 100 });
    const ally = game.state.ally!;
    game = attacked(game, MATRIARCH, ally, shadow != null);
    game = act(game, defended ? { type: "DeclareDefender", defenderId: jack(game.state).id } : { type: "Undefended", heroId: jack(game.state).id });
    game = go(game, (state) => state.pendingAttack == null);
    return jack(game.state).damage;
  };

  it("309058:A:3 reduces the damage of an undefended attack on Jack by 1", () => {
    holds("309058:A:3", 2, (effects) => biten(effects, false));
  });

  it("309058:A:3 reduces no damage of a defended attack", () => {
    expect(biten(bree().ctx.effects, true)).toBe(1);
  });

  it("309058:A:3 keeps Jack in play when the reduced damage is one short of his hit points", () => {
    // 2 damage on him, 5 hit points, Attack 3 and nothing of his Defense counts: 5 damage without Wolf-biter, 4 with it.
    holds("309058:A:3", [false, "heroes", 4], (effects) => {
      let game = give(bree({}, { effects, play: [BITER] }), JACK, { damage: 2 });
      game = attacked(game, MATRIARCH, game.state.ally!);
      game = act(game, { type: "Undefended", heroId: jack(game.state).id });
      game = go(game, (state) => state.pendingAttack == null);
      return [game.state.lost === true, zoneOf(game.state, JACK), card(game.state, JACK).damage];
    });
  });
});

function finishIn(game: Game): Game {
  return { ...game, state: finish(opened(game, game.state), game.ctx).state };
}
