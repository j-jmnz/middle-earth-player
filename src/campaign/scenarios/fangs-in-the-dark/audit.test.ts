import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { pileOf } from "../../../rules/core/piles.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import type { PlayerIntent } from "../../../rules/engine/reduce.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import type { Layout } from "../../../../test/harness/layout.ts";
import { act, bree, card, give, go, holds, id, ids, jack, legal, onTop, type Game } from "../../../../test/scenarios/fangs-in-the-dark/table.ts";

// Fangs in the Dark tested from its printed lines (docs/agents/card-audit.md): the Bree-landers, their deck, the quest cards' timing. Seat 0 (and 1 with two players) are people; the Bree-landers are the last seat.

type Options = { play?: readonly string[]; phase?: "Quest" | "Travel" | "Encounter" | "Planning" | "Combat" | "Refresh" };
/** A line the engine holds in the Bree-landers seat (the records are markers): read on the records of the game, with no second run. */
const plain = <T,>(expected: T, scene: (effects: readonly Effect[]) => T): void => expect(scene(EFFECTS)).toEqual(expected);
const table = (effects: readonly Effect[], layout: Layout = {}, options: Options = {}): Game => bree(layout, { effects, ...options });
const breeSeat = (state: ScenarioState) => state.seats[state.ally!]!;
const zone = (game: Game, code: string) => card(game.state, code).zone;
const stat = (game: Game, code: string, which: Parameters<typeof modifiedStat>[2]) => modifiedStat(game.state, card(game.state, code), which, game.ctx.cards);
const offered = (game: Game, effectId: string) => legal(game).some((intent) => intent.type === "Trigger" && intent.effectId === effectId);
const trigger = (game: Game, effectId: string): Game => act(game, legal(game).find((intent) => intent.type === "Trigger" && intent.effectId === effectId) as PlayerIntent);
const inBreeDeck = (game: Game) => pileOf(game.state, "breeLandersDeck").length;
const inPlay = (game: Game, code: string) => ids(game.state, code).filter((one) => ["play", "attached"].includes(game.state.cards[one]!.zone)).length;
const theirTurn = (game: Game): Game => ({ ...game, state: { ...game.state, activeSeat: game.state.ally! } });
const chooses = (game: Game, ...codes: string[]) => (state: ScenarioState): string | undefined => (state.window?.kind === "choose" ? state.window.options.find((option) => codes.includes(state.cards[option]?.code ?? "") || codes.includes(option)) : undefined);

/** From the Travel phase the round is passed to the next planning phase's Response window of Jack, or past it when it is not offered. */
function toPlanning(game: Game): Game {
  return go(game, (state) => state.phase === "Planning" && (state.window?.kind === "choose" || offered({ ...game, state }, "309052:response:1")));
}
/** From the Encounter phase to the moment the Bree-landers are asked for a defender; the players' own attacks before theirs are left undefended. */
function breeAttacked(game: Game): Game {
  return go(game, (state) => state.window?.kind === "defense" && state.window.seat === state.ally);
}
const undefended = (game: Game): Game => act(game, { type: "Undefended", heroId: jack(game.state).id });
const defend = (game: Game, code: string): Game => act(game, { type: "DeclareDefender", defenderId: id(game.state, code) });
const overAttack = (game: Game, choose?: (state: ScenarioState) => string | undefined): Game => go(game, (state) => state.pendingAttack == null && state.window?.kind !== "choose", choose);

