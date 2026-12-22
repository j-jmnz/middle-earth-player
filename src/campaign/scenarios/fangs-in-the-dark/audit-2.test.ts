import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { pileOf } from "../../../rules/core/piles.ts";
import { updateCard, type ScenarioState } from "../../../rules/core/state.ts";
import { startScenario } from "../../../rules/engine/reduce.ts";
import { modifiedStat } from "../../../rules/core/keywords.ts";
import { fangsStart, fangsWorld } from "../../../../test/scenarios/fangs-in-the-dark/game.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { accepted } from "../../../../test/harness/scene.ts";
import { idOf, resolveRecords } from "../../../../test/harness/scene-kit.ts";
import { attachTargetCodes, tableFromLayout, type Layout } from "../../../../test/harness/layout.ts";
import { act, bree, card, give, go, holds, id, ids, jack, printed, refusal, type Game } from "../../../../test/scenarios/fangs-in-the-dark/table.ts";

// Fangs in the Dark tested from its printed lines (docs/agents/card-audit.md): the quest cards, Follow the Trail, Girdley Island and Pack Matriarch.

type Options = { play?: readonly string[]; phase?: "Quest" | "Travel" | "Encounter" | "Planning" | "PlayerAttacks" };
// The Setup of 309071 (not run by a layout) has the table note progress placed on the quest card, which the stages' Forced effects read.
const table = (effects: readonly Effect[], layout: Layout = {}, options: Options = {}): Game => {
  const game = bree(layout, { effects, ...options });
  return { ...game, state: { ...game.state, modifiers: [...game.state.modifiers, { instanceId: "table", sourceId: "table", stat: "noteQuestProgress", amount: 1, until: "endOfGame" }] } };
};
const zone = (game: Game, code: string) => card(game.state, code).zone;
const codesAt = (state: ScenarioState, where: string) => Object.values(state.cards).filter((one) => one.zone === where).map((one) => one.code).sort();
const chooses = (...codes: string[]) => (state: ScenarioState): string | undefined => (state.window?.kind === "choose" ? state.window.options.find((option) => codes.includes(state.cards[option]?.code ?? "") || codes.includes(option)) : undefined);
const fillers = ["f0", "f0", "f0", "f0", "f0", "f0"];
const trail = (game: Game) => card(game.state, "309059").resources;
const stats = (game: Game, code: string, which: Parameters<typeof modifiedStat>[2]) => modifiedStat(game.state, card(game.state, code), which, game.ctx.cards);
/** The quest phase with `committed` of the first player's, run to its end. */
function quest(game: Game, committed: readonly string[] = [], choose?: (state: ScenarioState) => string | undefined): Game {
  let next = committed.length > 0 ? act(game, { type: "Commit", cardIds: committed.map((code) => id(game.state, code)) }) : game;
  return go(next, (state) => state.phase !== "Quest" && state.window?.kind !== "choose", choose);
}

describe("309059 Follow the Trail", () => {
  const round = (effects: readonly Effect[], counters: number): Game => {
    const game = table(effects, { staging: [{ code: "309059", resources: counters }], deck: fillers }, { phase: "Travel" });
    return go(game, (state) => state.round === 1);
  };

  it("309059:A:1 one time counter comes off at the end of each refresh phase", () => {
    holds("309059:A:1", [2, false], (effects) => {
      const game = round(effects, 3);
      return [trail(game), Boolean(game.state.lost)];
    });
  });

  it("309059:A:2 the players lose when the last time counter is removed, and not before", () => {
    holds("309059:A:2", [true, false], (effects) => [Boolean(round(effects, 1).state.lost), Boolean(round(effects, 2).state.lost)]);
  });
});

