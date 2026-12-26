import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { answering, drive, engagedCodes, fight, finish, idOf, legalIntents, legalTargets, opened, resolveRecords, send, statOf, tableFromLayout, zoneOf, type Layout, type LayoutTable, type Run } from "../../../../test/harness/scene-kit.ts";

// Audit of the printed lines of Secrets of the Old Forest (307080, 307081 and its stages 307103 to 307105), from data/printed/fell-summer.json and docs/scenarios/fell-summer/secrets-of-the-old-forest.md.
// The enemy type of 307081:A:1 is a mark on the printed card (not read from the record), so its tests cannot run again without the record.

const [POPLAR, WOODS, WILLOW_OLD, WITHY, SEA, PINES, OAKS, CHOKE, NAMELESS, SCION, TOM, SWAY] = ["307080", "307081", "307083", "307084", "307085", "307086", "307087", "307088", "307089", "307090", "307091", "307093"];
const [STAGE_1, STAGE_2, STAGE_3] = ["307103", "307104", "307105"];

const make = (layout: Layout, effects: readonly Effect[] = EFFECTS): LayoutTable => tableFromLayout("secrets-of-the-old-forest", { setAside: layout.active && JSON.stringify(layout.active).includes(POPLAR) ? [] : [POPLAR], ...layout, staging: [WOODS, ...(layout.staging ?? [])] }, { effects });

const card = (state: LayoutTable["state"], code: string) => state.cards[idOf(state, code)]!;

/** The players' attack of these characters on a card (engaged, or active and considered engaged), then on to the end of the attack. */
function strike(made: LayoutTable, enemy: string, attackers: readonly string[]): Run {
  const start = opened(made);
  const sent = send(start, { type: "DeclareAttackers", enemyId: idOf(start.state, enemy), attackerIds: attackers.map((code) => idOf(start.state, code)) }, made.ctx);
  return drive(made, sent, (state) => state.window?.kind === "playerAttack" || state.phase !== "Combat");
}

/** Takes Old Tom's "location" option when it is asked (with one option open it is not) and the card with the code `target`. */
const choosing = (target: string) => (state: LayoutTable["state"]): string => {
  if (state.window?.kind !== "choose") return "";
  return state.window.options.find((option) => option === "location" || state.cards[option]?.code === target) ?? state.window.options[0]!;
};

/** Old Tom Bombadil's When Revealed (no Surge), his 10 progress put on the location `target`. */
function tom(made: LayoutTable, state: LayoutTable["state"], target: string) {
  return resolveRecords(opened(made, state).state, made.ctx, TOM, "whenRevealed", undefined, choosing(target), false).state;
}

/** The combat phase from the encounter phase: each attack's seat and enemy, the defense left to the seat's first hero. */
function enemyAttacks(made: LayoutTable): { attacks: string[]; run: Run } {
  const attacks: string[] = [];
  let run = drive(made, opened(made), (state) => state.window?.kind === "defense" || state.round > 0);
  for (let guard = 0; guard < 40 && run.state.window?.kind === "defense"; guard += 1) {
    const { window, pendingAttack } = run.state;
    attacks.push(`${window.seat}:${run.state.cards[pendingAttack!.enemyId]!.code}`);
    run = send(run, { type: "Undefended", heroId: run.state.seats[window.seat]!.heroes[0]! }, made.ctx);
    run = drive(made, run, (state) => state.window?.kind === "defense" || state.round > 0 || state.phase === "Refresh");
  }
  return { attacks, run };
}