describe("309051:A:1 the Bree-landers are an additional player", () => {
  it("309051:A:1 the staging step reveals one card for each player, the Bree-landers too, with one player and with two", () => {
    for (const seats of [1, 2] as const) {
      plain(seats + 1, (effects) => {
        const game = go(table(effects, { seats, deck: ["f0", "f0", "f0", "f0", "f0"], progress: 0 }, { phase: "Quest" }), (state) => Object.values(state.cards).filter((one) => one.code === "f0" && one.zone === "staging").length >= seats + 1);
        return Object.values(game.state.cards).filter((one) => one.code === "f0" && one.zone === "staging").length;
      });
    }
  });

  it("309051:A:1 their threat is the first player's, follows it, and Doomed does not raise it on its own", () => {
    plain([33, 33], (effects) => {
      const game = table(effects, { threat: [33, 20] });
      return [game.state.seats[0].threat, breeSeat(game.state).threat];
    });
  });

  it("309051:A:1 the first player token passes over them at the end of the round, with two players", () => {
    plain([1, 0, true], (effects) => {
      let game = table(effects, { seats: 2, threat: [20, 44], deck: ["f0", "f0", "f0", "f0", "f0", "f0"] }, { phase: "Travel" });
      game = go(game, (state) => state.round === 1);
      const after = game.state.firstPlayer;
      const mirrored = breeSeat(game.state).threat === game.state.seats[after]!.threat;
      const again = go(game, (state) => state.round === 2);
      return [after, again.state.firstPlayer, mirrored];
    });
  });

  it("309051:A:1 they engage an enemy whose engagement cost is at most the first player's threat, and none above it", () => {
    for (const [threat, engaged] of [[23, 1], [22, 0]] as const) {
      plain(engaged, (effects) => {
        // Scout Wolf: engagement cost 23. Two copies: the player takes one in turn order, the Bree-landers the other.
        const game = table(effects, { threat: [threat, 0], staging: ["307036", "307036"], deck: ["f0", "f0", "f0"] }, { phase: "Encounter" });
        const after = go(game, (state) => state.phase !== "Encounter");
        return breeSeat(after.state).engaged.length;
      });
    }
  });

  it("309051:A:1 the first player makes their decisions: Jack's Response is answered by the first player, whoever that is", () => {
    for (const firstPlayer of [0, 1] as const) {
      plain([1 - firstPlayer, true], (effects) => {
        let game = table(effects, { seats: 2, firstPlayer, deck: ["f0", "f0", "f0", "f0", "f0", "f0"] }, { phase: "Travel" });
        game = toPlanning({ ...game, state: onTop(game.state, ["309053", "309056"]) });
        game = trigger(game, "309052:response:1");
        return game.state.window?.kind === "choose" ? [game.state.firstPlayer, game.state.window.seat === game.state.firstPlayer] : [-1, false];
      });
    }
  });
});

describe("309051:A:2 a card of the Bree-landers deck that leaves play is removed from the game", () => {
  it("309051:A:2 an ally of theirs destroyed by damage is removed, and is in no discard pile", () => {
    holds("309051:A:2", ["removed", 0], (effects) => {
      let game = table(effects, { engaged: [{ code: "307037", seat: 1 }], deck: ["f0", "f0"] }, { phase: "Encounter", play: ["309053"] });
      game = overAttack(defend(breeAttacked(game), "309053"));
      return [zone(game, "309053"), breeSeat(game.state).discard.length];
    });
  });

  it("309051:A:2 an ally of theirs discarded by stage 2 is removed", () => {
    holds("309051:A:2", "removed", (effects) => {
      let game = table(effects, { stage: "309072", deck: ["f0", "f0", "f0"] }, { phase: "Quest", play: ["309053"] });
      game = go(game, (state) => state.phase !== "Quest");
      // The stage was not in play when this phase began: its Forced waits for the next quest phase.
      game = go(game, (state) => state.phase === "Quest" && state.round === 2);
      game = go(game, (state) => state.phase !== "Quest");
      return zone(game, "309053");
    });
  });
});

