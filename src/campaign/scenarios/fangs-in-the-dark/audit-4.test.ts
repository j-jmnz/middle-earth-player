import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import type { Layout } from "../../../../test/harness/layout.ts";
import { act, bree, card, give, go, holds, id, jack, refusal, type Game } from "../../../../test/scenarios/fangs-in-the-dark/table.ts";

// Fangs in the Dark tested from its printed lines (docs/agents/card-audit.md): the Wolves and Shire's Edge sets in attacks on the Bree-landers, the ways Jack leaves play, and the keywords of the Bree-landers' cards.

type Options = { play?: readonly string[]; phase?: "Quest" | "Travel" | "Encounter" | "Planning" | "PlayerAttacks" };
const table = (effects: readonly Effect[], layout: Layout = {}, options: Options = {}): Game => {
  const game = bree(layout, { effects, ...options });
  return { ...game, state: { ...game.state, modifiers: [...game.state.modifiers, { instanceId: "table", sourceId: "table", stat: "noteQuestProgress", amount: 1, until: "endOfGame" }] } };
};
const zone = (game: Game, code: string) => card(game.state, code).zone;
const damage = (game: Game, code: string) => card(game.state, code).damage ?? 0;
const chooses = (...codes: string[]) => (state: ScenarioState): string | undefined => (state.window?.kind === "choose" ? state.window.options.find((option) => codes.includes(state.cards[option]?.code ?? "") || codes.includes(option)) : undefined);
const fillers = ["f0", "f0", "f0", "f0", "f0", "f0"];

/**
 * The wolf engaged with `seat` attacks: each defense window it opens takes the next of `defenders` (a code, or null for no defender), and the attacks are counted until no other opens.
 * A second Bree-lander and a hero stay ready so the combat phase goes on.
 */
function attack(game: Game, defenders: readonly (string | null)[], seat: number): { game: Game; count: number } {
  let next = go(game, (state) => state.window?.kind === "defense" && state.window.seat === seat);
  let count = 0;
  while (next.state.window?.kind === "defense" && next.state.window.seat === seat && count < 4) {
    const code = defenders[count] ?? null;
    count += 1;
    next = act(next, code === null ? { type: "Undefended", heroId: next.state.seats[seat]!.heroes[0]! } : { type: "DeclareDefender", defenderId: id(next.state, code) });
    next = go(next, (state) => state.window?.kind === "defense" || (state.pendingAttack == null && state.window?.kind !== "choose") || Boolean(state.lost));
  }
  return { game: next, count };
}
const wolf = (effects: readonly Effect[], code: string, deck: readonly string[], layout: Layout = {}): Game =>
  table(effects, { engaged: [{ code, seat: 1 }], deck: [...deck, ...fillers], ...layout }, { phase: "Encounter", play: ["309055", "309053", "309056"] });

describe("the Wolves in attacks on the Bree-landers", () => {
  it("307035:A:1 Savage Pup attacks them again after a shadow card with no effect, once per round; not after one with an effect", () => {
    holds("307035:A:1", [2, 1], (effects) => [
      attack(wolf(effects, "307035", ["f0", "f0"]), ["309055", "309053"], 1).count,
      attack(wolf(effects, "307035", ["309068"]), ["309055", "309053"], 1).count,
    ]);
  });

  it("307036:A:1 Scout Wolf's location shadow card is revealed and joins the staging area", () => {
    holds("307036:A:1", ["staging", "shadow"], (effects) => [
      zone(attack(wolf(effects, "307036", ["307034"]), ["309055"], 1).game, "307034"),
      zone(attack(wolf(effects, "307035", ["307034"]), ["309055", "309053"], 1).game, "307034"),
    ]);
  });

  it("307037:A:1 Hunter Wolf's enemy shadow card is revealed and joins the staging area, engaging nobody", () => {
    holds("307037:A:1", ["staging"], (effects) => [zone(attack(wolf(effects, "307037", ["309062"]), ["309055"], 1).game, "309062")]);
  });

  it("307039:A:1 Great Wolf's treachery shadow card is revealed: Cover of Darkness, revealed by the Bree-landers, sends the Wolf to the player before them", () => {
    holds("307039:A:1", [["307039"], ["f0"]], (effects) => {
      const made = attack(wolf(effects, "307039", ["309066"]), ["309055"], 1).game;
      return [made.state.seats[0].engaged.map((one) => made.state.cards[one]!.code), made.state.seats[1].engaged.map((one) => made.state.cards[one]!.code)];
    });
  });

  it("307038:A:1 damage to a Wolf goes on Pack Defender first, from the Bree-landers' attack too", () => {
    holds("307038:A:1", [2, 0], (effects) => {
      let game = table(effects, { engaged: [{ code: "307036", seat: 1 }], staging: ["307038"], deck: fillers }, { phase: "PlayerAttacks" });
      game = { ...game, state: { ...game.state, activeSeat: 1 } };
      game = act(game, { type: "DeclareAttackers", enemyId: id(game.state, "307036"), attackerIds: [jack(game.state).id] });
      game = go(game, (state) => state.window?.kind !== "choose" && state.window?.kind !== "playerAttack");
      return [damage(game, "307038"), damage(game, "307036")];
    });
  });

  it("307038:A:2 as a shadow, a Wolf attacker takes no damage for the rest of the round, and Orc-eyes still can", () => {
    holds("307038:A:2", [0, 2, 1], (effects) => {
      const hit = (code: string, shadow: string) => {
        let game = attack(wolf(effects, code, [shadow]), ["309055"], 1).game;
        game = go(game, (state) => state.window?.kind === "playerAttack" && state.activeSeat === 1);
        game = act(game, { type: "DeclareAttackers", enemyId: id(game.state, code), attackerIds: code.startsWith("309060") ? [jack(game.state).id, id(game.state, "309053")] : [jack(game.state).id] });
        game = go(game, (state) => state.phase !== "Combat" || state.window?.kind === "playerAttack");
        return damage(game, code);
      };
      return [hit("307036", "307038"), hit("307036", "f0"), hit("309060~back", "307038") > 0 ? 1 : 0];
    });
  });
});