describe("307081 The Living Woods: locations that are also enemies", () => {
  it("307081:A:1 an engaged location attacks with Attack equal to its current Threat", () => {
    const effects = EFFECTS;
    const made = make({ phase: "Encounter", engaged: [WITHY], deck: [SWAY, SWAY] }, effects);
    const { attacks, run } = enemyAttacks(made);
    expect(attacks).toEqual([`0:${WITHY}`]);
    // Threat 4, the shadow of Swaying Without Wind +1, undefended.
    expect(card(run.state, "dh1").damage).toBe(5);
  });

  it("307081:A:1 damage on it is progress; Defense 0", () => {
    const effects = EFFECTS;
    const made = make({ phase: "PlayerAttacks", engaged: [WITHY] }, effects);
    const after = strike(made, WITHY, ["dh1"]).state;
    expect([card(after, WITHY).progress, card(after, WITHY).damage]).toEqual([2, 0]);
  });

  it("307081:A:1 full progress by damage explores it", () => {
    const effects = EFFECTS;
    const made = make({ phase: "PlayerAttacks", engaged: [{ code: OAKS, progress: 5 }] }, effects);
    const after = strike(made, OAKS, ["dh1", "dh2"]).state;
    expect(zoneOf(after, OAKS)).toBe("encounterDiscard");
    expect(engagedCodes(after)).toEqual([]);
  });

  it("307081:A:1 a player engages it from the staging area, where it is also still a location", () => {
    const effects = EFFECTS;
    const made = make({ phase: "Encounter", staging: [WITHY] }, effects);
    const start = opened(made);
    const after = send(start, { type: "Engage", enemyId: idOf(start.state, WITHY) }, made.ctx).state;
    expect(engagedCodes(after)).toEqual([WITHY]);
  });

  it("307081:A:1 an engaged location is no travel target and adds no Threat to the staging area", () => {
    const made = make({ phase: "Travel", engaged: [WITHY], staging: [SEA] });
    expect(legalTargets(made.state, { type: "Travel" }, made.ctx)).toEqual([idOf(made.state, SEA)]);
  });

  it("307081:A:1 an engagement check never takes it (cost 50)", () => {
    const made = make({ phase: "Encounter", staging: [WITHY], threat: [49, 28] });
    const after = drive(made, send(opened(made), { type: "DeclineEngage" }, made.ctx), (state) => state.phase === "Combat").state;
    expect(zoneOf(after, WITHY)).toBe("staging");
    const at = make({ phase: "Encounter", staging: [WITHY], threat: [50, 28] });
    const now = drive(at, send(opened(at), { type: "DeclineEngage" }, at.ctx), (state) => state.phase === "Combat").state;
    expect(engagedCodes(now)).toEqual([WITHY]);
  });

  const explore = (effects: readonly Effect[], layout: Layout) => {
    const made = make({ stage: STAGE_2, active: SEA, deck: [SWAY, PINES, OAKS], ...layout }, effects);
    return tom(made, made.state, SEA);
  };

  lineSpec("307081:A:2", "with 1 location left in staging, one player finds another; other cards are discarded", (effects) => {
    const after = explore(effects, { staging: [WITHY] });
    expect(zoneOf(after, PINES)).toBe("staging");
    expect(zoneOf(after, OAKS)).toBe("encounterDeck");
    expect(zoneOf(after, SWAY)).toBe("encounterDiscard");
  });

  it("307081:A:2 with 2 locations in staging and one player, nothing; an engaged location does not count", () => {
    expect(zoneOf(explore(EFFECTS, { staging: [WITHY, CHOKE] }), PINES)).toBe("encounterDeck");
    expect(zoneOf(explore(EFFECTS, { staging: [WITHY], engaged: [CHOKE] }), PINES)).toBe("staging");
  });

  it("307081:A:2 two players: 2 locations in staging call for one more, 3 do not", () => {
    expect(zoneOf(explore(EFFECTS, { seats: 2, staging: [WITHY, CHOKE] }), PINES)).toBe("staging");
    expect(zoneOf(explore(EFFECTS, { seats: 2, staging: [WITHY, CHOKE, NAMELESS] }), PINES)).toBe("encounterDeck");
  });

  it("307081:A:2 a location explored from the staging area or engaged is no active location: no search", () => {
    const made = make({ stage: STAGE_2, staging: [SEA], deck: [PINES] });
    expect(zoneOf(tom(made, made.state, SEA), PINES)).toBe("encounterDeck");
    const engaged = make({ phase: "PlayerAttacks", engaged: [{ code: OAKS, progress: 5 }], deck: [PINES] });
    expect(zoneOf(strike(engaged, OAKS, ["dh1", "dh2"]).state, PINES)).toBe("encounterDeck");
  });
});

const poplarCount = (state: LayoutTable["state"]): string[] => card(state, POPLAR).attachments.map((id) => state.cards[id]!.code).sort();
const underPoplar = (...codes: string[]) => codes.map((code) => ({ code, to: POPLAR, encounter: true as const }));