describe("309071 The Hunt Begins", () => {
  it("309071:A:1 the Setup makes the Bree-landers, puts 3 counters on Follow the Trail and adds a Stalking Wolf for each player, the Bree-landers too", async () => {
    const { ctx } = await fangsWorld();
    for (const seats of [1, 2] as const) {
      let state: ScenarioState = startScenario(fangsStart(seats, 5, "Normal"), ctx);
      for (let seat = 0; seat < seats; seat += 1) state = accepted(state, { type: "Keep" }, ctx).state;
      const wolves = codesAt(state, "staging").filter((code) => code === "309062").length;
      const counters = Object.values(state.cards).find((one) => one.code === "309059")!;
      expect([wolves, counters.zone, counters.resources, pileOf(state, "breeLandersDeck").length, state.seats[state.ally!]!.heroes.map((one) => state.cards[one]!.code)]).toEqual([seats + 1, "staging", 3, 10, ["309052"]]);
      expect([codesAt(state, "setAside").includes("309060"), codesAt(state, "setAside").includes("309061")]).toEqual([true, true]);
    }
  });

  const stage1 = (effects: readonly Effect[], layout: Layout, seats: 1 | 2 = 1): Game => table(effects, { seats, deck: fillers, ...layout }, { phase: "Quest" });
  const hurt = (game: Game) => ["dh1", "dh2", "309052"].map((code) => card(game.state, code).damage ?? 0).reduce((sum, one) => sum + one, 0);

  it("309071:B:1 with no progress on the stage each player exhausts a character and deals 1 damage to it, the Bree-landers too", () => {
    holds("309071:B:1", [1, true, 1], (effects) => {
      const game = quest(stage1(effects, {}), [], chooses("dh2", "309052"));
      return [card(game.state, "309052").damage, card(game.state, "309052").exhausted, (card(game.state, "dh1").damage ?? 0) + (card(game.state, "dh2").damage ?? 0)];
    });
  });

  it("309071:B:1 progress on the stage stops it; progress on the active location alone does not", () => {
    holds("309071:B:1", [0, 2, 0], (effects) => {
      const placed = quest(stage1(effects, {}), ["dh1"]);
      const onLocation = quest(stage1(effects, { active: "307034" }), ["dh1"]);
      return [hurt(placed), hurt(onLocation), card(onLocation.state, "309071").progress];
    });
  });

  it("309071:B:1 a player with no ready character takes nothing", () => {
    holds("309071:B:1", [0, 1], (effects) => {
      let game = stage1(effects, {});
      game = give(give(game, "dh1", { exhausted: true }), "dh2", { exhausted: true });
      game = quest(game);
      return [(card(game.state, "dh1").damage ?? 0) + (card(game.state, "dh2").damage ?? 0), card(game.state, "309052").damage];
    });
  });

  const endOfRound = (effects: readonly Effect[], line: "309071" | "309072", seats: 1 | 2, staging: readonly string[]): number[] => {
    const game = table(effects, { seats, stage: line, threat: [20, 20], staging, deck: fillers }, { phase: "Travel" });
    const after = go(game, (state) => state.round === 1);
    return after.state.seats.slice(0, after.state.seatCount).map((seat) => seat.threat);
  };

  it("309071:B:2 at the end of the round each player's threat rises by 1 for each enemy in the staging area, and the Bree-landers' only follows the first player's", () => {
    // Threat 20, +1 in the refresh phase, +2 for the two enemies.
    holds("309071:B:2", [23, 23], (effects) => endOfRound(effects, "309071", 1, ["309061", "309061", "307034"]));
    holds("309071:B:2", [23, 23, 23], (effects) => endOfRound(effects, "309071", 2, ["309061", "309061"]));
    holds("309071:B:2", [21, 22], (effects) => [endOfRound(effects, "309071", 1, ["307034"])[0]!, endOfRound(effects, "309071", 1, ["309061"])[0]!]);
  });

  it("309072:B:2 at stage 2 too, threat rises by 1 for each enemy in the staging area", () => {
    holds("309072:B:2", [23, 23, 23], (effects) => endOfRound(effects, "309072", 2, ["309061", "309061"]));
  });
});

