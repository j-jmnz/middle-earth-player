import { describe, expect, it } from "vitest";

import { pursuitStart, pursuitWorld } from "../../../../test/scenarios/the-brandywine-pursuit/game.ts";
import { sendUnledgered } from "../../../../test/harness/player-table.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { engagedCodes, idOf, legalIntents, opened, send, tableFromLayout, zoneOf } from "../../../../test/harness/scene-kit.ts";
import { expectOk } from "../../../rules/core/test-fixture.ts";
import { reduce, startScenario } from "../../../rules/engine/reduce.ts";
import { AGILE, BEAVER, BRAWNY, CURRENT, DAWN, DETOUR, DROGO, FALLS, FORD, GORGE, LEGOLAS, RAPIDS, ROCKS, ROPES, SHORES, STAGE1, STAGE2, STAGE3, SWAMP, SWANS, TORCH, TUMULT, WATERFALLS, WHITE, activeCode, card, damageOn, enemiesAttack, has, inZone, lineShows, make, nextRound, on, quest, raft, reveal, strike, tokens, type Script } from "./audit-kit.ts";

// Audit of the printed lines of the stages of The Brandywine Pursuit (310108 to 310110) and Sarn Ford (310087), from data/printed/fell-summer.json and docs/scenarios/fell-summer/the-brandywine-pursuit.md.

type Extra = Parameters<typeof make>[0];
type Records = Parameters<typeof make>[1];
const BLANKS = Array<string>(10).fill("treachery");
const RIVERS = [WATERFALLS, DETOUR, RAPIDS, GORGE, SWAMP, TUMULT, FALLS, WHITE];
/** `count` River locations already explored, none of them one a table still uses. */
const explored = (count: number) => [SHORES, WATERFALLS, DETOUR, RAPIDS, GORGE, SWAMP].slice(0, count);
const stageCode = (made: { state: { questStage: string | null; cards: Record<string, { code: string }> } }) => made.state.cards[made.state.questStage!]!.code;

/** The quest explores the active White Water (4 of 5 progress). */
const exploring = (effects: Records, layout: Extra = {}) => make({ play: [raft(15)], active: { code: WHITE, progress: 4 }, piles: { riverDeck: [TUMULT] }, deck: BLANKS, ...layout }, effects);
const go = (made: ReturnType<typeof make>, script: Script = {}) => quest(made, ["dh1", "dh2"], { answers: ["willpower", "willpower"], ...script });