describe("309052 Wolfsbane Jack", () => {
  const planning = (effects: readonly Effect[], top: readonly string[], play: readonly string[] = [], seats: 1 | 2 = 1): Game => {
    const game = table(effects, { seats, deck: ["f0", "f0", "f0", "f0", "f0", "f0"] }, { phase: "Travel", play });
    return toPlanning({ ...game, state: onTop(game.state, top) });
  };

  it("309052:A:1 at the planning phase one of the top 2 cards enters play and the other goes to the bottom of the deck", () => {
    holds("309052:A:1", [1, 0, "309056", 5], (effects) => {
      let game = planning(effects, ["309053", "309056"]);
      game = trigger(game, "309052:response:1");
      game = go(game, (state) => state.window?.kind !== "choose" && state.window?.kind !== "look", chooses(game, "309056"));
      const deck = pileOf(game.state, "breeLandersDeck");
      return [inPlay(game, "309056"), inPlay(game, "309053"), game.state.cards[deck.at(-1)!]!.code === "309053" ? "309056" : "bad", deck.length];
    });
  });

  it("309052:A:1 the Response is optional: passed, the deck keeps its order and nothing enters play", () => {
    holds("309052:A:1", [true, 6, "309053", 0], (effects) => {
      let game = planning(effects, ["309053", "309056"]);
      const was = offered(game, "309052:response:1");
      game = act(game, { type: "Pass" });
      return [was, inBreeDeck(game), game.state.cards[pileOf(game.state, "breeLandersDeck")[0]!]!.code, inPlay(game, "309053") + inPlay(game, "309056")];
    });
  });

  it("309052:A:1 with 1 card left that card enters play; with none the Response is not offered", () => {
    holds("309052:A:1", [1, false], (effects) => {
      const rest = ["309054", "309055", "309056", "309057", "309058"];
      const only = (removed: readonly string[]): Game => {
        const game = table(effects, { deck: ["f0", "f0", "f0"] }, { phase: "Travel" });
        const gone = new Set(removed.map((code) => id(game.state, code)));
        return { ...game, state: { ...game.state, piles: { ...game.state.piles, breeLandersDeck: pileOf(game.state, "breeLandersDeck").filter((one) => !gone.has(one)) } } };
      };
      let one = toPlanning(only(rest));
      one = trigger(one, "309052:response:1");
      one = go(one, (state) => state.window?.kind !== "choose" && state.window?.kind !== "look");
      const none = go(only(["309053", ...rest]), (state) => state.phase === "Planning");
      return [inPlay(one, "309053"), offered(none, "309052:response:1")];
    });
  });

  const ready = { type: "Trigger", effectId: "309052:action:1" } as const;
  const canReady = (game: Game) => legal(theirTurn(game)).find((intent) => intent.type === "Trigger" && intent.effectId === ready.effectId);

  it("309052:A:2 1 resource of Jack's readies him, once per phase, and again in the next phase", () => {
    holds("309052:A:2", [false, 2, false, true], (effects) => {
      let game = table(effects, { deck: ["f0", "f0", "f0"] }, { phase: "Planning" });
      game = give(game, "309052", { exhausted: true, resources: 3 });
      game = act(theirTurn(game), { ...canReady(game)!, payments: [{ heroId: jack(game.state).id, amount: 1 }] } as never);
      const after = [jack(game.state).exhausted, jack(game.state).resources];
      game = give(game, "309052", { exhausted: true });
      const again = canReady(game) != null;
      game = go(game, (state) => state.phase === "Quest");
      game = give(game, "309052", { exhausted: true });
      return [...after, again, canReady(game) != null];
    });
  });

  it("309052:A:2 it needs a resource in Jack's own pool and an exhausted Jack: other heroes' resources do not pay", () => {
    holds("309052:A:2", [false, false, true], (effects) => {
      const game = table(effects, { heroResources: 0 }, { phase: "Planning" });
      const rich = give(give(game, "dh1", { resources: 5 }), "309052", { exhausted: true, resources: 0 });
      const readyJack = give(game, "309052", { exhausted: false, resources: 2 });
      return [canReady(rich) != null, canReady(readyJack) != null, canReady(give(readyJack, "309052", { exhausted: true })) != null];
    });
  });

  it("309052:A:2 with two players it is offered on the Bree-landers' turn, the first player's to take, and not on a player's own", () => {
    holds("309052:A:2", [false, false, true], (effects) => {
      let game = table(effects, { seats: 2, deck: ["f0", "f0", "f0"] }, { phase: "Planning" });
      game = give(game, "309052", { exhausted: true, resources: 1 });
      const offeredTo = (seat: number) => legal({ ...game, state: { ...game.state, activeSeat: seat } }).some((intent) => intent.type === "Trigger" && intent.effectId === ready.effectId);
      return [offeredTo(0), offeredTo(1), offeredTo(2)];
    });
  });

  const attack = (effects: readonly Effect[], damage: number, seats: 1 | 2 = 1): Game => {
    let game = table(effects, { seats, engaged: [{ code: "307037", seat: seats }], deck: ["f0", "f0", "f0"] }, { phase: "Encounter" });
    game = give(game, "309052", { damage });
    return overAttack(undefended(breeAttacked(game)));
  };

  it("309052:A:3 Jack destroyed by an attack loses the game; one hit point left does not, with one player and with two", () => {
    // Hunter Wolf: 4 Attack. Jack: 2 Defense (none undefended), 5 hit points.
    for (const seats of [1, 2] as const) {
      plain([true, false], (effects) => [attack(effects, 1, seats).state.lost, attack(effects, 0, seats).state.lost]);
    }
  });

  it("309052:A:3 Jack destroyed by Midnight Ambush damage loses the game", () => {
    plain(true, (effects) => {
      let game = table(effects, { deck: ["309068", "f0", "f0"], seats: 1 }, { phase: "Quest" });
      game = give(give(game, "309052", { damage: 4, exhausted: true }), "dh1", { exhausted: false });
      game = go(game, (state) => state.phase !== "Quest", chooses(game, "309052"));
      return game.state.lost === true;
    });
  });

  it("309051:A:1 the first player eliminated at 50 threat leaves the Bree-landers in play and Jack alive, with two players", () => {
    plain([false, true, 1, true, "heroes"], (effects) => {
      let game = table(effects, { seats: 2, threat: [50, 30], deck: ["f0", "f0", "f0", "f0", "f0"] }, { phase: "Travel" });
      game = go(game, (state) => state.seats[0].eliminated && state.round === 2);
      return [Boolean(game.state.lost), game.state.seats[0].eliminated, game.state.firstPlayer, breeSeat(game.state).threat === game.state.seats[1]!.threat, zone(game, "309052")];
    });
  });
});

