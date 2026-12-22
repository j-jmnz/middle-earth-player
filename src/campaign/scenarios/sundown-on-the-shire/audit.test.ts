import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { act, at, battle, card, codes, CODE, endRound, engaged, go, id, midday, night, prefer, stat, table, targets, threat, wolfDeck, zone, type Game, type Setup } from "./audit-kit.ts";

// Sundown on the Shire tested from its printed lines (docs/agents/card-audit.md): Packleader, Woody End and the Time objectives. Readings: docs/scenarios/fell-summer/sundown-on-the-shire.md.

const hunt = (effects: readonly Effect[], setup: Setup = {}): Game => table(effects, { stage: CODE.camp, ...setup, staging: [CODE.morning, CODE.pack, ...(setup.staging ?? [])] });
/** Heroes with big Willpower and hit points: the quest places what the test names. */
function strong(game: Game, willpower: Record<string, number> = {}, health = 40): Game {
  const cards = new Map(game.ctx.cards);
  for (const code of ["dh1", "dh2", "dh3"]) if (cards.has(code)) cards.set(code, { ...cards.get(code)!, health, willpower: willpower[code] ?? 2 });
  return { ...game, ctx: { ...game.ctx, cards } };
}
const commit = (game: Game, ...codesIn: string[]): Game => (codesIn.length ? act(game, { type: "Commit", cardIds: codesIn.map((code) => id(game.state, code)) }) : game);
/** The quest phase is played to its end or to the first attack made in it. */
const questPhase = (game: Game): Game => go(game, (state) => state.window?.kind === "defense" || state.window?.kind === "travel" || state.phase === "Encounter");
const attacker = (game: Game): string | null => (game.state.window?.kind === "defense" ? game.state.cards[game.state.pendingAttack!.enemyId]!.code : null);
const numbers = (game: Game, code: string) => [stat(game, code, "threat"), stat(game, code, "attack"), stat(game, code, "defense")];

describe("Packleader 307063", () => {
  it("307063:A:1 Packleader leaves the staging area when damage destroys him, to the victory display", () => {
    const effects = EFFECTS;
    // Attacked while considered engaged with the first player (307101:B:1), with 1 hit point left.
    let game = strong(table(effects, { stage: CODE.camp, staging: [CODE.morning, { code: CODE.pack, damage: 9 }] }, ));
    game = at(game, "PlayerAttacks");
    const cards = new Map(game.ctx.cards);
    cards.set("dh1", { ...cards.get("dh1")!, attack: 20 });
    game = { ...game, ctx: { ...game.ctx, cards } };
    game = act(game, { type: "DeclareAttackers", enemyId: id(game.state, CODE.pack), attackerIds: [id(game.state, "dh1")] });
    game = go(game, (state) => state.pendingAttack == null && state.window?.kind !== "choose");
    expect(zone(game, CODE.pack)).toBe("victory");
  });

  lineSpec("307063:A:2", "other Wolf enemies get +1 Threat, Attack and Defense, engaged or staged, and Packleader and other Creatures do not", (effects) => {
    const game = table(effects, { stage: CODE.journey, staging: [CODE.morning, CODE.pack, CODE.scout, CODE.fox], engaged: [{ code: CODE.great, seat: 1 }], seats: 2 });
    expect([numbers(game, CODE.scout), numbers(game, CODE.great), numbers(game, CODE.pack), numbers(game, CODE.fox)]).toEqual([[4, 4, 2], [5, 6, 2], [3, 6, 4], [1, 2, 1]]);
  });

  lineSpec("307063:A:3", "with less than 5 progress placed on the main quest, Packleader attacks each player in turn order", (effects) => {
    for (const firstPlayer of [0, 1] as const) {
      let game = strong(hunt(effects, { seats: 2, firstPlayer }));
      game = questPhase(game);
      const order: number[] = [];
      while (game.state.window?.kind === "defense") {
        expect(attacker(game)).toBe(CODE.pack);
        const seat = game.state.window.seat;
        order.push(seat);
        game = act(game, { type: "Undefended", heroId: game.state.seats[seat]!.heroes[0]! });
        game = questPhase(game);
      }
      expect(order).toEqual(firstPlayer === 0 ? [0, 1] : [1, 0]);
      expect([card(game, "dh1").damage, card(game, "dh3").damage]).toEqual([6, 6]);
    }
  });

  it("307063:A:3 makes no attack when 5 per player progress was placed, and one when a single point is missing, with one player and with two", () => {
    for (const seats of [1, 2] as const) {
      // The staging area: Packleader 3 and the revealed cards (no Threat). dh1 quests with exactly what the threshold asks.
      for (const [placed, attacks] of [[5 * seats, false], [5 * seats - 1, true]] as const) {
        let game = strong(hunt(EFFECTS, { seats }), { dh1: 3 + placed });
        game = questPhase(commit(game, "dh1"));
        expect([seats, placed, game.state.window?.kind === "defense"]).toEqual([seats, placed, attacks]);
      }
    }
  });

  it("307063:A:3 progress of an earlier round does not count", () => {
    let game = strong(table(EFFECTS, { stage: CODE.journey, staging: [CODE.morning, CODE.pack] }), { dh1: 10 });
    game = endRound(questPhase(commit(game, "dh1")));
    game = questPhase(go(game, (state) => state.phase === "Quest"));
    expect(attacker(game)).toBe(CODE.pack);
  });

  lineSpec("307063:A:1", "is not offered to an optional engagement and stays in the staging area", (effects) => {
    const game = at(hunt(effects, { staging: [CODE.scout] }), "Encounter");
    expect(targets(game, "Engage")).toEqual([id(game.state, CODE.scout)]);
  });

  it("307101:B:1 is considered engaged with the first player and attacks only that player in the combat phase", () => {
    let game = strong(hunt(EFFECTS, { seats: 2, firstPlayer: 1 }));
    game = battle(at(game, "Encounter"), (state) => state.window?.kind === "defense");
    expect([attacker(game), game.state.window?.kind === "defense" ? game.state.window.seat : null]).toEqual([CODE.pack, 1]);
  });
});