describe("307103 Searching for a Sign", () => {
  lineSpec("307103:A:1", "Setup: each of two players adds a non-unique location of a different title to staging", (effects) => {
    const made = make({ seats: 2, stage: STAGE_1, deck: [SWAY, WILLOW_OLD, PINES, PINES, OAKS] }, effects);
    const records = made.ctx.effects.filter((effect) => effect.cardCode === STAGE_1 && effect.timing === "setup");
    expect(records.length).toBeGreaterThan(0);
    const after = finish(resolveSetup(made), made.ctx, answering(PINES, PINES).pick).state;
    const staged = after.staging.map((id) => after.cards[id]!.code).sort();
    expect(staged).toEqual([WOODS, PINES, OAKS].sort());
    expect(zoneOf(after, WILLOW_OLD)).toBe("encounterDeck");
  });

  lineSpec("307103:B:1", "the players must travel to a location if able", (effects) => {
    const made = make({ stage: STAGE_1, phase: "Travel", staging: [SEA] }, effects);
    expect(legalIntents(made.state, made.ctx).map((intent) => intent.type)).not.toContain("DeclineTravel");
  });

  it("307103:B:2 two players: an explored location is attached once, whoever is first player", () => {
    const made = make({ seats: 2, firstPlayer: 1, stage: STAGE_1, active: SEA, staging: [WITHY, CHOKE, NAMELESS] });
    expect(poplarCount(tom(made, made.state, SEA))).toEqual([SEA]);
  });

  it("307103:B:1 with no location in staging that can be active, the players may decline", () => {
    const made = make({ stage: STAGE_1, phase: "Travel", engaged: [SEA] });
    expect(legalIntents(made.state, made.ctx).map((intent) => intent.type)).toContain("DeclineTravel");
  });

  lineSpec("307103:B:2", "an explored non-unique active location is attached to Grey Lady Poplar", (effects) => {
    const made = make({ stage: STAGE_1, active: SEA, staging: [WITHY, CHOKE] }, effects);
    const after = tom(made, made.state, SEA);
    expect(poplarCount(after)).toEqual([SEA]);
    expect(card(after, STAGE_1).zone).toBe("questStage");
  });

  it("307103:B:2 a unique location, and a location explored without being active, are not attached", () => {
    const unique = make({ stage: STAGE_1, active: WILLOW_OLD, staging: [WITHY, CHOKE] });
    expect(poplarCount(tom(unique, unique.state, WILLOW_OLD))).toEqual([]);
    const staged = make({ stage: STAGE_1, staging: [SEA, WITHY, CHOKE] });
    expect(poplarCount(tom(staged, staged.state, SEA))).toEqual([]);
  });

  lineSpec("307103:B:2", "the second attachment advances to stage 2A, its When Revealed resolving", (effects) => {
    const made = make({ stage: STAGE_1, active: SEA, staging: [WITHY, CHOKE], attached: underPoplar(PINES), deck: [NAMELESS, SWAY] }, effects);
    const after = tom(made, made.state, SEA);
    expect(poplarCount(after)).toEqual([SEA, PINES].sort());
    expect(card(after, STAGE_2).zone).toBe("questStage");
    // Stage 2A put a location into play engaged with the player.
    expect(engagedCodes(after)).toHaveLength(1);
  });
});

// The Setup records of the stage card, run as the game's Setup runs them.
function resolveSetup(made: LayoutTable): Run {
  return resolveRecords(made.state, made.ctx, STAGE_1, "setup", idOf(made.state, STAGE_1));
}