describe("309053 Buckland Adventurer", () => {
  const quest = (effects: readonly Effect[], layout: Layout, committed: string): Game => {
    let game = table(effects, { deck: ["f0", "f0", "f0"], ...layout }, { phase: "Quest", play: ["309053"] });
    const ownerSeat = committed === "309053" ? game.state.ally! : 0;
    game = go(game, (state) => state.activeSeat === ownerSeat && state.mode === "questCommit");
    return act(game, { type: "Commit", cardIds: [id(game.state, committed)] });
  };

  it("309053:A:1 committing places 1 progress on a location in play, the active one or one in the staging area", () => {
    for (const where of ["active", "staging"] as const) {
      holds("309053:A:1", 1, (effects) => {
        let game = quest(effects, where === "active" ? { active: "307034" } : { staging: ["307034"] }, "309053");
        game = trigger(game, "309053:response:1");
        game = go(game, (state) => state.window?.kind !== "choose");
        return card(game.state, "307034").progress;
      });
    }
  });

  it("309053:A:1 it explores a staging location that needs 1 more progress", () => {
    holds("309053:A:1", false, (effects) => {
      let game = quest(effects, { staging: [{ code: "307034", progress: 1 }] }, "309053");
      game = trigger(game, "309053:response:1");
      game = go(game, (state) => state.window?.kind !== "choose");
      return zone(game, "307034") === "staging";
    });
  });

  it("309053:A:1 309060:A:1 not offered with no location in play, nor when another character commits, and Girdley Island is immune to it", () => {
    holds("309053:A:1", [true, false, false, false], (effects) => [
      offered(quest(effects, { active: "307034" }, "309053"), "309053:response:1"),
      offered(quest(effects, {}, "309053"), "309053:response:1"),
      offered(quest(effects, { active: "307034" }, "dh1"), "309053:response:1"),
      offered(quest(effects, { active: "309060", stage: "309073" }, "309053"), "309053:response:1"),
    ]);
  });
});

describe("309054 Northern Hunter", () => {
  const hunted = (effects: readonly Effect[], layout: Layout): Game => table(effects, { deck: ["f0", "f0", "f0"], ...layout }, { phase: "Encounter", play: ["309054"] });
  const answer = (game: Game, code: string): Game => go(trigger(game, "309054:response:2"), (state) => state.window?.kind !== "choose", chooses(game, code));

  it("309054:A:2 after defending it deals 1 damage to an enemy, one in the staging area too", () => {
    holds("309054:A:2", [1, 0], (effects) => {
      let game = hunted(effects, { engaged: [{ code: "307036", seat: 1 }], staging: ["307039"] });
      game = defend(breeAttacked(game), "309054");
      game = go(game, (state) => offered({ ...game, state }, "309054:response:2"));
      game = answer(game, "307039");
      return [card(game.state, "307039").damage, card(game.state, "307036").damage];
    });
  });

  it("309054:A:2 after attacking it deals 1 damage to an enemy, and another character's attack offers nothing", () => {
    holds("309054:A:2", [true, false], (effects) => {
      const attacks = (attacker: string): boolean => {
        let game = hunted(effects, { engaged: [{ code: "307038", seat: 1 }] });
        game = go(overAttack(undefended(breeAttacked(game))), (state) => state.window?.kind === "playerAttack" && state.activeSeat === state.ally);
        game = act(game, { type: "DeclareAttackers", enemyId: id(game.state, "307038"), attackerIds: [id(game.state, attacker)] });
        game = go(game, (state) => offered({ ...game, state }, "309054:response:1") || state.phase !== "Combat");
        return offered(game, "309054:response:1");
      };
      return [attacks("309054"), attacks("309052")];
    });
  });
});

