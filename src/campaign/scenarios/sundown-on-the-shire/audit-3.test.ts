import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { act, at, battle, card, codes, CODE, engaged, go, id, midday, night, prefer, reveal, table, threat, wolfDeck, zone, type Game, type Pick, type Setup } from "./audit-kit.ts";

// Sundown on the Shire tested from its printed lines (docs/agents/card-audit.md): the scenario's treacheries and Sly Fox. Readings: docs/scenarios/fell-summer/sundown-on-the-shire.md.

const SELF_PRESERVATION = "01072";
const STEWARD = "01027";
const BLADE = "01039";
const at2B = (effects: readonly Effect[], time: unknown, setup: Setup = {}): Game => table(effects, { stage: CODE.woods, wolves: [CODE.hunter, CODE.great, CODE.scout], ...setup, staging: [time as never, ...(setup.staging ?? [])] });
/** An enemy engaged with the first player attacks with `shadow` dealt to it; dh1 (or `defender`) takes it. */
function attack(effects: readonly Effect[], shadow: string, setup: Setup = {}, options: { time?: unknown; defender?: string; undefended?: boolean; pick?: Pick; enemy?: string } = {}): Game {
  let game = table(effects, { stage: CODE.woods, engaged: [{ code: options.enemy ?? CODE.scout, seat: 0 }], deck: [shadow, "f0", "f0"], ...setup, staging: [(options.time ?? CODE.morning) as never, ...(setup.staging ?? [])] });
  game = battle(at(game, "Encounter"), (state) => state.window?.kind === "defense");
  game = act(game, options.undefended ? { type: "Undefended", heroId: id(game.state, "dh1") } : { type: "DeclareDefender", defenderId: id(game.state, options.defender ?? "dh1") });
  return go(game, (state) => state.pendingAttack == null && state.window?.kind !== "choose", options.pick);
}

describe("'Short' Conversation 307074", () => {
  lineSpec("307074:A:1", "in Morning it flips the card to Midday after the Fowl effects, with no surge", (effects) => {
    const game = reveal(at2B(effects, CODE.morning, { claimed: [{ code: CODE.edith }] }), CODE.talk);
    expect([card(game, CODE.morning).face, threat(game), zone(game, CODE.talk), game.state.encounterDeck.length]).toEqual(["B", 27, "encounterDiscard", 6]);
  });

  lineSpec("307074:A:1", "in Midday with 2 tokens it brings Sunset", (effects) => {
    const game = reveal(at2B(effects, midday(2), { setAside: [CODE.sunset] }), CODE.talk);
    expect([zone(game, CODE.morning), zone(game, CODE.sunset)]).toEqual(["removed", "staging"]);
  });

  lineSpec("307074:A:1", "in Sunset with 2 tokens it flips to Night and gives neither surge nor victory", (effects) => {
    const game = reveal(at2B(effects, { code: CODE.sunset, resources: 2 }, { deck: ["f0", "f0"] }), CODE.talk, prefer("threat"));
    expect([card(game, CODE.sunset).face, threat(game), zone(game, CODE.talk) === "victory", game.state.encounterDeck.length]).toEqual(["B", 31, false, 2]);
  });

  lineSpec("307074:A:1", "in Night it gains surge and goes to the victory display", (effects) => {
    const game = reveal(at2B(effects, night, { deck: ["f0", "f3"] }), CODE.talk);
    expect([zone(game, CODE.talk), threat(game), codes(game, "staging").filter((code) => code === "f0").length]).toEqual(["victory", 28, 1]);
  });
});