describe("307104 Into the Heart", () => {
  const advance = (effects: readonly Effect[], layout: Layout) => {
    const made = make({ stage: STAGE_1, active: SEA, staging: [WITHY, CHOKE], attached: underPoplar(PINES), ...layout }, effects);
    return { made, after: tom(made, made.state, SEA) };
  };

  lineSpec("307104:A:1", "each player with no location engaged discards until a non-unique one and engages it", (effects) => {
    const { after } = advance(effects, { seats: 2, staging: [WITHY, CHOKE, NAMELESS], engaged: [{ code: SCION, seat: 0 }], deck: [WILLOW_OLD, OAKS, OAKS], discard: [] });
    expect(engagedCodes(after, 0)).toEqual([SCION]);
    expect(engagedCodes(after, 1)).toHaveLength(1);
    expect(engagedCodes(after, 1)).not.toContain(WILLOW_OLD);
    // The discard pile went back into the deck.
    expect(after.encounterDiscard.map((id) => after.cards[id]!.code)).not.toContain(SEA);
  });

  lineSpec("307104:A:1", "advanced by a staging reveal, the quest phase ends: the quest is not resolved", (effects) => {
    const made = make({ stage: STAGE_1, active: SEA, staging: [WITHY, CHOKE], attached: underPoplar(PINES), deck: [TOM, NAMELESS, SCION, OAKS] }, effects);
    const start = opened(made);
    let run = send(start, { type: "Commit", cardIds: [idOf(start.state, "dh1"), idOf(start.state, "dh2")] }, made.ctx);
    run = drive(made, run, (state) => state.phase !== "Quest", choosing(SEA));
    expect(card(run.state, STAGE_2).zone).toBe("questStage");
    expect(run.steps.filter((step) => step.kind === "quest")).toEqual([]);
  });

  lineSpec("307104:B:1", "the active location is engaged with the first player: it attacks him, not the other", (effects) => {
    const made = make({ seats: 2, firstPlayer: 1, stage: STAGE_2, phase: "Encounter", active: SEA, deck: [SWAY, SWAY, SWAY] }, effects);
    const { attacks, run } = enemyAttacks(made);
    expect(attacks).toEqual([`1:${SEA}`]);
    expect(zoneOf(run.state, SEA)).toBe("activeLocation");
  });

  lineSpec("307104:B:1", "the first player attacks the active location and explores it: attached, then the search", (effects) => {
    const made = make({ stage: STAGE_2, phase: "PlayerAttacks", active: { code: SEA, progress: 3 }, staging: [WITHY, CHOKE] }, effects);
    const after = strike(made, SEA, ["dh1"]).state;
    expect(poplarCount(after)).toEqual([SEA]);
    expect(after.activeLocation).toBeNull();
  });

  lineSpec("307104:B:2", "the players must travel to a location if able", (effects) => {
    const made = make({ stage: STAGE_2, phase: "Travel", staging: [SEA] }, effects);
    expect(legalIntents(made.state, made.ctx).map((intent) => intent.type)).not.toContain("DeclineTravel");
  });

  lineSpec("307104:B:3", "the fourth attachment advances to stage 3; three do not", (effects) => {
    const three = make({ stage: STAGE_2, active: SEA, staging: [WITHY, CHOKE], attached: underPoplar(PINES, OAKS) }, effects);
    const short = tom(three, three.state, SEA);
    expect([poplarCount(short).length, card(short, STAGE_2).zone]).toEqual([3, "questStage"]);
    const four = make({ stage: STAGE_2, active: SEA, staging: [WITHY, CHOKE], attached: underPoplar(PINES, OAKS, SCION), deck: [NAMELESS] }, effects);
    const full = tom(four, four.state, SEA);
    expect(card(full, STAGE_3).zone).toBe("questStage");
    expect(zoneOf(full, POPLAR)).toBe("activeLocation");
  });
});

describe("307105 The Heart of the Forest", () => {
  lineSpec("307105:A:1", "Poplar becomes the active location with her attachments; the current one returns to staging", (effects) => {
    const made = make({ stage: STAGE_2, active: NAMELESS, engaged: [{ code: SEA, progress: 4 }], staging: [], attached: underPoplar(PINES, OAKS, SCION, CHOKE), deck: [WITHY], discard: [SWAY] }, effects);
    const revealed = resolveRecords(made.state, made.ctx, STAGE_3, "whenRevealed", undefined, undefined).state;
    expect(zoneOf(revealed, POPLAR)).toBe("activeLocation");
    expect(zoneOf(revealed, NAMELESS)).toBe("staging");
    expect(poplarCount(revealed)).toEqual([PINES, OAKS, SCION, CHOKE].sort());
    expect(zoneOf(revealed, SWAY)).toBe("encounterDeck");
  });

  lineSpec("307105:B:1", "Poplar attacks each player in turn, the first player first, one shadow card each", (effects) => {
    const made = make({ seats: 2, firstPlayer: 1, stage: STAGE_3, phase: "Encounter", active: POPLAR, deck: [SWAY, SWAY, NAMELESS] }, effects);
    const { attacks, run } = enemyAttacks(made);
    expect(attacks).toEqual([`1:${POPLAR}`, `0:${POPLAR}`]);
    // Attack 5 (her Threat) + 1, undefended.
    expect([card(run.state, "dh1").damage, card(run.state, "dh3").damage]).toEqual([6, 6]);
  });

  lineSpec("307105:B:2", "non-unique enemies engage at 30 threat and return to staging after combat", (effects) => {
    const made = make({ stage: STAGE_3, phase: "Encounter", active: POPLAR, staging: [SEA], threat: [30, 28] }, effects);
    const engaged = drive(made, send(opened(made), { type: "DeclineEngage" }, made.ctx), (state) => state.phase === "Combat").state;
    expect(engagedCodes(engaged)).toEqual([SEA]);
    const low = make({ stage: STAGE_3, phase: "Encounter", active: POPLAR, staging: [SEA], threat: [29, 28] }, effects);
    const stays = drive(low, send(opened(low), { type: "DeclineEngage" }, low.ctx), (state) => state.phase === "Combat").state;
    expect(zoneOf(stays, SEA)).toBe("staging");
    const after = enemyAttacks(made).run;
    const ended = drive(made, after, (state) => state.phase === "Refresh" || state.round > 0).state;
    expect(zoneOf(ended, SEA)).toBe("staging");
  });

  it("307105:B:2 the engaged location's engagement cost is 30, a unique one's stays 50", () => {
    const made = make({ stage: STAGE_3, active: POPLAR, engaged: [SEA, WILLOW_OLD] });
    const state = opened(made).state;
    expect([SEA, WILLOW_OLD].map((code) => statOf(state, made.ctx.cards, code, "engagementCost"))).toEqual([30, 50]);
  });

  it("307105:B:2 a unique location stays engaged after combat", () => {
    const made = make({ stage: STAGE_3, phase: "Encounter", active: POPLAR, engaged: [WILLOW_OLD] });
    const ended = drive(made, enemyAttacks(made).run, (state) => state.phase === "Refresh" || state.round > 0).state;
    expect(engagedCodes(ended)).toEqual([WILLOW_OLD]);
  });

  lineSpec("307105:B:3", "Poplar explored by the damage of two players' attacks wins the game", (effects) => {
    const made = make({ seats: 2, stage: STAGE_3, phase: "PlayerAttacks", active: { code: POPLAR, progress: 37 } }, effects);
    const first = strike(made, POPLAR, ["dh1", "dh2"]);
    expect(first.state.stageCleared).toBeTruthy();
  });

  lineSpec("307105:B:3", "Poplar explored by quest progress wins the game", (effects) => {
    const made = make({ stage: STAGE_3, active: { code: POPLAR, progress: 18 } }, effects);
    const start = opened(made);
    const sent = send(start, { type: "Commit", cardIds: [idOf(start.state, "dh1"), idOf(start.state, "dh2")] }, made.ctx);
    const run = drive(made, sent, (state) => state.phase !== "Quest");
    expect(run.state.stageCleared).toBeTruthy();
  });
});