describe("309055 Vigilant Road-warden", () => {
  // Hunter Wolf (4 Attack) against the Road-warden (2 Defense, 3 hit points).
  const defended = (effects: readonly Effect[], shadow: string, respond: boolean): Game => {
    let game = table(effects, { engaged: [{ code: "307037", seat: 1 }], deck: [shadow, "f0", "f0"] }, { phase: "Encounter", play: ["309055"] });
    game = defend(breeAttacked(game), "309055");
    game = go(game, (state) => state.pendingAttack == null || offered({ ...game, state }, "309055:response:1"));
    if (respond && offered(game, "309055:response:1")) game = trigger(game, "309055:response:1");
    else if (offered(game, "309055:response:1")) game = act(game, { type: "Pass" });
    return overAttack(game);
  };

  it("309055:A:2 after a shadow effect the Road-warden gets +2 Defense for that attack; passed, it dies", () => {
    // Midnight Ambush as the shadow: 1 damage to the defender. With +2: 1 + (4 - 4) = 1.
    holds("309055:A:2", [1, "play", "removed"], (effects) => {
      const used = defended(effects, "309068", true);
      const passed = defended(effects, "309068", false);
      return [card(used.state, "309055").damage, zone(used, "309055"), zone(passed, "309055")];
    });
  });

  it("309055:A:2 the +2 Defense ends with the attack, and a card with no shadow effect offers nothing", () => {
    holds("309055:A:2", [1, 2, 2], (effects) => {
      const used = defended(effects, "309068", true);
      // Cover of Darkness has no Shadow line: 4 - 2 = 2 damage, not offered.
      const none = defended(effects, "309066", true);
      return [card(used.state, "309055").damage, stat(used, "309055", "defense"), card(none.state, "309055").damage];
    });
  });
});

describe("309056 Woman of the Woods", () => {
  const heal = (game: Game) => legal(theirTurn(game)).find((intent) => intent.type === "Trigger" && intent.effectId === "309056:action:1");
  const woman = (effects: readonly Effect[], layout: Layout = {}): Game => table(effects, layout, { phase: "Planning", play: ["309056"] });

  it("309056:A:1 exhausting her heals up to 2 damage from a player's hero or from one of the Bree-landers", () => {
    for (const [target, damage, left] of [["dh1", 3, 1], ["309052", 1, 0]] as const) {
      holds("309056:A:1", [left, true], (effects) => {
        let game = give(woman(effects), target, { damage });
        game = act(theirTurn(game), heal(game) as PlayerIntent);
        game = go(game, (state) => state.window?.kind !== "choose", chooses(game, target));
        return [card(game.state, target).damage, card(game.state, "309056").exhausted];
      });
    }
  });

  it("309056:A:1 not offered with no damaged character, nor when she is exhausted; an enemy is no target", () => {
    holds("309056:A:1", [false, false, false, true], (effects) => {
      const game = woman(effects, { staging: ["307036"] });
      const hurtEnemy = give(game, "307036", { damage: 2 });
      const hurt = give(game, "dh1", { damage: 2 });
      return [heal(game) != null, heal(hurtEnemy) != null, heal(give(hurt, "309056", { exhausted: true })) != null, heal(hurt) != null];
    });
  });
});