describe("309072 Thrown to the Wolves", () => {
  it("309072:A:1 adds 4 time counters, shuffles the discard pile back, and each player, the Bree-landers too, discards until an enemy joins the staging area", () => {
    for (const seats of [1, 2] as const) {
      // The deck holds only what the staging step reveals; every enemy to be found lies in the discard pile.
      const players = seats + 1;
      holds("309072:A:1", [6, players], (effects) => {
        let game = table(effects, { seats, progress: 6, staging: [{ code: "309059", resources: 2 }], deck: Array<string>(players).fill("f0"), discard: Array<string>(players).fill("307036") }, { phase: "Quest" });
        game = quest(game, ["dh1", "dh2"]);
        return [trail(game), codesAt(game.state, "staging").filter((code) => code === "307036").length];
      });
    }
  });

  // From the planning phase, so that the stage is in play when the quest phase begins.
  const whole = (effects: readonly Effect[], layout: Layout, committed: readonly string[] = []): Game => {
    let game = table(effects, { stage: "309072", deck: fillers, play: [{ code: "ally", seat: 0 }], ...layout }, { phase: "Planning", play: ["309053", "309057"] });
    game = go(game, (state) => state.phase === "Quest" && state.mode === "questCommit" && state.activeSeat === 0);
    return quest(game, committed);
  };

  it("309072:B:1 after a whole quest phase with no progress each player discards an ally; Jack and an Item are no ally", () => {
    holds("309072:B:1", ["encounterDiscard-or-discard", "removed", "heroes", "attached"], (effects) => {
      const game = whole(effects, {});
      return [["discard", "encounterDiscard"].includes(zone(game, "ally")) ? "encounterDiscard-or-discard" : zone(game, "ally"), zone(game, "309053"), zone(game, "309052"), zone(game, "309057")];
    });
  });

  it("309072:B:1 with progress placed on the stage nobody discards", () => {
    holds("309072:B:1", ["play", "play", "removed"], (effects) => {
      const game = whole(effects, {}, ["dh1", "dh2"]);
      return [zone(game, "ally"), zone(game, "309053"), zone(whole(effects, {}), "309053")];
    });
  });

  it("309072:B:1 with two players each player, the Bree-landers too, discards an ally", () => {
    holds("309072:B:1", ["discard", "discard", "removed"], (effects) => {
      const game = whole(effects, { seats: 2, play: [{ code: "ally", seat: 0 }, { code: "ally", seat: 1 }] });
      const theirs = ids(game.state, "ally").map((one) => (["discard", "encounterDiscard"].includes(game.state.cards[one]!.zone) ? "discard" : game.state.cards[one]!.zone));
      return [...theirs, zone(game, "309053")];
    });
  });

  it("309072:B:1 reached during the quest phase, it does not punish that phase but punishes the next", () => {
    holds("309072:B:1", ["309072", "play", "discard"], (effects) => {
      const reached = quest(table(effects, { progress: 6, deck: [...fillers, ...fillers], play: [{ code: "ally", seat: 0 }] }, { phase: "Quest" }), ["dh1", "dh2"]);
      const next = quest(go(reached, (state) => state.phase === "Quest" && state.mode === "questCommit"));
      return [reached.state.cards[reached.state.questStage!]!.code, zone(reached, "ally"), ["discard", "encounterDiscard"].includes(zone(next, "ally")) ? "discard" : zone(next, "ally")];
    });
  });
});