describe("310108 Down the Brandywine", () => {
  lineShows("310108:A:1", "Setup: a Raft of 15 for each player, Drogo to the first, Girdley Island Shores active, the River deck, 1 Brigand a player", async (effects) => {
    const { ctx } = await pursuitWorld();
    for (const seats of [1, 2] as const) {
      const used = { ...ctx, effects };
      let state = expectOk(reduce(startScenario(pursuitStart(seats, 7, "Normal"), used), { type: "Keep" }, used)).state;
      if (seats === 2) state = expectOk(reduce(state, { type: "Keep" }, used)).state;
      for (let seat = 0; seat < seats; seat += 1) expect(tokens(state, seat)).toBe(15);
      expect([card(state, DROGO).controller, card(state, DROGO).face, card(state, DROGO).zone]).toEqual([0, "up", "play"]);
      expect(card(state, FORD).zone).toBe("setAside");
      expect(activeCode(state)).toBe(SHORES);
      expect([...state.piles!.riverDeck!].map((id) => state.cards[id]!.code).sort()).toEqual(RIVERS);
      const brigands = Object.values(state.cards).filter((c) => c.zone === "staging" || c.zone === "engaged");
      expect(brigands.filter((c) => ctx.cards.get(c.code)!.traits.includes("Brigand"))).toHaveLength(seats);
    }
  });

  lineSpec("310108:B:1", "after the active location is explored the top River card is revealed and travelled to", (effects) => {
    const after = go(exploring(effects));
    expect([activeCode(after.state), zoneOf(after.state, WHITE)]).toEqual([TUMULT, "victory"]);
    expect(card(after.state, TUMULT).progress).toBe(0);
  });

  it("310108:B:1 with the River deck empty its discard pile is shuffled back; with both empty nothing comes", () => {
    // The River deck was dealt and has run out.
    const emptied = (discard: readonly string[]) => {
      const made = exploring(undefined, { piles: { riverDeck: [], riverDiscard: [...discard] } });
      return { ...made, state: { ...made.state, piles: { ...made.state.piles, riverDeck: [] } } };
    };
    const back = go(emptied([GORGE]), { answers: ["exhaust"] });
    expect(activeCode(back.state)).toBe(GORGE);
    const none = go(emptied([]));
    expect([activeCode(none.state), none.state.lost]).toEqual([undefined, false]);
  });

  it("310108:B:1 explored by a player card in the middle of an attack: the River card comes up then", () => {
    // Legolas: after he participates in an attack that destroys an enemy, 2 progress on the current quest.
    const made = make({ phase: "PlayerAttacks", play: [raft(15), "ally"], heroes: [LEGOLAS], engaged: [{ code: "f0", seat: 0, damage: 2 }], active: { code: WHITE, progress: 4 }, piles: { riverDeck: [FALLS] }, deck: BLANKS });
    const after = strike(made, "f0", [LEGOLAS, "dh1"], { use: [`${LEGOLAS}:response:1`], answers: ["ally"] });
    expect([activeCode(after.state), zoneOf(after.state, WHITE), zoneOf(after.state, "ally")]).toEqual([FALLS, "victory", "discard"]);
  });

  lineShows("310108:B:2", "at the end of the quest phase with nothing explored each player discards 1 card; a Brigand goes to staging", (effects) => {
    const made = make({ seats: 2, play: [raft(15, 0), raft(15, 1)], active: { code: WHITE, progress: 0 }, deck: ["treachery", "treachery", TORCH, "f0", "f3"] }, effects);
    const after = quest(made, []);
    expect([zoneOf(after.state, TORCH), zoneOf(after.state, "f0"), zoneOf(after.state, "f3")]).toEqual(["staging", "encounterDiscard", "encounterDeck"]);
  });

  it("310108:B:2 not when an active location was explored", () => {
    // One card is revealed by staging, one by Tumultuous Waters.
    const after = go(exploring(undefined, { deck: ["treachery", "treachery", TORCH] }));
    expect(zoneOf(after.state, TORCH)).toBe("encounterDeck");
  });

  lineSpec("310108:B:3", "not defeated with 2 locations in the victory display, whatever the progress; with 3 it is", (effects) => {
    const two = go(exploring(effects, { victory: [SHORES] }));
    expect([stageCode(two), inZone(two.state, "victory")]).toEqual([STAGE1, [SHORES, WHITE].sort()]);
    const three = go(exploring(effects, { victory: [SHORES, DETOUR] }), { answers: ["willpower", "willpower", "310085", "310085"] });
    expect(stageCode(three)).toBe(STAGE2);
    // The next River location came up before the stage turned.
    expect(activeCode(three.state)).toBe(TUMULT);
  });
});

/** The stage 1 table one exploration from stage 2. */
const toStage2 = (effects: Records, layout: Extra = {}) => exploring(effects, { victory: explored(2), ...layout });

describe("310109 We Must Keep Moving", () => {
  lineShows("310109:A:1", "When Revealed: 2 tokens shared among the Rafts, the discard pile back into the deck, 1 Brigand a player", (effects) => {
    const made = toStage2(effects, { seats: 2, play: [raft(9, 0), raft(5, 1)], discard: [BRAWNY, AGILE], deck: ["treachery", "treachery"] });
    const at = go(made, { pick: (state) => (state.window?.kind === "choose" ? state.window.options.at(-1)! : "") });
    expect(stageCode(at)).toBe(STAGE2);
    expect(tokens(at.state, 0) + tokens(at.state, 1)).toBe(16);
    const brigands = [BRAWNY, AGILE].map((code) => zoneOf(at.state, code));
    expect(brigands).toEqual(["staging", "staging"]);
    expect(at.state.encounterDiscard.map((id) => at.state.cards[id]!.code)).not.toContain(BRAWNY);
  });

  lineShows("310109:B:1", "after the active location is explored the next River card comes up", (effects) => {
    const after = go(exploring(effects, { stage: STAGE2, victory: explored(3) }));
    expect(activeCode(after.state)).toBe(TUMULT);
  });

  lineShows("310109:B:2", "at the end of a quest phase with nothing explored each player discards 1 card", (effects) => {
    const made = make({ stage: STAGE2, victory: explored(3), seats: 2, play: [raft(15, 0), raft(15, 1)], active: { code: WHITE, progress: 0 }, deck: ["treachery", "treachery", "f0", TORCH, "f3"] }, effects);
    const after = quest(made, []);
    expect([zoneOf(after.state, TORCH), zoneOf(after.state, "f0"), zoneOf(after.state, "f3")]).toEqual(["staging", "encounterDiscard", "encounterDeck"]);
  });

  lineShows("310109:B:3", "not defeated with 5 locations in the victory display; with 6 it is", (effects) => {
    const five = go(exploring(effects, { stage: STAGE2, victory: explored(4), setAside: [FORD] }));
    expect(stageCode(five)).toBe(STAGE2);
    const six = go(exploring(effects, { stage: STAGE2, victory: explored(5), setAside: [FORD], deck: ["treachery", "treachery", TORCH, BRAWNY, AGILE] }));
    expect(stageCode(six)).toBe(STAGE3);
  });
});

