import { describe, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { stagingThreat } from "../../../rules/quest/quest.ts";
import { pileOf } from "../../../rules/core/piles.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import type { PlayerIntent } from "../../../rules/engine/reduce.ts";
import { opening, revealFromTop } from "../../../../test/harness/scene-kit.ts";
import { tableFromLayout, type Layout } from "../../../../test/harness/layout.ts";
import { act, bree, card, give, go, holds, id, jack, legal, refusal, type Game } from "../../../../test/scenarios/fangs-in-the-dark/table.ts";

// Fangs in the Dark tested from its printed lines (docs/agents/card-audit.md): the scenario's locations and treacheries, and Stalking Wolf.

type Options = { play?: readonly string[]; phase?: "Quest" | "Travel" | "Encounter" | "Planning" | "PlayerAttacks" };
const table = (effects: readonly Effect[], layout: Layout = {}, options: Options = {}): Game => bree(layout, { effects, ...options });
const zone = (game: Game, code: string) => card(game.state, code).zone;
const stat = (game: Game, code: string, which: Parameters<typeof modifiedStat>[2]) => modifiedStat(game.state, card(game.state, code), which, game.ctx.cards);
const engaged = (state: ScenarioState, seat: number) => (state.seats[seat]?.engaged ?? []).map((one) => state.cards[one]!.code).sort();
const damage = (game: Game, code: string) => card(game.state, code).damage ?? 0;
const tired = (game: Game, ...codes: string[]) => codes.filter((code) => card(game.state, code).exhausted);
const chooses = (...codes: string[]) => (state: ScenarioState): string | undefined => (state.window?.kind === "choose" ? state.window.options.find((option) => codes.includes(state.cards[option]?.code ?? "") || codes.includes(option)) : undefined);
const offered = (game: Game, effectId: string) => legal(game).some((intent) => intent.type === "Trigger" && intent.effectId === effectId);
const fillers = ["f0", "f0", "f0", "f0", "f0", "f0"];

/** The card is revealed by `seat` and its choices answered, up to an attack's defense window. */
function reveal(game: Game, code: string, choose?: (state: ScenarioState) => string | undefined, seat = 0): Game {
  let next: Game = { ...game, state: revealFromTop(game.state, game.ctx, code, [], seat).state };
  for (let guard = 0; guard < 30 && next.state.window?.kind === "choose"; guard += 1) next = act(next, { type: "Choose", optionId: choose?.(next.state) ?? next.state.window.options[0]! });
  return next;
}
const breeAttacked = (game: Game): Game => go(game, (state) => state.window?.kind === "defense" && state.window.seat === state.ally);
const undefended = (game: Game): Game => act(game, { type: "Undefended", heroId: jack(game.state).id });
const defend = (game: Game, code: string): Game => act(game, { type: "DeclareDefender", defenderId: id(game.state, code) });
const overAttack = (game: Game, choose?: (state: ScenarioState) => string | undefined): Game => go(game, (state) => state.pendingAttack == null && state.window?.kind !== "choose", choose);

describe("309062 Stalking Wolf", () => {
  const engage = (effects: readonly Effect[], seat: 0 | 1): string[] => {
    // Engagement cost 36: the player with 40 threat takes the first; the Bree-landers, whose threat is the same, the second.
    const game = table(effects, { seats: 1, threat: [40, 40], staging: seat === 0 ? ["309062"] : ["309062", "309062"], deck: fillers }, { phase: "Encounter" });
    const after = go(game, (state) => state.phase !== "Encounter" && state.window?.kind !== "choose", chooses("dh2", "309052"));
    return tired(after, "dh1", "dh2", "309052");
  };

  it("309062:A:1 after it engages you, you exhaust one of your characters, the Bree-landers one of theirs", () => {
    holds("309062:A:1", [["dh2"], ["dh2", "309052"]], (effects) => [engage(effects, 0), engage(effects, 1)]);
  });

  it("309062:A:2 as a shadow the defending player exhausts a character they control", () => {
    holds("309062:A:2", [["309052", "309055"], []], (effects) => {
      // A third character stays ready, so the combat phase waits for the attacks and the exhaustion can be read.
      const game = () => overAttack(defend(breeAttacked(table(effects, { engaged: [{ code: "307037", seat: 1 }], deck: ["309062", "f0", "f0"] }, { phase: "Encounter", play: ["309055", "309053"] })), "309055"), chooses("309052"));
      return [tired(game(), "309052", "309055"), tired(game(), "dh1", "dh2")];
    });
  });
});

describe("309063 Ancient Dwarven Post", () => {
  const explore = (effects: readonly Effect[], layout: Layout, committed: boolean): Game => {
    let game = table(effects, { deck: fillers, ...layout }, { phase: "Quest" });
    if (committed) game = act(game, { type: "Commit", cardIds: [id(game.state, "dh1")] });
    return go(game, (state) => offered({ ...game, state }, "309063:response:1") || state.phase !== "Quest");
  };
  const inPlay = (game: Game) => Object.values(game.state.cards).filter((one) => ["309053", "309054", "309055", "309056", "309057", "309058"].includes(one.code) && ["play", "attached"].includes(one.zone)).length;

  it("309063:A:1 explored as the active location, it may reveal the top card of the Bree-landers deck", () => {
    holds("309063:A:1", [true, 1, 5], (effects) => {
      let game = explore(effects, { active: { code: "309063", progress: 7 } }, true);
      const was = offered(game, "309063:response:1");
      game = act(game, legal(game).find((intent) => intent.type === "Trigger" && intent.effectId === "309063:response:1") as PlayerIntent);
      return [was, inPlay(game), pileOf(game.state, "breeLandersDeck").length];
    });
  });

  it("309063:A:1 explored while it is in the staging area it offers nothing", () => {
    holds("309063:A:1", [true, false, "victory"], (effects) => {
      const active = explore(effects, { active: { code: "309063", progress: 7 } }, true);
      let game = table(effects, { staging: [{ code: "309063", progress: 7 }], deck: fillers }, { phase: "Quest", play: ["309053"] });
      game = go(game, (state) => state.activeSeat === state.ally && state.mode === "questCommit");
      game = act(game, { type: "Commit", cardIds: [id(game.state, "309053")] });
      game = act(game, legal(game).find((intent) => intent.type === "Trigger" && intent.effectId === "309053:response:1") as PlayerIntent);
      game = go(game, (state) => state.window?.kind !== "choose");
      return [offered(active, "309063:response:1"), offered(game, "309063:response:1"), zone(game, "309063")];
    });
  });

  it("309063:A:1 with the Bree-landers deck empty it offers nothing", () => {
    holds("309063:A:1", [true, false], (effects) => {
      const run = (empty: boolean) => {
        let game = table(effects, { active: { code: "309063", progress: 7 }, deck: fillers }, { phase: "Quest" });
        if (empty) game = { ...game, state: { ...game.state, piles: { ...game.state.piles, breeLandersDeck: [] } } };
        game = act(game, { type: "Commit", cardIds: [id(game.state, "dh1")] });
        return offered(go(game, (state) => offered({ ...game, state }, "309063:response:1") || state.phase !== "Quest"), "309063:response:1");
      };
      return [run(false), run(true)];
    });
  });

  it("309063:A:2 as a shadow it readies a Ranger defender, and no other", () => {
    holds("309063:A:2", [false, true], (effects) => {
      const ranger = (defender: string) => {
        let game = table(effects, { engaged: [{ code: "307036", seat: 1 }], deck: ["309063", "f0", "f0"] }, { phase: "Encounter", play: ["309056"] });
        game = overAttack(defend(breeAttacked(game), defender));
        return Boolean(card(game.state, defender).exhausted);
      };
      return [ranger("309052"), ranger("309056")];
    });
  });
});

describe("309064 Bone-white Cliffs", () => {
  it("309064:A:1 its threat is the number of the Bree-landers' allies: an Item, Jack and a player's ally do not count", () => {
    holds("309064:A:1", [0, 2], (effects) => {
      const none = table(effects, { staging: ["309064"], play: ["ally"] }, { play: ["309057", "309058"] });
      const two = table(effects, { staging: ["309064"], play: ["ally"] }, { play: ["309057", "309053", "309056"] });
      return [stat(none, "309064", "threat"), stat(two, "309064", "threat")];
    });
  });

  it("309064:A:2 traveling costs 2 resources from Jack's pool; with 1, it is refused even when the heroes are rich", () => {
    holds("309064:A:2", [true, 1, false, 1], (effects) => {
      const trip = (resources: number) => {
        let game = table(effects, { staging: ["309064", "f0"], heroResources: 9 }, { phase: "Travel" });
        game = give(game, "309052", { resources });
        const travel = { type: "Travel", locationId: id(game.state, "309064") } as const;
        const allowed = refusal(game, travel) === null;
        return { allowed, left: allowed ? jack(act(game, travel).state).resources : jack(game.state).resources };
      };
      return [trip(3).allowed, trip(3).left, trip(1).allowed, trip(1).left];
    });
  });

  it("309064:A:3 as a shadow the attacker gets +1 Attack against a Ranger defender only", () => {
    // Savage Pup, 2 Attack: the Road-warden (a Ranger, 2 Defense) takes 1 with the +1; the Buckland Adventurer (a Hobbit, 1 Defense) takes 1 without it.
    holds("309064:A:3", [1, 1], (effects) => {
      const hit = (defender: string, play: readonly string[]) => {
        let game = table(effects, { engaged: [{ code: "307035", seat: 1 }], deck: ["309064", "f0", "f0"] }, { phase: "Encounter", play });
        game = overAttack(defend(breeAttacked(game), defender));
        return damage(game, defender);
      };
      return [hit("309055", ["309055"]), hit("309053", ["309053"])];
    });
  });
});

describe("309065 Hunting Grounds", () => {
  it("309065:A:1 each Wolf in play gets +1 Attack and +1 Defense while it is in staging, once with two copies, and Orc-eyes nothing", () => {
    holds("309065:A:1", [[4, 2], [4, 2], [4, 2], [3, 1], 6], (effects) => {
      const read = (layout: Layout, code: string) => {
        const game = table(effects, layout);
        return [stat(game, code, "attack"), stat(game, code, "defense")];
      };
      return [
        read({ staging: ["309065", "307036"] }, "307036"),
        read({ staging: ["309065", "309065"], engaged: [{ code: "307036", seat: 1 }] }, "307036"),
        read({ staging: ["309065"], engaged: ["307036"] }, "307036"),
        read({ active: "309065", engaged: ["307036"] }, "307036"),
        stat(table(effects, { staging: ["309065", "309060~back"] }), "309060~back", "attack"),
      ];
    });
  });

  const travel = (effects: readonly Effect[], discard: readonly string[]) => {
    const game = table(effects, { staging: ["309065"], discard }, { phase: "Travel" });
    return { game, intent: { type: "Travel", locationId: id(game.state, "309065") } as const };
  };

  it("309065:A:2 traveling puts the topmost Wolf of the discard pile into play engaged with the Bree-landers", () => {
    holds("309065:A:2", [["307037"], [], "activeLocation"], (effects) => {
      const made = travel(effects, ["307036", "307037", "309066"]);
      const after = go(act(made.game, made.intent), (state) => state.window?.kind !== "choose");
      return [engaged(after.state, 1), engaged(after.state, 0), zone(after, "309065")];
    });
  });

  it("309065:A:2 with no Wolf in the discard pile it cannot be traveled to; the Wolf that comes engages: Stalking Wolf makes them exhaust", () => {
    holds("309065:A:2", [false, ["309052"]], (effects) => {
      const bare = travel(effects, ["309066"]);
      const made = travel(effects, ["309062"]);
      const after = go(act(made.game, made.intent), (state) => state.window?.kind !== "choose");
      return [refusal(bare.game, bare.intent) === null, tired(after, "309052")];
    });
  });

  it("309065:A:3 as a shadow the attacker goes back to the staging area after its attack, which still lands", () => {
    holds("309065:A:3", ["staging", 4], (effects) => {
      let game = table(effects, { engaged: [{ code: "307037", seat: 1 }], deck: ["309065", "f0", "f0"] }, { phase: "Encounter" });
      game = overAttack(undefended(breeAttacked(game)));
      return [zone(game, "307037"), damage(game, "309052")];
    });
  });
});

describe("309066 Cover of Darkness", () => {
  const revealed = (effects: readonly Effect[], seats: 1 | 2, layout: Layout, seat = 0, choose?: (state: ScenarioState) => string | undefined): Game =>
    reveal(table(effects, { seats, deck: ["307037", "f0"], ...layout }), "309066", choose, seat);

  it("309066:A:1 each engaged Wolf goes to the player before the revealer; an unengaged player then takes an enemy from the deck", () => {
    holds("309066:A:1", [["307036", "307039"], ["307037"]], (effects) => {
      const game = revealed(effects, 1, { engaged: ["307036", { code: "307039", seat: 1 }] });
      return [engaged(game.state, 1), engaged(game.state, 0)];
    });
  });

  it("309066:A:1 with two players the previous player of the first is the Bree-landers, of the second is the first", () => {
    holds("309066:A:1", [["307035", "307036"], ["307035", "307036"]], (effects) => {
      const layout: Layout = { engaged: ["307035", { code: "307036", seat: 1 }] };
      const byFirst = revealed(effects, 2, layout, 0, chooses("seat:0"));
      const bySecond = revealed(effects, 2, layout, 1, chooses("seat:1"));
      return [engaged(byFirst.state, 2), engaged(bySecond.state, 0)];
    });
  });

  it("309066:A:1 with no unengaged player nothing is searched", () => {
    holds("309066:A:1", ["encounterDeck", "engaged"], (effects) => {
      const full = revealed(effects, 1, { engaged: [{ code: "307036", seat: 1 }, "f0"] });
      const free = revealed(effects, 1, { engaged: [{ code: "307036", seat: 1 }] });
      return [zone(full, "307037"), zone(free, "307037")];
    });
  });

  it("309066:A:1 a Stalking Wolf moved to the previous player engages them: its Forced exhausts one of their characters", () => {
    holds("309066:A:1", [["309062"], ["309052"]], (effects) => {
      const game = revealed(effects, 1, { engaged: ["309062"] }, 0, chooses("seat:0"));
      return [engaged(game.state, 1), tired(game, "309052")];
    });
  });
});

describe("309067 Eyes in the Moonlight", () => {
  /** Revealed in the staging step with nobody committed; `keep` names the characters each player leaves ready. */
  const moon = (effects: readonly Effect[], exhaust: readonly string[]): { rise: number; game: Game } => {
    let game = table(effects, { threat: [20, 20], deck: ["309067", "f0", "f0", "f0"] }, { phase: "Quest", play: ["309053", "309056"] });
    const wanted = new Set(exhaust);
    game = go(game, (state) => state.phase !== "Quest" && state.window?.kind !== "choose", (state) => {
      if (state.window?.kind !== "choose") return undefined;
      const options = state.window.options;
      return options.find((option) => wanted.has(state.cards[option]?.code ?? "")) ?? options.find((option) => !state.cards[option]);
    });
    return { rise: game.state.seats[0].threat - 20, game };
  };

  it("309067:A:2 X is the most ready characters one player has, the Bree-landers counted, after each may exhaust any number", () => {
    // Doomed 1, then X with nobody questing: the players have 2 heroes, the Bree-landers Jack and 2 allies.
    holds("309067:A:2", [4, 3, 1], (effects) => [
      moon(effects, []).rise,
      moon(effects, ["309052"]).rise,
      moon(effects, ["309052", "309053", "309056", "dh1", "dh2"]).rise,
    ]);
  });

  it("309067:A:2 X is fixed when it resolves and the added Threat ends with the phase", () => {
    holds("309067:A:2", [3, 3, 0], (effects) => {
      const made = reveal(table(effects, { threat: [20, 20] }, { phase: "Quest", play: ["309053", "309056"] }), "309067", (state) => (state.window?.kind === "choose" ? state.window.options.find((option) => !state.cards[option]) : undefined));
      const later = give(give(made, "309053", { exhausted: true }), "309056", { exhausted: true });
      const after = moon(effects, []).game;
      return [stagingThreat(made.state, made.ctx.cards), stagingThreat(later.state, later.ctx.cards), stagingThreat(after.state, after.ctx.cards)];
    });
  });
});

describe("309068 Midnight Ambush", () => {
  const ambush = (effects: readonly Effect[], exhausted: readonly string[], target: string): Game => {
    let game = table(effects, {}, { play: ["309055"] });
    for (const code of exhausted) game = give(game, code, { exhausted: true });
    return reveal(game, "309068", chooses(target));
  };
  const total = (game: Game) => ["dh1", "dh2", "309052", "309055"].reduce((sum, code) => sum + damage(game, code), 0);

  it("309068:A:1 deals as much damage as there are exhausted characters in play, among any characters; none with none", () => {
    holds("309068:A:1", [0, 1, 2, 2], (effects) => {
      const two = ambush(effects, ["dh1", "309055"], "309052");
      return [total(ambush(effects, [], "309052")), total(ambush(effects, ["dh2"], "dh1")), total(two), damage(two, "309052")];
    });
  });

  it("309068:A:2 as a shadow it deals 1 damage to the defender, and nothing to anyone in an undefended attack", () => {
    holds("309068:A:2", [2, 3], (effects) => {
      const run = (defended: boolean) => {
        let game = table(effects, { engaged: [{ code: "307036", seat: 1 }], deck: ["309068", "f0", "f0"] }, { phase: "Encounter" });
        game = breeAttacked(game);
        game = overAttack(defended ? defend(game, "309052") : undefended(game));
        return damage(game, "309052");
      };
      return [run(true), run(false)];
    });
  });
});

describe("309069 Unnatural Aggression", () => {
  const sprung = (effects: readonly Effect[], layout: Layout): Game => reveal(table(effects, { threat: [20, 20], deck: ["f0", "f0"], ...layout }), "309069");
  const attacker = (game: Game) => (game.state.pendingAttack ? game.state.cards[game.state.pendingAttack.enemyId]!.code : "none");

  it("309069:A:2 the staging enemy with the highest Attack attacks the Bree-landers; an engaged one with more does not", () => {
    holds("309069:A:2", ["307037", true, 0], (effects) => {
      const game = sprung(effects, { staging: ["307035", "307037"], engaged: ["307039"], deck: ["309062", "f0"] });
      return [attacker(game), game.state.pendingAttack?.seat === game.state.ally, engaged(game.state, 1).length];
    });
  });

  it("309069:A:2 with no enemy in staging a Stalking Wolf from the discard pile engages the Bree-landers, who exhaust a character", () => {
    holds("309069:A:2", [["309062"], ["309052"], "none", 21], (effects) => {
      const game = sprung(effects, { engaged: ["307039"], discard: ["309062"] });
      return [engaged(game.state, 1), tired(game, "309052"), attacker(game), game.state.seats[0].threat];
    });
  });

  it("309069:A:2 a tie for the highest Attack is the first player's choice", () => {
    holds("309069:A:2", [2, "307037"], (effects) => {
      const two = table(effects, { staging: ["307037", "309062", "307036"], deck: ["f0", "f0"] });
      const tied: Game = { ...two, state: revealFromTop(two.state, two.ctx, "309069", []).state };
      const level = table(effects, { staging: ["307036", "309062"], deck: ["f0", "f0"] });
      const open: Game = { ...level, state: revealFromTop(level.state, level.ctx, "309069", []).state };
      const options = open.state.window?.kind === "choose" ? open.state.window.options.length : 0;
      return [options, attacker(tied)];
    });
  });
});

describe("309070 Tracked by Scent", () => {
  const tracked = (effects: readonly Effect[], seats: 1 | 2, revealer: number, hand: readonly string[] = []): Game =>
    reveal(table(effects, { seats, hand: [...hand], deck: fillers, staging: ["307036"], threat: [20, 20] }), "309070", chooses("dh2"), revealer);
  const host = (game: Game) => game.state.cards[card(game.state, "309070").host ?? ""]?.code ?? "none";

  it("309070:A:2 the first player attaches it to a hero of their own, never Jack, whoever reveals it", () => {
    holds("309070:A:2", ["dh2", "dh2"], (effects) => [host(tracked(effects, 1, 0)), host(tracked(effects, 2, 1))]);
  });

  const meet = (effects: readonly Effect[], cards: number, pick: "discard" | "damage", seat = 0): { hurt: number; hand: number; options: number } => {
    let game = tracked(effects, 2, 0, Array<string>(cards).fill("filler"));
    game = { ...game, state: { ...game.state, mode: "optionalEngage", phase: "Encounter", boundaryPhase: "Encounter", window: { kind: "optionalEngage" }, activeSeat: seat } };
    game = act(game, { type: "Engage", enemyId: id(game.state, "307036") });
    let options = 0;
    if (game.state.window?.kind === "choose") {
      options = game.state.window.options.length;
      game = act(game, { type: "Choose", optionId: game.state.window.options.find((option) => option === pick) ?? game.state.window.options[0]! });
      if (game.state.window?.kind === "choose") game = act(game, { type: "Choose", optionId: game.state.window.options[0]! });
    }
    return { hurt: damage(game, "dh2"), hand: game.state.seats[seat]!.hand.length, options };
  };

  it("309070:A:1 after its hero's player engages an enemy they discard a card or damage the hero; with no card it is the damage", () => {
    holds("309070:A:1", [[0, 1], [1, 2], [1, 0]], (effects) => {
      const paid = meet(effects, 2, "discard");
      const hit = meet(effects, 2, "damage");
      const empty = meet(effects, 0, "discard");
      return [[paid.hurt, paid.hand], [hit.hurt, hit.hand], [empty.hurt, empty.hand]];
    });
  });

  it("309070:A:1 another player's engagement does nothing", () => {
    holds("309070:A:1", [1, 0], (effects) => [meet(effects, 0, "damage", 0).hurt, meet(effects, 0, "damage", 1).hurt]);
  });
});
describe("309070:A:1 Tracked by Scent is a Condition attachment", () => {
  it("309070:A:1 a player card that discards a Condition attachment can choose it", () => {
    holds("309070:A:1", "encounterDiscard", (effects) => {
      const made = tableFromLayout("fangs-in-the-dark", { hand: ["01061"], attached: [{ code: "309070", to: "dh1", encounter: true }] }, { effects, extra: ["01061"] });
      const cards = new Map(made.ctx.cards);
      cards.set("01061", { ...cards.get("01061")!, sphere: "neutral", cost: 0 });
      let game: Game = { state: { ...made.state, ...opening("Planning") }, ctx: { ...made.ctx, cards } };
      game = act(game, { type: "PlayCard", cardId: id(game.state, "01061"), payments: [] } as never);
      for (let guard = 0; guard < 6 && (game.state.window?.kind === "response" || game.state.window?.kind === "choose"); guard += 1) {
        game = game.state.window.kind === "choose" ? act(game, { type: "Choose", optionId: game.state.window.options[0]! }) : act(game, legal(game).find((intent) => intent.type === "Trigger") ?? { type: "Pass" });
      }
      return zone(game, "309070");
    });
  });
});