describe("Sundown on the Shire 307075", () => {
  lineSpec("307075:A:1", "the reveal and every other encounter reveal of the quest phase comes from the Wolf deck, and the next round is from the encounter deck again", (effects) => {
    let game = at2B(effects, CODE.morning, { seats: 2, deck: [CODE.sundown, "f0", "f0", "f0"], wolves: [CODE.hunter, CODE.great, CODE.scout] });
    game = go(game, (state) => state.window?.kind === "travel" || state.phase === "Encounter");
    const wolves = codes(game, "staging").filter((code) => [CODE.hunter, CODE.great, CODE.scout].includes(code as never));
    // Its own Wolf card, and the second player's card of the staging step.
    expect([wolves.sort(), wolfDeck(game), codes(game, "staging").includes("f0")]).toEqual([[CODE.hunter, CODE.great], [CODE.scout], false]);
    game = go(game, (state) => state.round === 1 && state.phase === "Quest" && state.window != null, prefer());
    game = go(game, (state) => state.window?.kind === "travel" || state.phase === "Encounter");
    expect(wolfDeck(game)).toEqual([CODE.scout]);
  });

  lineSpec("307075:A:1", "in Sunset it surges, and the surged card comes from the Wolf deck too", (effects) => {
    const game = reveal(at2B(effects, CODE.sunset), CODE.sundown);
    expect([wolfDeck(game), codes(game, "staging").includes(CODE.great)]).toEqual([[CODE.scout], true]);
  });

  lineSpec("307075:A:1", "in Night it surges too", (effects) => {
    const game = reveal(at2B(effects, night), CODE.sundown);
    expect(wolfDeck(game)).toEqual([CODE.scout]);
  });

  it("307075:A:1 in Midday it does not surge", () => {
    const game = reveal(at2B(EFFECTS, midday()), CODE.sundown);
    expect(wolfDeck(game)).toEqual([CODE.great, CODE.scout]);
  });
});

describe("It Ate What? 307076", () => {
  const worn = (effects: readonly Effect[], to: Record<string, string>, setup: Setup = {}): Game => at2B(effects, CODE.morning, { attached: Object.entries(to).map(([code, host]) => ({ code, to: host })), extra: Object.keys(to), ...setup });
  const inPlay = (game: Game, ...wanted: string[]) => wanted.filter((code) => card(game, code).host != null && zone(game, code) === "play");

  lineSpec("307076:A:1", "the highest printed cost attachment is the one that goes", (effects) => {
    const game = reveal(worn(effects, { [SELF_PRESERVATION]: "dh1", [STEWARD]: "dh2", [BLADE]: "dh1" }), CODE.ate, prefer("costliest"));
    expect(inPlay(game, SELF_PRESERVATION, STEWARD, BLADE)).toEqual([STEWARD, BLADE]);
  });

  lineSpec("307076:A:1", "or any 2 attachments, each player for their own", (effects) => {
    const game = reveal(worn(effects, { [SELF_PRESERVATION]: "dh1", [STEWARD]: "dh2", [BLADE]: "dh1" }, { seats: 2 }), CODE.ate, prefer("two", STEWARD, BLADE));
    expect(inPlay(game, SELF_PRESERVATION, STEWARD, BLADE)).toEqual([SELF_PRESERVATION]);
  });

  lineSpec("307076:A:1", "Duchess is an attachment and can be given, and leaving play loses the game on stage 2B", (effects) => {
    const game = reveal(at2B(effects, CODE.morning, { claimed: [{ code: CODE.duchess, by: "dh2" }] }), CODE.ate);
    expect(game.state.lost ?? false).toBe(true);
  });

  lineSpec("307076:A:2", "the shadow discards an attachment from the defending character, not another", (effects) => {
    const game = attack(effects, CODE.ate, { attached: [{ code: STEWARD, to: "dh2" }, { code: BLADE, to: "dh1" }], extra: [STEWARD, BLADE] });
    expect(inPlay(game, STEWARD, BLADE)).toEqual([STEWARD]);
  });

  it("307076:A:2 a defender with no attachment loses nothing", () => {
    const game = attack(EFFECTS, CODE.ate, { attached: [{ code: STEWARD, to: "dh2" }], extra: [STEWARD] });
    expect(inPlay(game, STEWARD)).toEqual([STEWARD]);
  });

  lineSpec("307076:A:2", "undefended, the highest printed cost attachment you control goes", (effects) => {
    const game = attack(effects, CODE.ate, { attached: [{ code: STEWARD, to: "dh2" }, { code: SELF_PRESERVATION, to: "dh2" }], extra: [STEWARD, SELF_PRESERVATION] }, { undefended: true });
    expect(inPlay(game, STEWARD, SELF_PRESERVATION)).toEqual([STEWARD]);
  });

  lineSpec("307076:A:2", "in Night the highest printed cost goes instead of the defender's own", (effects) => {
    const game = attack(effects, CODE.ate, { attached: [{ code: SELF_PRESERVATION, to: "dh2" }, { code: BLADE, to: "dh1" }], extra: [SELF_PRESERVATION, BLADE] }, { time: night });
    expect(inPlay(game, SELF_PRESERVATION, BLADE)).toEqual([BLADE]);
  });
});