const BRIGANDS = [TORCH, BRAWNY, AGILE, TORCH, BRAWNY, AGILE, TORCH, BRAWNY, AGILE];
/** A stage 2 table with everything Sarn Ford clears, one exploration from stage 3. */
const toStage3 = (effects: Records, layout: Extra = {}) =>
  exploring(effects, {
    stage: STAGE2,
    victory: explored(5),
    setAside: [FORD],
    play: [raft(15), DROGO, "ally"],
    piles: { riverDeck: [TUMULT, GORGE] },
    staging: [ROPES, "310090", "310101"],
    engaged: [TORCH, AGILE, "310100"],
    deck: ["treachery", "treachery", BRAWNY, "treachery", "treachery"],
    discard: [TORCH, BRAWNY, AGILE, TORCH, BRAWNY, AGILE, ROCKS],
    ...layout,
  });

describe("310110:A:1 Battle at Sarn Ford", () => {
  lineSpec("310110:A:1", "the phase ends, the table is cleared, Sarn Ford is active, 3 Brigands engage the player, 1 damage for each Brigand that was engaged", (effects) => {
    const at = go(toStage3(effects), { answers: ["willpower", "willpower", "ally", "dh1"] });
    const state = at.state;
    expect(stageCode(at)).toBe(STAGE3);
    expect(state.phase).not.toBe("Quest");
    expect(tokens(state)).toBe(-1);
    for (const code of [ROPES, DETOUR, "310100", "310101", TUMULT]) expect([code, inZone(state, "staging").includes(code), engagedCodes(state).includes(code)]).toEqual([code, false, false]);
    expect(card(state, DROGO).zone).toBe("play");
    // A River location that left play unexplored goes to the River discard pile (alep.river-deck).
    expect(zoneOf(state, TUMULT)).toBe("riverDiscard");
    expect(activeCode(state)).toBe(FORD);
    expect(engagedCodes(state)).toHaveLength(3);
    expect([damageOn(state, "ally") + damageOn(state, "dh1") + damageOn(state, "dh2") + damageOn(state, DROGO)]).toEqual([2]);
    expect(state.cards[idOf(state, "ally")]!.exhausted).toBe(false);
  });

  it("310110:A:1 two players: 3 Brigands each, each assigns for their own, none left engaged from before", () => {
    const made = toStage3(undefined, { seats: 2, play: [raft(15, 0), raft(15, 1)], staging: [], engaged: [{ code: TORCH, seat: 1 }], discard: BRIGANDS, deck: ["treachery", "treachery", "treachery"] });
    const at = go(made, { answers: ["willpower", "willpower", "dh3"] });
    expect([engagedCodes(at.state, 0).length, engagedCodes(at.state, 1).length]).toEqual([3, 3]);
    expect([damageOn(at.state, "dh1") + damageOn(at.state, "dh2"), damageOn(at.state, "dh3")]).toEqual([0, 1]);
  });

  it("310110:A:1 with fewer than 3 Brigands a player, those there are go round one at a time", () => {
    const made = toStage3(undefined, { seats: 2, play: [raft(15, 0), raft(15, 1)], staging: [], engaged: [], discard: [TORCH, BRAWNY, AGILE], deck: ["treachery", "treachery", "treachery"] });
    const at = go(made);
    expect([engagedCodes(at.state, 0).length, engagedCodes(at.state, 1).length]).toEqual([2, 1]);
  });

  it("310110:A:1 in the combat phase, by a player card: the phase ends at once, and the next attack is the Brigands' in the next round", () => {
    const made = make({ stage: STAGE2, victory: explored(5), setAside: [FORD], phase: "PlayerAttacks", play: [raft(15)], heroes: [LEGOLAS], engaged: [{ code: "f0", seat: 0, damage: 2 }], active: { code: WHITE, progress: 4 }, piles: { riverDeck: [TUMULT] }, deck: [TORCH, TORCH, TORCH, ...BLANKS] });
    const target = made.state.seats[0]!.engaged[0]!;
    const sent = send(opened(made), { type: "DeclareAttackers", enemyId: target, attackerIds: [LEGOLAS, "dh1"].map((code) => idOf(made.state, code)) }, made.ctx);
    // In play until the players choose again after Sarn Ford came: the same round offers no attack.
    const after = on(made, sent, (state) => stageCode({ state }) === STAGE3 && state.stack.length === 0 && state.window != null, { use: [`${LEGOLAS}:response:1`] });
    expect(stageCode(after)).toBe(STAGE3);
    expect([after.state.round, after.state.window?.kind]).not.toEqual([made.state.round, "playerAttack"]);
    expect(after.steps.filter((step) => step.kind === "attack" && step.side === "player")).toHaveLength(1);
  });

  it("310110:A:1 by an Action in the planning window or the quest's: the phase ends at once, nobody plays a card or commits in it", () => {
    for (const phase of ["Planning", "Quest"] as const) {
      // Asfaloth (04110, a pack with no ledger) puts the fifth progress on the active White Water, the sixth location.
      const made = make({ stage: STAGE2, victory: explored(5), setAside: [FORD], phase, play: [raft(15)], heroes: [LEGOLAS], attached: [{ code: "04110", to: LEGOLAS }], hand: ["ally"], active: { code: WHITE, progress: 4 }, piles: { riverDeck: [TUMULT] }, deck: [TORCH, TORCH, TORCH, ...BLANKS] });
      const start = opened(made);
      const horse = legalIntents(start.state, made.ctx).find((intent) => intent.type === "Trigger" && intent.effectId.startsWith("04110"));
      if (horse?.type !== "Trigger") throw new Error("Asfaloth is not offered");
      const after = on(made, sendUnledgered(start, horse, made.ctx), (state) => stageCode({ state }) === STAGE3 && state.stack.length === 0 && state.window != null && state.window.kind !== "choose");
      expect([phase, stageCode(after), after.state.round, after.state.phase === phase]).toEqual([phase, STAGE3, made.state.round, false]);
      expect(legalIntents(after.state, made.ctx).filter((intent) => intent.type === "Commit" || intent.type === "PlayCard")).toEqual([]);
    }
  });
});