describe("Shire's Edge shadows and locations with the Bree-landers", () => {
  it("307032:A:2 heals 1 damage from the defender after the attack", () => {
    // Hunter Wolf, 4 Attack, on Jack (2 Defense) with 1 damage: 1 + 2, then 1 healed.
    const made = attack(give(wolf(EFFECTS, "307037", ["307032"]), "309052", { damage: 1 }), ["309052"], 1).game;
    expect(damage(made, "309052")).toBe(2);
  });

  it("307032:A:2 heals nobody when the attack is undefended: there is no defending character", () => {
    // Hunter Wolf's damage lands on the first player's hero, as much with this shadow card as with a blank one.
    const hurt = (shadow: string) => {
      const game = give(table(EFFECTS, { engaged: [{ code: "307037", seat: 0 }], deck: [shadow, ...fillers] }, { phase: "Encounter" }), "dh1", { damage: 1 });
      const after = attack(game, [null], 0);
      return [after.count, damage(after.game, "dh1")];
    };
    expect(hurt("307032")).toEqual(hurt("f0"));
    expect(hurt("307032")[1]).toBeGreaterThan(1);
  });

  it("307033:A:2 the attacker gets +1 Attack for each shadow card dealt to it", () => {
    holds("307033:A:2", [3, 2], (effects) => {
      // Hunter Wolf, 4 Attack, on Jack (2 Defense).
      const run = (shadow: string) => damage(attack(wolf(effects, "307037", [shadow]), ["309052"], 1).game, "309052");
      return [run("307033"), run("f0")];
    });
  });

  it("307034:A:2 raising threat for each shadow card is ignored for the Bree-landers, and applies to a player", () => {
    holds("307034:A:2", [[28, 28], [29, 29]], (effects) => {
      const run = (seat: 0 | 1) => {
        const game = table(effects, { engaged: [{ code: "307037", seat }], deck: ["307034", ...fillers] }, { phase: "Encounter", play: ["309055"] });
        const after = attack(game, ["309055"], seat).game;
        return after.state.seats.slice(0, 2).map((one) => one.threat);
      };
      return [run(1), run(0)];
    });
  });

  const explored = (effects: readonly Effect[], location: string, qp: number): Game => {
    let game = table(effects, { active: { code: location, progress: qp - 1 }, deck: fillers }, { phase: "Quest" });
    game = act(game, { type: "Commit", cardIds: [id(game.state, "dh1")] });
    return go(game, (state) => state.phase !== "Quest" && state.window?.kind !== "choose");
  };

  it("307033:A:1 the waiting card is dealt to the next enemy that attacks the first player, not to one that attacks the Bree-landers", () => {
    holds("307033:A:1", ["shadow", "play"], (effects) => {
      const dealt = (seat: 0 | 1) => {
        let game = table(effects, { engaged: [{ code: "307037", seat }], deck: fillers, active: { code: "307033", progress: 2 } }, { phase: "Quest" });
        game = act(game, { type: "Commit", cardIds: [id(game.state, "dh1")] });
        game = go(game, (next) => next.window?.kind === "defense");
        return zone(game, "307033");
      };
      return [dealt(0), dealt(1)];
    });
  });

  it("307032:A:1 307033:A:1 307034:A:1 explored, the card waits facedown with the first player, not in a discard pile", () => {
    for (const [code, qp] of [["307032", 4], ["307033", 3], ["307034", 2]] as const) {
      holds(`${code}:A:1`, ["play", "down", true], (effects) => {
        const after = explored(effects, code, qp);
        const found = card(after.state, code);
        return [found.zone, found.face, after.state.seats[0].play.includes(found.id)];
      });
    }
  });
});