describe("309073 Caught in the Trap", () => {
  const sprung = (effects: readonly Effect[], seats: 1 | 2, layout: Layout = {}): Game => {
    let game = table(effects, { seats, progress: 13, stage: "309072", staging: [{ code: "309059", resources: 2 }], setAside: ["309060", "309061"], deck: [...fillers, "307039", "307037"], ...layout }, { phase: "Quest" });
    game = act(game, { type: "Commit", cardIds: [id(game.state, "dh1"), id(game.state, "dh2")] });
    return go(game, (state) => (state.window?.kind === "defense" && state.window.seat === state.ally) || state.phase !== "Quest", chooses("307039"));
  };

  it("309073:A:1 adds 3 counters, discards the active location (a Victory one to the victory display), makes Girdley Island active and adds Pack Matriarch", () => {
    holds("309073:A:1", [5, "activeLocation", "staging", "victory"], (effects) => {
      const made = table(effects, { stage: "309073", staging: [{ code: "309059", resources: 2 }], setAside: ["309060", "309061"], deck: ["307039", "307037", "f0"], active: { code: "309063", progress: 1 } });
      const done = resolveRecords(made.state, made.ctx, "309073", "whenRevealed", made.state.questStage!);
      const game = { ...made, state: done.state };
      return [trail(game), zone(game, "309060"), zone(game, "309061"), zone(game, "309063")];
    });
  });

  it("309073:A:1 each player but the first adds the enemy of the highest printed Attack, and the highest in staging attacks the Bree-landers", () => {
    for (const seats of [1, 2] as const) {
      holds("309073:A:1", [seats, "307039", true], (effects) => {
        const game = sprung(effects, seats);
        const added = codesAt(game.state, "staging").filter((code) => code === "307039" || code === "307037");
        const attacker = game.state.pendingAttack ? game.state.cards[game.state.pendingAttack.enemyId]!.code : "none";
        return [added.length, attacker, game.state.pendingAttack?.seat === game.state.ally];
      });
    }
  });

  const stage3 = (effects: readonly Effect[], layout: Layout): Game => table(effects, { stage: "309073", deck: fillers, staging: [{ code: "309059", resources: 3 }], ...layout }, { phase: "Travel" });

  it("309073:B:1 no location but Girdley Island can be traveled to", () => {
    holds("309073:B:1", [true, false], (effects) => {
      const game = stage3(effects, { staging: ["307034", "309060"] });
      const travels = (code: string) => refusal(game, { type: "Travel", locationId: id(game.state, code) }) === null;
      return [travels("309060"), travels("307034")];
    });
  });

  const phase = (effects: readonly Effect[], layout: Layout, committed: readonly string[] = []): Game => {
    let game = table(effects, { stage: "309073", deck: fillers, ...layout }, { phase: "Planning" });
    game = go(game, (state) => state.phase === "Quest" && state.mode === "questCommit" && state.activeSeat === 0);
    return quest(game, committed, chooses("309059"));
  };

  it("309073:B:2 a whole quest phase with no progress on the stage removes 1 time counter; progress on Girdley Island does not count", () => {
    holds("309073:B:2", [2, 2], (effects) => {
      const idle = phase(effects, { staging: [{ code: "309059", resources: 3 }] });
      const island = phase(effects, { staging: [{ code: "309059", resources: 3 }], active: "309060" }, ["dh1", "dh2"]);
      return [trail(idle), trail(island)];
    });
  });

  it("309073:B:2 the last counter removed this way loses the game", () => {
    holds("309073:B:2", true, (effects) => Boolean(phase(effects, { staging: [{ code: "309059", resources: 1 }] }).state.lost));
  });

  it("309073:B:2 progress on the stage card keeps the counters", () => {
    holds("309073:B:2", [3, 2], (effects) => {
      const placed = phase(effects, { staging: [{ code: "309059", resources: 3 }] }, ["dh1", "dh2"]);
      const idle = phase(effects, { staging: [{ code: "309059", resources: 3 }] });
      return [trail(placed), trail(idle)];
    });
  });

  it("309073:B:3 the players win with both Orc-eyes and Pack Matriarch in the victory display, and not with one", () => {
    holds("309073:B:3", [true, false, false], (effects) =>
      [["309060~back", "309061"], ["309060~back"], ["309061"]].map((victory) => {
        const game = stage3(effects, { victory });
        const after = go(game, (state) => state.round === 1);
        return Boolean(after.state.stageCleared) || Boolean((after.state as { won?: boolean }).won);
      }),
    );
  });
});

describe("309073 Caught in the Trap, the rest", () => {
  it("309073:A:1 an active location with no Victory goes to the encounter discard pile", () => {
    holds("309073:A:1", ["encounterDiscard", "activeLocation"], (effects) => {
      const made = table(effects, { stage: "309073", staging: [{ code: "309059", resources: 2 }], setAside: ["309060", "309061"], deck: ["307037", "f0", "f0"], active: "307034" });
      const game = { ...made, state: resolveRecords(made.state, made.ctx, "309073", "whenRevealed", made.state.questStage!).state };
      return [zone(game, "307034"), zone(game, "309060")];
    });
  });

  it("309073:B:2 the stage reached during the quest phase removes no counter that phase", () => {
    holds("309073:A:1", ["309073", 5], (effects) => {
      let game = table(effects, { stage: "309072", progress: 13, staging: [{ code: "309059", resources: 2 }], setAside: ["309060", "309061"], deck: [...fillers, "307036"] }, { phase: "Quest" });
      game = act(game, { type: "Commit", cardIds: [id(game.state, "dh1"), id(game.state, "dh2")] });
      game = go(game, (state) => state.phase !== "Quest" && state.window?.kind !== "choose" && state.pendingAttack == null);
      return [game.state.cards[game.state.questStage!]!.code, trail(game)];
    });
  });
});