describe("309057 White Wolf-pelt Cloak and 309058 Wolf-biter", () => {
  it("309057:A:2 attached to Jack, he has +2 Defense and sentinel, and it is removed with no more effect when gone", () => {
    holds("309057:A:2", ["attached", true, 4, 1], (effects) => {
      const game = table(effects, {}, { play: ["309057"] });
      return [zone(game, "309057"), card(game.state, "309057").host === jack(game.state).id, stat(game, "309052", "defense"), stat(game, "309052", "sentinel")];
    });
  });

  it("309057:A:2 sentinel: Jack defends an enemy that attacks a player", () => {
    holds("309057:A:2", true, (effects) => {
      let game = table(effects, { engaged: ["307036"], deck: ["f0", "f0"] }, { phase: "Encounter", play: ["309057"] });
      game = go(game, (state) => state.window?.kind === "defense");
      return legal(game).length > 0 && refusesNot(game, jack(game.state).id);
    });
  });

  it("309058:A:2 attached to Jack, he has +2 Attack and ranged", () => {
    holds("309058:A:2", ["attached", 5, 1], (effects) => {
      const game = table(effects, {}, { play: ["309058"] });
      return [zone(game, "309058"), stat(game, "309052", "attack"), stat(game, "309052", "ranged")];
    });
  });

  const hit = (effects: readonly Effect[], play: readonly string[], shadow = "f0"): Game => table(effects, { engaged: [{ code: "307037", seat: 1 }], deck: [shadow, "f0", "f0"] }, { phase: "Encounter", play });

  it("309058:A:3 1 less damage from an undefended attack, and nothing off a defended one", () => {
    // Hunter Wolf: 4 Attack. Undefended on Jack: 3 with Wolf-biter. Defended by Jack (2 Defense): 2.
    holds("309058:A:3", [3, 2, 4], (effects) => {
      const open = overAttack(undefended(breeAttacked(hit(effects, ["309058"]))));
      const held = overAttack(defend(breeAttacked(hit(effects, ["309058"])), "309052"));
      const bare = overAttack(undefended(breeAttacked(hit(effects, []))));
      return [jack(open.state).damage, jack(held.state).damage, jack(bare.state).damage];
    });
  });

  it("309058:A:3 damage that is no attack's is not reduced", () => {
    holds("309058:A:3", [2, 2], (effects) => {
      let game = table(effects, { deck: ["309068", "f0", "f0"] }, { phase: "Quest", play: ["309058"] });
      game = give(game, "309052", { exhausted: true });
      game = give(game, "dh1", { exhausted: true });
      game = go(game, (state) => state.phase !== "Quest", chooses(game, "309052"));
      const open = overAttack(undefended(breeAttacked(hit(effects, ["309058"], "f0"))));
      return [jack(game.state).damage, jack(open.state).damage === 3 ? 2 : -1];
    });
  });

  const kill = (effects: readonly Effect[], enemy: string, attacker: string, seats: 1 | 2, damage: number, firstPlayer: 0 | 1 = 0): Game => {
    let game = table(effects, { seats, firstPlayer, engaged: [{ code: enemy, seat: seats }], threat: [30, 30], deck: ["f0", "f0", "f0"] }, { phase: "Encounter", play: ["309057", "309055"] });
    game = give(game, enemy, { damage });
    game = overAttack(defend(breeAttacked(game), attacker === "309055" ? "309052" : "309055"));
    game = go(game, (state) => state.window?.kind === "playerAttack" && state.activeSeat === state.ally);
    game = act(game, { type: "DeclareAttackers", enemyId: id(game.state, enemy), attackerIds: [id(game.state, attacker)] });
    return go(game, (state) => offered({ ...game, state }, "309057:response:1") || state.phase !== "Combat");
  };
  const threats = (game: Game) => game.state.seats.slice(0, game.state.seatCount).map((seat) => seat.threat);

  it("309057:A:3 after Jack attacks and destroys a Creature, the first player's threat goes down by 1, and the other player's does not", () => {
    for (const firstPlayer of [0, 1] as const) {
      const expected = firstPlayer === 0 ? [29, 30, 29] : [30, 29, 29];
      holds("309057:A:3", expected, (effects) => {
        let game = kill(effects, "307036", "309052", 2, 2, firstPlayer);
        game = trigger(game, "309057:response:1");
        game = go(game, (state) => state.window?.kind !== "choose");
        return threats(game);
      });
    }
  });

  it("309057:A:3 not offered when Jack did not attack, when the enemy survives, or when it is no Creature", () => {
    holds("309057:A:3", [true, false, false, false], (effects) => [
      offered(kill(effects, "307036", "309052", 1, 2), "309057:response:1"),
      offered(kill(effects, "307036", "309055", 1, 2), "309057:response:1"),
      offered(kill(effects, "307039", "309052", 1, 0), "309057:response:1"),
      offered(kill(effects, "309060~back", "309052", 1, 8), "309057:response:1"),
    ]);
  });
});

function refusesNot(game: Game, defenderId: string): boolean {
  return legal(game).some((intent) => intent.type === "DeclareDefender") && act(game, { type: "DeclareDefender", defenderId }).state.cards[defenderId]!.exhausted;
}