describe("Woody End 307064", () => {
  const travel = (effects: readonly Effect[], setup: Setup): Game => {
    const game = at(table(effects, { stage: CODE.woods, wolves: [CODE.hunter, CODE.great, CODE.pup], ...setup, staging: [CODE.morning, CODE.woodyEnd, ...(setup.staging ?? [])] }), "Travel");
    return go(act(game, { type: "Travel", locationId: id(game.state, CODE.woodyEnd) }), (state) => state.window?.kind !== "choose");
  };

  lineSpec("307064:A:1", "each player not engaged with a Wolf engages the top card of the Wolf deck; a Sly Fox is no Wolf", (effects) => {
    const game = travel(effects, { seats: 2, engaged: [{ code: CODE.scout, seat: 0 }, { code: CODE.fox, seat: 1 }] });
    expect([engaged(game, 0), engaged(game, 1), wolfDeck(game)]).toEqual([[CODE.scout], [CODE.fox, CODE.hunter], [CODE.great, CODE.pup]]);
  });

  lineSpec("307064:A:1", "with no Wolf engaged both players engage one, the first player first", (effects) => {
    const game = travel(effects, { seats: 2, firstPlayer: 1 });
    expect([engaged(game, 1), engaged(game, 0)]).toEqual([[CODE.hunter], [CODE.great]]);
  });

  it("307064:A:1 a player Packleader is considered engaged with reveals no card", () => {
    const game = travel(EFFECTS, { seats: 2, stage: CODE.camp, staging: [CODE.pack] });
    expect([engaged(game, 0), engaged(game, 1)]).toEqual([[], [CODE.hunter]]);
  });

  lineSpec("307064:A:1", "with the Wolf deck and its discard pile empty the players discard one character as a group", (effects) => {
    const game = travel(effects, { wolves: [] });
    expect(codes(game, "discard").filter((code) => code.startsWith("dh")).length).toBe(1);
  });
});

describe("Morning and Midday 307065", () => {
  const trees = (effects: readonly Effect[], time: unknown): Game => table(effects, { stage: CODE.woods, staging: [time as never, CODE.woodyEnd, "307028"], active: "307029" });

  lineSpec("307065:A:1", "locations in the staging area get -1 Threat, the active location does not", (effects) => {
    const game = trees(effects, CODE.morning);
    expect([stat(game, CODE.woodyEnd, "threat"), stat(game, "307028", "threat"), stat(game, "307029", "threat")]).toEqual([1, 1, 3]);
  });

  it("307065:A:1 Midday does not lower Threat, and Morning stops doing so when it flips at the end of the round", () => {
    const game = trees(EFFECTS, midday());
    expect(stat(game, CODE.woodyEnd, "threat")).toBe(2);
    expect(stat(endRound(trees(EFFECTS, CODE.morning)), CODE.woodyEnd, "threat")).toBe(2);
  });

  lineSpec("307065:A:2", "at the end of the round each player's Chicken resolves its Fowl for its controller, then the card flips, and Midday does not act at once", (effects) => {
    const game = endRound(table(effects, { seats: 2, staging: [CODE.morning], claimed: [{ code: CODE.mertle }], play: [{ code: CODE.edith, seat: 1 }], threat: [28, 28] }), prefer("dh2"));
    // Seat 0: Mertle deals 1 damage. Seat 1: Edith lowers threat by 1 in Morning; the refresh phase raises each threat by 1.
    expect([card(game, "dh2").damage, threat(game, 0), threat(game, 1), card(game, CODE.morning).face, card(game, CODE.morning).resources]).toEqual([1, 29, 28, "B", 0]);
  });

  lineSpec("307065:B:1", "Midday triggers Fowl and takes 1 token; at 3 tokens it leaves the game and Sunset joins the staging area", (effects) => {
    let game = table(effects, { staging: [midday(1)], setAside: [CODE.sunset], claimed: [{ code: CODE.edith }] });
    game = endRound(game);
    expect([card(game, CODE.morning).resources, zone(game, CODE.sunset), threat(game)]).toEqual([2, "setAside", 28]);
    game = endRound(game);
    // Sunset is added after the Fowl effects and does not act in the round it arrives.
    expect([zone(game, CODE.morning), zone(game, CODE.sunset), card(game, CODE.sunset).face === "B", card(game, CODE.sunset).resources, threat(game)]).toEqual(["removed", "staging", false, 0, 28]);
  });
});