describe("Sly Fox 307077", () => {
  const fox = (effects: readonly Effect[], time: unknown, setup: Setup, ...answers: string[]): Game => reveal(at2B(effects, time, setup), CODE.fox, prefer(...answers));
  const hen = { claimed: [{ code: CODE.mertle }] };

  lineSpec("307077:A:1", "in Morning the first player exhausts a character, and the Chicken is unhurt", (effects) => {
    const game = fox(effects, CODE.morning, hen, "exhaust", "dh2");
    expect([card(game, "dh2").exhausted, card(game, CODE.mertle).damage, zone(game, CODE.fox)]).toEqual([true, 0, "staging"]);
  });

  lineSpec("307077:A:1", "or deals 1 damage to their Chicken", (effects) => {
    const game = fox(effects, midday(), hen, "damage");
    expect([card(game, "dh1").exhausted, card(game, CODE.mertle).damage]).toEqual([false, 1]);
  });

  lineSpec("307077:A:1", "it is the first player, the second seat here", (effects) => {
    const game = fox(effects, CODE.morning, { seats: 2, firstPlayer: 1, claimed: [{ code: CODE.mertle }], play: [{ code: CODE.biddy, seat: 1 }] }, "damage");
    expect([card(game, CODE.mertle).damage, card(game, CODE.biddy).damage]).toEqual([0, 1]);
  });

  for (const [name, time] of [["Sunset", CODE.sunset], ["Night", night]] as const) {
    lineSpec("307077:A:1", `in ${name} both happen and Sly Fox is discarded`, (effects) => {
      const game = fox(effects, time, hen, "both", "dh2");
      expect([card(game, "dh2").exhausted, card(game, CODE.mertle).damage, zone(game, CODE.fox)]).toEqual([true, 1, "encounterDiscard"]);
    });
  }

  lineSpec("307077:A:1", "in Sunset with every character exhausted the damage and the discard still happen", (effects) => {
    let base = at2B(effects, CODE.sunset, { claimed: [{ code: CODE.mertle }], exhaustedCards: ["dh1", "dh2", CODE.mertle] });
    base = reveal(base, CODE.fox, prefer("both"));
    expect([card(base, CODE.mertle).damage, zone(base, CODE.fox) === "staging"]).toEqual([1, false]);
  });

  lineSpec("307077:A:2", "the shadow in Sunset deals 1 damage to a Chicken of a chosen player", (effects) => {
    const game = attack(effects, CODE.fox, { seats: 2, claimed: [{ code: CODE.mertle }], play: [{ code: CODE.biddy, seat: 1 }] }, { time: CODE.sunset, pick: prefer(CODE.biddy) });
    expect([card(game, CODE.mertle).damage, card(game, CODE.biddy).damage]).toEqual([0, 1]);
  });

  it("307077:A:2 the shadow does nothing in Morning", () => {
    const game = attack(EFFECTS, CODE.fox, { claimed: [{ code: CODE.mertle }] });
    expect(card(game, CODE.mertle).damage).toBe(0);
  });
});