describe("309060 Girdley Island and Orc-eyes", () => {
  const explored = (effects: readonly Effect[], shadow = "f0"): Game => {
    let game = table(effects, { stage: "309073", active: { code: "309060", progress: 9 }, deck: ["f0", "f0", shadow, "f0", "f0"] }, { phase: "Quest", play: ["309055"] });
    game = act(game, { type: "Commit", cardIds: [id(game.state, "dh1"), id(game.state, "dh2")] });
    return go(game, (state) => (state.window?.kind === "defense" && state.window.seat === state.ally) || state.phase !== "Quest");
  };
  const orc = (game: Game) => card(game.state, "309060~back");

  it("309060:A:2 explored, it turns over into the staging area as Orc-eyes", () => {
    holds("309060:A:2", ["staging", 0], (effects) => {
      const game = explored(effects);
      return [orc(game).zone, ids(game.state, "309060").length];
    });
  });

  it("309060:B:2 Orc-eyes attacks the Bree-landers at once, with a shadow card", () => {
    holds("309060:B:2", ["309060~back", true, 1], (effects) => {
      const game = explored(effects);
      const attack = game.state.pendingAttack;
      return [attack ? game.state.cards[attack.enemyId]!.code : "none", attack?.seat === game.state.ally, attack ? (game.state.cards[attack.enemyId] ? Object.values(game.state.cards).filter((one) => one.zone === "shadow").length : 0) : 0];
    });
  });

  /** The attacks Orc-eyes makes: each is defended by the Road-warden, then by nobody, and counted until the quest phase ends. */
  const attacks = (effects: readonly Effect[], shadow: string): number[] => {
    let game = explored(effects, shadow);
    let count = 0;
    let shadows = 0;
    for (let guard = 0; guard < 4 && game.state.window?.kind === "defense"; guard += 1) {
      count += 1;
      shadows += Object.values(game.state.cards).filter((one) => one.zone === "shadow").length;
      game = count === 1 ? act(game, { type: "DeclareDefender", defenderId: id(game.state, "309055") }) : act(game, { type: "Undefended", heroId: jack(game.state).id });
      game = go(game, (state) => state.window?.kind === "defense" || state.phase !== "Quest" || Boolean(state.lost));
    }
    return [count, shadows];
  };

  it("309060:B:3 a shadow card with no shadow effect gives 1 additional attack, dealt no shadow card, and no more", () => {
    holds("309060:B:3", [2, 1], (effects) => attacks(effects, "f0"));
  });

  it("309060:B:3 a shadow card with a shadow effect gives none", () => {
    holds("309060:B:3", [1, 2], (effects) => {
      const effect = attacks(effects, "309068");
      return effect[0] === 1 ? [effect[0]!, attacks(effects, "f0")[0]!] : effect;
    });
  });

  it("309060:B:1 Orc-eyes and Pack Matriarch take no attachment, where another enemy does", () => {
    for (const [line, code] of [["309060:B:1", "309060~back"], ["309061:A:1", "309061"]] as const) {
      holds(line, ["f0"], (effects) => {
        const made = tableFromLayout("fangs-in-the-dark", { engaged: [code, "f0"], hand: ["01069"] }, { effects, extra: ["01069"] });
        const turned = code.endsWith("~back") ? { ...made, state: syncConstants(updateCard(made.state, idOf(made.state, code), { face: "B" }), made.ctx) } : made;
        return attachTargetCodes(turned, "01069");
      });
    }
  });
});