describe("Sunset and Night 307066", () => {
  const dusk = (effects: readonly Effect[], time: unknown, setup: Setup = {}): Game => table(effects, { stage: CODE.woods, wolves: [CODE.hunter, CODE.great, CODE.pup], ...setup, staging: [time as never, ...(setup.staging ?? [])] });
  const round = (game: Game, ...answers: string[]): Game => endRound(game, prefer(...answers));

  lineSpec("307066:A:1", "each player chooses 3 threat or a Wolf, then 1 token; at 3 the tokens go and the card flips, and Night does not act at once", (effects) => {
    let game = dusk(effects, CODE.sunset, { seats: 2 });
    game = endRound(game, (state) => (state.window?.kind === "choose" ? (state.activeSeat === 0 ? "threat" : "wolf") : ""));
    expect([threat(game, 0), threat(game, 1), engaged(game, 1), card(game, CODE.sunset).resources]).toEqual([32, 29, [CODE.hunter], 1]);
  });

  lineSpec("307066:A:1", "with 2 tokens the third flips the card to Night", (effects) => {
    const game = round(dusk(effects, { code: CODE.sunset, resources: 2 }), "threat");
    expect([card(game, CODE.sunset).face, card(game, CODE.sunset).resources, zone(game, CODE.sunset), threat(game), engaged(game)]).toEqual(["B", 0, "staging", 32, []]);
  });

  lineSpec("307066:B:1", "Night: 2 threat, 2 damage for each Wolf already engaged with the player, then a Wolf is engaged", (effects) => {
    const game = round(strong(dusk(effects, night, { seats: 2, engaged: [{ code: CODE.scout, seat: 0 }, { code: CODE.fox, seat: 0 }], staging: [CODE.defender] })), "dh2", "dh3");
    // The refresh phase has passed the token, so the second player is first by the end of the round.
    expect([threat(game, 0), threat(game, 1), card(game, "dh1").damage, card(game, "dh2").damage, card(game, "dh3").damage, engaged(game, 0).filter((code) => code !== CODE.scout && code !== CODE.fox), engaged(game, 1)]).toEqual([31, 31, 0, 2, 0, [CODE.great], [CODE.hunter]]);
  });

  lineSpec("307066:B:1", "Night counts Packleader, considered engaged with the first player, among the Wolf enemies", (effects) => {
    // Stage 3B's own end-of-round effect meets Night's: the first player has Night's resolve first.
    const game = endRound(strong(dusk(effects, night, { stage: CODE.camp, staging: [CODE.pack] })), prefer(CODE.sunset, "dh2"));
    expect([card(game, "dh2").damage, threat(game)]).toEqual([2, 31]);
  });

  it("307066:B:1 a player eliminated by the threat raise takes no damage and engages no Wolf, and the next player still resolves all three", () => {
    const game = round(strong(dusk(EFFECTS, night, { seats: 2, threat: [48, 28], engaged: [{ code: CODE.scout, seat: 1 }] })), "dh3");
    expect([game.state.seats[0].eliminated, game.state.seats[1].eliminated === true, threat(game, 1), card(game, "dh3").damage, engaged(game, 1).length, game.state.lost ?? false]).toEqual([true, false, 31, 2, 2, false]);
  });

  it("307066:A:1 a player eliminated by the threat raise leaves the other to choose", () => {
    const game = endRound(dusk(EFFECTS, CODE.sunset, { seats: 2, threat: [47, 28] }), prefer("threat"));
    expect([game.state.seats[0].eliminated, threat(game, 1), card(game, CODE.sunset).resources]).toEqual([true, 32, 1]);
  });
});