describe("309052:A:3 the ways Wolfsbane Jack leaves play", () => {
  it("309052:A:3 the damage of stage 1B can destroy him", () => {
    holds("309071:B:1", true, (effects) => {
      let game = give(table(effects, { deck: fillers }, { phase: "Quest" }), "309052", { damage: 4 });
      game = go(game, (state) => Boolean(state.lost) || (state.phase !== "Quest" && state.window?.kind !== "choose"), chooses("309052"));
      return Boolean(game.state.lost);
    });
  });

  it("309052:A:3 the damage of a Last Gasp can destroy him", () => {
    holds("309061:A:2", true, (effects) => {
      let game = table(effects, { staging: ["309061"], engaged: [{ code: "307036", seat: 1 }], deck: fillers }, { phase: "PlayerAttacks", play: ["309053"] });
      game = give(give({ ...game, state: { ...game.state, activeSeat: 1 } }, "309052", { damage: 4 }), "307036", { damage: 2 });
      game = act(game, { type: "DeclareAttackers", enemyId: id(game.state, "307036"), attackerIds: [id(game.state, "309053")] });
      game = go(game, (state) => Boolean(state.lost) || state.phase !== "Combat", chooses("309052"));
      return Boolean(game.state.lost);
    });
  });

  it("309051:A:1 Jack collects a resource in the resource phase, as a hero of their own player", () => {
    const game = go(table(EFFECTS, { deck: fillers }, { phase: "Travel" }), (state) => state.phase === "Planning");
    expect(jack(game.state).resources).toBe(1);
    expect(game.state.seats[1].hand).toEqual([]);
  });
});

describe("the keywords of the Bree-landers' cards and of the scenario", () => {
  it("309055:A:1 sentinel: the Road-warden may defend an attack on a player", () => {
    const game = go(table(EFFECTS, { engaged: ["307036"], deck: fillers }, { phase: "Encounter", play: ["309055"] }), (state) => state.window?.kind === "defense");
    expect(refusal(game, { type: "DeclareDefender", defenderId: id(game.state, "309055") })).toBeNull();
  });

  it("309054:A:1 ranged: the Northern Hunter attacks an enemy engaged with a player, and Jack without ranged cannot", () => {
    let game = table(EFFECTS, { engaged: ["307038"], deck: fillers }, { phase: "PlayerAttacks", play: ["309054"] });
    game = { ...game, state: { ...game.state, activeSeat: 0 } };
    const enemyId = id(game.state, "307038");
    expect(refusal(game, { type: "DeclareAttackers", enemyId, attackerIds: [id(game.state, "dh1"), id(game.state, "309054")] })).toBeNull();
    expect(refusal(game, { type: "DeclareAttackers", enemyId, attackerIds: [id(game.state, "dh1"), jack(game.state).id] })).not.toBeNull();
  });

  it("309058:A:2 ranged lets Jack join a player's attack", () => {
    holds("309058:A:2", [true, false], (effects) => {
      const joins = (play: readonly string[]) => {
        const game = table(effects, { engaged: ["307038"], deck: fillers }, { phase: "PlayerAttacks", play });
        return refusal(game, { type: "DeclareAttackers", enemyId: id(game.state, "307038"), attackerIds: [id(game.state, "dh1"), jack(game.state).id] }) === null;
      };
      return [joins(["309058"]), joins([])];
    });
  });

  it("309067:A:1 309069:A:1 Doomed 1 raises each player's threat by 1, and the Bree-landers' stays the first player's", () => {
    for (const code of ["309067", "309069"]) {
      let game = table(EFFECTS, { seats: 2, threat: [20, 30], deck: [code, "f0", "f0", "f0", "f0", "f0"] }, { phase: "Quest" });
      game = go(game, (state) => state.cards[id(state, code)]!.zone === "encounterDiscard" || state.window?.kind === "choose" || state.window?.kind === "defense");
      expect(game.state.seats.slice(0, 3).map((seat) => seat.threat)).toEqual([21, 31, 21]);
    }
  });
});

describe("309073:B:1 the active location in stage 3", () => {
  it("309073:B:1 after Girdley Island is gone, no other location can become active", () => {
    holds("309073:B:1", false, (effects) => {
      const game = table(effects, { stage: "309073", staging: ["307034", "309060~back"], deck: fillers }, { phase: "Travel" });
      return refusal(game, { type: "Travel", locationId: id(game.state, "307034") }) === null;
    });
  });
});

describe("309060:B:3 Orc-eyes in the combat phase", () => {
  it("309060:B:3 engaged with a player, a shadow card with no effect gives one more attack against that player; one with an effect gives none", () => {
    holds("309060:B:3", [2, 1], (effects) =>
      ["f0", "309068"].map((shadow) => {
        const game = table(effects, { engaged: ["309060~back"], deck: [shadow, ...fillers] }, { phase: "Encounter", play: ["309055"] });
        const turned = { ...game, state: syncConstants(give(game, "309060~back", { face: "B" }).state, game.ctx) };
        return attack(turned, [null, null], 0).count;
      }),
    );
  });
});