/** Sarn Ford as stage 3 leaves it, at the end of a combat phase. */
const ford = (effects: Records, layout: Extra = {}) => make({ stage: STAGE3, active: FORD, phase: "PlayerAttacks", engaged: [TORCH], deck: BLANKS, deckOf: Array<string>(5).fill("filler"), ...layout }, effects);
const toNext = (made: ReturnType<typeof make>, script: Script = {}) => nextRound(made, opened(made), script);

describe("310110:B the battle", () => {
  lineSpec("310110:B:1", "no resource, planning, quest or travel phase: no card, no resource, no commit", (effects) => {
    const made = ford(effects, { staging: ["place"] });
    const seen: string[] = [];
    const after = on(made, opened(made), (state) => {
      seen.push(state.phase);
      return state.round > made.state.round && state.phase === "Combat";
    });
    expect([...new Set(seen)].filter((phase) => ["Resource", "Planning", "Quest", "Travel"].includes(phase))).toEqual([]);
    expect([card(after.state, "dh1").resources, after.state.seats[0]!.hand.length]).toEqual([0, 0]);
    expect(activeCode(after.state)).toBe(FORD);
  });

  lineShows("310110:B:2", "an empty encounter deck is filled from its discard pile in the combat phase too", (effects) => {
    const made = make({ stage: STAGE3, active: FORD, phase: "Encounter", engaged: ["f0"], deck: [], discard: ["treachery"] }, effects);
    const after = on(made, send(opened(made), { type: "DeclineEngage" }, made.ctx), (state) => state.window?.kind === "defense");
    expect(zoneOf(after.state, "treachery")).not.toBe("encounterDiscard");
    const off = make({ stage: STAGE2, phase: "Encounter", play: [raft(15)], engaged: ["f0"], deck: [], discard: ["treachery"] }, effects);
    const stays = on(off, send(opened(off), { type: "DeclineEngage" }, off.ctx), (state) => state.window?.kind === "defense");
    expect(zoneOf(stays.state, "treachery")).toBe("encounterDiscard");
  });

  lineShows("310110:B:3", "the last enemy destroyed: the players win", (effects) => {
    const made = ford(effects, { engaged: [{ code: TORCH, seat: 0, damage: 3 }] });
    const after = strike(made, TORCH, ["dh1", "dh2"]);
    expect([after.state.stageCleared, after.state.lost]).toEqual([true, false]);
  });

  it("310110:B:3 an enemy in the staging area or engaged with the other player keeps the game going", () => {
    for (const layout of [{ engaged: [{ code: TORCH, seat: 0, damage: 3 }], staging: ["f0"] }, { seats: 2 as const, engaged: [{ code: TORCH, seat: 0, damage: 3 }, { code: "f0", seat: 1 }] }]) {
      const made = ford(undefined, layout);
      const after = strike(made, TORCH, ["dh1", "dh2"]);
      expect([after.state.stageCleared, zoneOf(after.state, TORCH)]).toEqual([false, "encounterDiscard"]);
    }
  });
});