describe("Peck and Scratch 307078", () => {
  const peck = (effects: readonly Effect[], time: unknown, setup: Setup = {}): Game => reveal(at2B(effects, time, setup), CODE.peck);

  lineSpec("307078:A:1", "each player deals 2 damage to a character they control", (effects) => {
    const game = peck(effects, CODE.morning, { seats: 2 });
    expect([card(game, "dh1").damage + card(game, "dh2").damage, card(game, "dh3").damage]).toEqual([2, 2]);
  });

  lineSpec("307078:A:1", "3 damage in Sunset", (effects) => {
    expect(card(peck(effects, CODE.sunset), "dh1").damage).toBe(3);
  });

  lineSpec("307078:A:1", "3 damage in Night", (effects) => {
    expect(card(peck(effects, night), "dh1").damage).toBe(3);
  });

  lineSpec("307078:A:2", "the shadow deals the Chicken's Attack to the attacking enemy", (effects) => {
    const game = attack(effects, CODE.peck, { claimed: [{ code: CODE.mertle }] });
    expect(card(game, CODE.scout).damage).toBe(2);
  });

  lineSpec("307078:A:2", "an enemy the shadow destroys does no damage", (effects) => {
    // Scout Wolf with 1 hit point left, and Biddy's Attack of 1.
    const game = attack(effects, CODE.peck, { claimed: [{ code: CODE.biddy }], engaged: [{ code: CODE.scout, damage: 2 }] }, { undefended: true });
    expect([zone(game, CODE.scout) === "engaged", card(game, "dh1").damage]).toEqual([false, 0]);
  });

  it("307078:A:2 with no Chicken nothing is dealt", () => {
    expect(card(attack(EFFECTS, CODE.peck), CODE.scout).damage).toBe(0);
  });
});

describe("Fowl Attention 307079", () => {
  lineSpec("307079:A:1", "a Wolf engaged with the second player returns and attacks the first player with +2 Attack", (effects) => {
    let game = at2B(effects, CODE.morning, { seats: 2, engaged: [{ code: CODE.scout, seat: 1 }], wolves: [CODE.hunter] });
    game = { ...game, ctx: { ...game.ctx, cards: new Map(game.ctx.cards).set("dh1", { ...game.ctx.cards.get("dh1")!, health: 30 }) } };
    game = reveal(game, CODE.fowl);
    game = go(game, (state) => state.window?.kind === "defense");
    const seat = game.state.window?.kind === "defense" ? game.state.window.seat : null;
    game = act(game, { type: "Undefended", heroId: id(game.state, "dh1") });
    game = go(game, (state) => state.pendingAttack == null && state.window?.kind !== "choose");
    // Scout Wolf attacks for 3, +2.
    expect([seat, card(game, "dh1").damage, engaged(game, 1), codes(game, "staging").includes(CODE.scout), wolfDeck(game)]).toEqual([0, 5, [], true, [CODE.hunter]]);
  });

  lineSpec("307079:A:1", "with no Wolf engaged the top card of the Wolf deck is revealed", (effects) => {
    const game = reveal(at2B(effects, CODE.morning, { engaged: [{ code: CODE.fox, seat: 0 }] }), CODE.fowl);
    expect([codes(game, "staging").includes(CODE.hunter), engaged(game)]).toEqual([true, [CODE.fox]]);
  });

  lineSpec("307079:A:1", "Packleader, only considered engaged, is no choice: the Wolf deck card is revealed", (effects) => {
    const game = reveal(table(effects, { stage: CODE.camp, wolves: [CODE.hunter], staging: [CODE.morning, CODE.pack] }), CODE.fowl);
    expect([codes(game, "staging").includes(CODE.hunter), game.state.window?.kind === "defense"]).toEqual([true, false]);
  });

  for (const [name, time, bonus] of [["Morning", CODE.morning, 1], ["Sunset", CODE.sunset, 2], ["Night", night, 2]] as const) {
    lineSpec("307079:A:2", `the shadow gives +${bonus} Attack in ${name}`, (effects) => {
      // Scout Wolf attacks for 3; the hero's Defense is 2.
      expect(card(attack(effects, CODE.fowl, {}, { time }), "dh1").damage).toBe(1 + bonus);
    });
  }

  it("307079:A:2 the bonus ends with the attack", () => {
    const game = attack(EFFECTS, CODE.fowl);
    expect(game.state.modifiers.filter((one) => one.stat === "attack" && one.instanceId === id(game.state, CODE.scout))).toEqual([]);
  });
});