describe("307080 Grey Lady Poplar", () => {
  lineSpec("307080:A:1", "X is 20 per player: 20 alone, 40 with two", (effects) => {
    const one = make({ stage: STAGE_3, active: POPLAR }, effects);
    expect(statOf(opened(one).state, one.ctx.cards, POPLAR, "questPoints")).toBe(20);
    const two = make({ seats: 2, stage: STAGE_3, active: POPLAR }, effects);
    expect(statOf(opened(two).state, two.ctx.cards, POPLAR, "questPoints")).toBe(40);
  });

  lineSpec("307080:A:2", "she attacks with the text of each attached Forest card, once for each copy", (effects) => {
    const made = make({ stage: STAGE_3, active: POPLAR, hand: ["filler", "filler", "filler"], attached: [...underPoplar(NAMELESS), ...underPoplar(NAMELESS)], deck: [WITHY] }, effects);
    const revealed = resolveRecords(opened(made).state, made.ctx, SWAY, "whenRevealed", undefined, undefined, false);
    const done = fight(made, revealed, (state) => state.pendingAttack == null && state.window?.kind !== "choose").state;
    expect(done.seats[0]!.hand).toHaveLength(1);
  });

  it("307080:A:2 she gains Withywindle Valley's text too, and no attached text raises threat without its card", () => {
    const made = make({ stage: STAGE_3, active: POPLAR, attached: underPoplar(WITHY), deck: [OAKS] });
    const revealed = resolveRecords(opened(made).state, made.ctx, SWAY, "whenRevealed", undefined, undefined, false);
    const done = fight(made, revealed, (state) => state.pendingAttack == null && state.window?.kind !== "choose").state;
    expect(done.seats[0]!.threat).toBe(29);
  });

  it("307080:A:2 Pines and Firs' text counts Poplar herself as a location engaged with the defender; Choking Brambles' hurts the defender", () => {
    const made = make({ stage: STAGE_3, active: POPLAR, attached: underPoplar(PINES, CHOKE), deck: [SCION] });
    const swaying = resolveRecords(opened(made).state, made.ctx, SWAY, "whenRevealed", undefined, undefined, false);
    const done = fight(made, swaying, (state) => state.pendingAttack == null && state.window?.kind !== "choose", { defender: "dh1" }).state;
    // Attack 5 + 1 against Defense 2, and 1 damage for declaring the defender.
    expect(card(done, "dh1").damage).toBe(5);
  });
});