describe("309061 Pack Matriarch", () => {
  it("309061:A:1 Toughness X counts every Wolf enemy in play, herself and the Bree-landers' too, and Orc-eyes is no Wolf", () => {
    holds("309061:A:1", [1, 4], (effects) => {
      const alone = table(effects, { staging: ["309061", "309060~back"] });
      const pack = table(effects, { staging: ["309061"], engaged: [{ code: "307036", seat: 0 }, { code: "307037", seat: 1 }, { code: "309062", seat: 0 }] });
      return [stats(alone, "309061", "toughness"), stats(pack, "309061", "toughness")];
    });
  });

  /** Seat `seat` attacks the Wolf engaged with it, which has 1 hit point left, with `attacker`. */
  const slay = (effects: readonly Effect[], seat: number, attackers: readonly string[], matriarch = true): Game => {
    let game = table(effects, { seats: 2, staging: matriarch ? ["309061"] : [], engaged: [{ code: "307036", seat }], deck: fillers }, { phase: "PlayerAttacks", play: ["309055", "309053"] });
    game = give({ ...game, state: { ...game.state, activeSeat: seat } }, "307036", { damage: 2 });
    game = act(game, { type: "DeclareAttackers", enemyId: id(game.state, "307036"), attackerIds: attackers.map((code) => id(game.state, code)) });
    game = go(game, (state) => state.window?.kind === "choose" || state.cards[id(state, "307036")]!.zone !== "engaged" || state.phase !== "Combat");
    expect(zone(game, "307036")).toBe("encounterDiscard");
    return game;
  };
  const offeredTo = (game: Game) => (game.state.window?.kind === "choose" ? game.state.window.options.map((one) => game.state.cards[one]!.code).sort() : []);

  it("309061:A:2 a destroyed Wolf's Last Gasp deals 1 damage to a character of the player it was engaged with, the Bree-landers too", () => {
    holds("309061:A:2", [["dh1", "dh2"], ["309052", "309053", "309055"]], (effects) => [offeredTo(slay(effects, 0, ["dh2"])), offeredTo(slay(effects, 2, ["309052", "309053"]))]);
  });

  it("309061:A:2 without Pack Matriarch there is no Last Gasp", () => {
    holds("309061:A:2", [[], ["dh1", "dh2"]], (effects) => [offeredTo(slay(effects, 0, ["dh2"], false)), offeredTo(slay(effects, 0, ["dh2"]))]);
  });
});

describe("309061:A:2 Last Gasp from the staging area", () => {
  const shot = (effects: readonly Effect[], code: string, firstPlayer: 0 | 1): Game => {
    let game = table(effects, { seats: 2, firstPlayer, staging: ["309061", code], engaged: [{ code: "307039", seat: 0 }], deck: fillers }, { phase: "PlayerAttacks", play: ["309054"] });
    game = give(game, code, { damage: 2 });
    game = act({ ...game, state: { ...game.state, activeSeat: 2 } }, { type: "DeclareAttackers", enemyId: id(game.state, "307039"), attackerIds: [id(game.state, "309054")] });
    game = go(game, (state) => state.window?.kind === "response" || state.phase !== "Combat");
    game = act(game, { type: "Trigger", cardId: id(game.state, "309054"), effectId: "309054:response:1" });
    game = go(game, (state) => state.window?.kind === "choose");
    game = act(game, { type: "Choose", optionId: id(game.state, code) });
    return go(game, (state) => state.phase !== "Combat" || (state.window?.kind === "choose" && state.cards[id(state, code)]!.zone !== "staging"));
  };
  // The Matriarch herself is destroyed by a hero printed strong enough to pass her Toughness and Defense.
  const slain = (effects: readonly Effect[]): Game => {
    let game = table(effects, { engaged: [{ code: "309061", seat: 0 }], deck: fillers }, { phase: "PlayerAttacks" });
    game = printed(game, "dh1", { attack: 30 });
    game = act(game, { type: "DeclareAttackers", enemyId: id(game.state, "309061"), attackerIds: [id(game.state, "dh1")] });
    return go(game, (state) => state.window?.kind === "choose" || state.phase !== "Combat");
  };
  const asked = (game: Game) => (game.state.window?.kind === "choose" ? [game.state.window.seat, ...game.state.window.options.map((one) => game.state.cards[one]!.code).sort()] : []);

  it("309061:A:2 a Wolf destroyed in the staging area: the first player resolves it on their own character; the Matriarch has none of her own", () => {
    holds("309061:A:2", [["dh3"], [0, "dh1", "dh2"], []], (effects) => {
      const second = shot(effects, "307036", 1);
      const first = shot(effects, "307036", 0);
      const herself = slain(effects);
      expect(zone(herself, "309061")).toBe("victory");
      return [second.state.window?.kind === "choose" ? asked(second) : ["dh1", "dh2", "dh3"].filter((code) => second.state.cards[id(second.state, code)]!.damage === 1), asked(first), asked(herself)];
    });
  });
});