const [ARAGORN] = ["01001"];

/** A Torch Wielder attacks with a shadow card, and the player holds Dawn Take You All with a Leadership hero to pay it. */
const dawn = (effects: Records, active: string) => {
  const made = tableFromLayout("the-brandywine-pursuit", { stage: STAGE3, active, phase: "Encounter", engaged: [TORCH], deck: [ROCKS, "treachery"], heroes: [{ code: ARAGORN, resources: 5, seat: 0 }], hand: [DAWN] }, { effects, extra: [ARAGORN, DAWN] });
  const at = on(made, send(opened(made), { type: "DeclineEngage" }, made.ctx), (state) => has(state, "PlayCard", DAWN, made) || state.window?.kind === "defense");
  if (!has(at.state, "PlayCard", DAWN, made)) return false;
  const played = send(at, { type: "PlayCard", cardId: idOf(at.state, DAWN), payments: [{ heroId: idOf(at.state, ARAGORN), amount: 2 }] }, made.ctx);
  const done = on(made, played, (state) => state.window?.kind !== "choose" && state.stack.length === 0);
  return zoneOf(done.state, ROCKS) === "encounterDiscard";
};

describe("310087 Sarn Ford", () => {
  lineShows("310087:A:1", "a player card cannot discard a shadow card", (effects) => {
    expect(dawn(effects, FORD)).toBe(false);
    expect(dawn(effects, "place")).toBe(true);
  });

  const heroDamage = (state: ReturnType<typeof make>["state"]) => ["dh1", "dh2"].map((code) => damageOn(state, code));

  lineSpec("310087:A:2", "Submerged Rocks: 2 damage on one hero instead of the tokens", (effects) => {
    const made = ford(effects);
    const after = reveal(made, ROCKS, { answers: ["raft", "dh2"] });
    expect(heroDamage(after.state)).toEqual([0, 2]);
  });

  lineShows("310087:A:2", "Torch Wielder's end of round token is 1 damage on a hero of the engaged player", (effects) => {
    const made = ford(effects, { seats: 2, engaged: [{ code: TORCH, seat: 1 }] });
    const after = toNext(made);
    expect([heroDamage(after.state), damageOn(after.state, "dh3")]).toEqual([[0, 0], 1]);
  });

  lineShows("310087:A:2", "Zealous Beaver's canceled damage becomes the same damage on a hero of choice", (effects) => {
    const made = ford(effects, { phase: "Encounter", engaged: [BEAVER] });
    const after = enemiesAttack(made, { answers: ["dh2"] });
    expect(heroDamage(after.state)).toEqual([0, 1]);
  });

  lineShows("310087:A:2", "Brawny Outlaw's excess damage becomes damage on a hero", (effects) => {
    // Attack 5 on the ally's Defense 1: 2 excess.
    const made = ford(effects, { phase: "Encounter", engaged: [BRAWNY], play: ["ally"] });
    const after = enemiesAttack(made, { defend: ["ally"], answers: ["dh2"] });
    expect(heroDamage(after.state)).toEqual([0, 2]);
  });

  lineShows("310087:A:2", "Strong Current and Enraged Swans shadows: damage on a hero", (effects) => {
    const current = ford(effects, { phase: "Encounter", deck: [CURRENT, ...BLANKS] });
    // Sarn Ford: Threat 4. The Torch Wielder's 2 Attack against no defender is 2 damage on dh1.
    const after = enemiesAttack(current, { answers: ["raft", "dh2"] });
    expect(heroDamage(after.state)).toEqual([2, 4]);
    // Undefended (2 damage on dh1), then both heroes attack: 2 damage on the Torch Wielder, so 2 on the hero the player names.
    const swans = ford(effects, { phase: "Encounter", deck: [SWANS, ...BLANKS] });
    const hit = enemiesAttack(swans);
    const done = strike(swans, TORCH, ["dh1", "dh2"], { answers: ["dh2"] }, hit);
    expect(heroDamage(done.state)).toEqual([2, 2]);
  });
});

