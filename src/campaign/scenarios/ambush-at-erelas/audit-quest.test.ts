// Rules: alep.loot-piles, alep.errata.lootpiles, alep.looter-x, rr.forced, rr.travel, rr.cost, rr.step-6-4-2, rr.quest-advancement (data/rules/entries.json); ledger lines 300048:A:1, 300048:A:2, 300086:A:1, 300086:B:1, 300086:B:2, 300086:B:3, 300087:A:1, 300087:B:1, 300087:B:2, 300087:B:3.
// An audit of Ambush at Erelas (card-audit), the quest stages and Plundered Goods: each test is built from the printed words, the alep.* spans and the scenario's readings (docs/scenarios/oaths-of-the-rohirrim/ambush-at-erelas.md), on the smallest table of the scene kit. A line's test runs again without the line's records and must fail there (`lineSpec`). The shared tables and helpers are in audit-kit.ts.
import { describe, expect } from "vitest";
import type { Effect } from "../../../catalog/boundary.ts";
import { type ScenarioState } from "../../../rules/core/state.ts";
import { stagingThreat } from "../../../rules/quest/quest.ts";
import { codesIn, drive, engagedCodes, fightEnemy, finish, idOf, legalIntents, opened, resolveRecords, send, zoneOf, type Layout } from "../../../../test/harness/scene-kit.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { inOrder, pick } from "../../../../test/harness/pick.ts";
import { SWORDSMAN, SCOUT, ARNOR, BLADE, AXE, VIGILANT, Made, tableOf, revealWith, RINGLEADER, SLAVER, THIEF, STABLES, GOODS, DRIVE, AMBUSH, loot, pileCodes, attackWith, resourcesOn, stageCode } from "./audit-kit.ts";

describe("300048 Plundered Goods", () => {
  lineSpec("300048:A:1", "adds 1 to the total Threat in the staging area for each card in its own loot pile and none for another card's pile", (effects) => {
    const pile = [loot(SCOUT, GOODS), loot(BLADE, GOODS), loot(VIGILANT, GOODS)];
    const three = tableOf(effects)({ seats: 1, staging: [GOODS], under: pile });
    expect(stagingThreat(three.state, three.cards)).toBe(3);
    const other = tableOf(effects)({ seats: 1, staging: [GOODS, "f3"], under: [...pile, loot(AXE, "f3")] });
    expect(stagingThreat(other.state, other.cards)).toBe(6);
    const empty = tableOf(effects)({ seats: 1, staging: [GOODS] });
    expect(stagingThreat(empty.state, empty.cards)).toBe(0);
  });
  const killed = (effects: readonly Effect[], layout: Layout, choose?: (state: ScenarioState) => string): ScenarioState => {
    const made = tableOf(effects)({ phase: "PlayerAttacks", staging: [GOODS], ...layout });
    const sent = send(opened(made), { type: "DeclareAttackers", enemyId: idOf(made.state, "f3"), attackerIds: [made.hero, made.hero2] }, made.ctx);
    return finish(drive(made, sent, (state) => state.pendingAttack == null && state.window?.kind !== "choose", choose), made.ctx, choose).state;
  };
  lineSpec("300048:A:2", "Forced: when an enemy leaves play, the first player puts 1 card of its pile into Plundered Goods' pile and another into its owner's hand, and the rest are discarded", (effects) => {
    const pile = [loot(SCOUT, "f3"), loot(BLADE, "f3"), loot(AXE, "f3"), loot(VIGILANT, "f3")];
    const done = killed(effects, { seats: 1, engaged: ["f3"], under: pile }, inOrder(BLADE, AXE));
    expect(zoneOf(done, "f3")).not.toBe("engaged");
    expect(pileCodes(done, GOODS)).toEqual([BLADE]);
    expect(zoneOf(done, AXE)).toBe("hand");
    expect(zoneOf(done, SCOUT)).toBe("discard");
    expect(zoneOf(done, VIGILANT)).toBe("discard");
    // An enemy returned to the staging area has not left play: its pile stays and Plundered Goods takes nothing.
    const fought = fightEnemy(tableOf(effects), STABLES, "f3", { seats: 1, staging: [GOODS], under: [loot(SCOUT, "f3"), loot(BLADE, "f3")] }, { undefended: true });
    expect(zoneOf(fought.run.state, "f3")).toBe("staging");
    expect(pileCodes(fought.run.state, "f3")).toEqual([SCOUT, BLADE].sort());
    expect(pileCodes(fought.run.state, GOODS)).toEqual([]);
  });
  lineSpec("300048:A:2", "Forced: the card for the hand goes to the hand of its owner, the seat it came from, and the rest to the discard piles of their owners", (effects) => {
    const pile = [loot(BLADE, "f3", 1), loot(AXE, "f3", 0), loot(SCOUT, "f3", 1)];
    const done = killed(effects, { seats: 2, firstPlayer: 1, engaged: ["f3"], under: pile }, inOrder(BLADE, AXE));
    expect(pileCodes(done, GOODS)).toEqual([BLADE]);
    expect(done.seats[0]?.hand).toContain(idOf(done, AXE));
    expect(done.cards[idOf(done, SCOUT)]?.zone).toBe("discard");
    expect(done.cards[idOf(done, SCOUT)]?.owner).toBe(1);
  });
  lineSpec("300048:A:2", "Forced: an enemy with 1 card in its pile gives it to Plundered Goods, and one with none changes nothing", (effects) => {
    const one = killed(effects, { seats: 1, engaged: ["f3"], under: [loot(SCOUT, "f3")] });
    expect(pileCodes(one, GOODS)).toEqual([SCOUT]);
    expect(one.seats[0]?.hand).not.toContain(idOf(one, SCOUT));
    const none = killed(effects, { seats: 1, engaged: ["f3"] });
    expect(pileCodes(none, GOODS)).toEqual([]);
    expect(zoneOf(none, "f3")).not.toBe("engaged");
  });
});
describe("300086 Drive Them Away", () => {
  const SETUP: Layout = { stage: DRIVE, side: "A", setAside: [RINGLEADER] };
  const setupWith = (effects: readonly Effect[], layout: Layout, choose: (state: ScenarioState) => string) => {
    const made = tableOf(effects)({ ...SETUP, ...layout });
    return resolveRecords(made.state, made.ctx, DRIVE, "setup", made.state.questStage ?? "", choose, false).state;
  };
  lineSpec("300086:A:1", "Setup: each player finds a different enemy in the deck or the discard pile and adds it to the staging area, not engaged; no player is offered an enemy of a title another found", (effects) => {
    const offered: string[][] = [];
    const choose = (state: ScenarioState): string => {
      offered.push(state.window?.kind === "choose" ? state.window.options.map((id) => state.cards[id]?.code ?? "") : []);
      return pick(SWORDSMAN, SLAVER, THIEF)(state);
    };
    const done = setupWith(effects, { seats: 2, deck: [SWORDSMAN, SWORDSMAN, SLAVER, "f0"], discard: [THIEF] }, choose);
    expect(codesIn(done, "staging")).toEqual([SWORDSMAN, SLAVER].sort());
    expect(engagedCodes(done, 0)).toEqual([]);
    expect(offered).toHaveLength(2);
    expect(offered[0]).toContain(SWORDSMAN);
    expect(offered[1]).not.toContain(SWORDSMAN);
    expect(offered[1]).toContain(THIEF);
  });
  lineSpec("300086:A:1", "Setup: a player finds the enemy in the discard pile, and a single player adds one enemy only", (effects) => {
    const fromDiscard = setupWith(effects, { seats: 2, deck: [SWORDSMAN], discard: [SLAVER] }, pick(SWORDSMAN, SLAVER));
    expect(codesIn(fromDiscard, "staging")).toEqual([SWORDSMAN, SLAVER].sort());
    const solo = setupWith(effects, { seats: 1, deck: [SWORDSMAN, SLAVER] }, pick(SLAVER));
    expect(codesIn(solo, "staging")).toEqual([SLAVER]);
  });
});
describe("300086 stage 1B", () => {
  const STAGE: Layout = { stage: DRIVE, side: "B" };
  const attackF3 = (made: Made): ScenarioState => attackWith(made, "f3", ["dh1", "dh2"]);
  lineSpec("300086:B:1", "Forced: after an enemy is destroyed 1 resource token is placed on the stage; an enemy returned to the staging area is not destroyed", (effects) => {
    const destroyed = attackF3(tableOf(effects)({ ...STAGE, seats: 1, phase: "PlayerAttacks", engaged: ["f3"] }));
    expect(zoneOf(destroyed, "f3")).not.toBe("engaged");
    expect(resourcesOn(destroyed, DRIVE)).toBe(1);
    const returned = fightEnemy(tableOf(effects), STABLES, "f3", { ...STAGE, seats: 1 }, { undefended: true });
    expect(zoneOf(returned.run.state, "f3")).toBe("staging");
    expect(resourcesOn(returned.run.state, DRIVE)).toBe(0);
  });
  lineSpec("300086:B:3", "the players cannot advance unless the stage holds 1 plus 2 tokens for each player: 3 for one player, 5 for two (the last token comes from a destroyed enemy)", (effects) => {
    const advance = (seats: 1 | 2, before: number): string | undefined => {
      const made = tableOf(effects)({ ...STAGE, seats, timeCounters: before, phase: "PlayerAttacks", engaged: ["f3"], setAside: [RINGLEADER] });
      const sent = send(opened(made), { type: "DeclareAttackers", enemyId: idOf(made.state, "f3"), attackerIds: [made.hero, made.hero2] }, made.ctx);
      // The stage advances once the round goes on: the game is played to the next round.
      return stageCode(drive(made, sent, (state) => state.round > 0).state);
    };
    expect(advance(1, 1)).toBe(DRIVE);
    expect(advance(1, 2)).toBe(AMBUSH);
    expect(advance(2, 3)).toBe(DRIVE);
    expect(advance(2, 4)).toBe(AMBUSH);
  });
  /** The first player declines to engage in each seat until the Action window opens. */
  const inActionWindow = (made: Made): ReturnType<typeof opened> => drive(made, opened(made), (state) => state.window?.kind === "frameAction");
  const actionOf = (made: Made, run: ReturnType<typeof opened>): Parameters<typeof send>[1] => ({ type: "Trigger", cardId: made.state.questStage ?? "", effectId: `${DRIVE}:action:1` });
  const offered = (made: Made, run: ReturnType<typeof opened>): boolean => legalIntents(run.state, made.ctx).some((intent) => intent.type === "Trigger" && intent.effectId === `${DRIVE}:action:1`);
  lineSpec("300086:B:2", "Encounter Action: removes 5 progress from the stage and discards a card of a loot pile to its owner's discard pile", (effects) => {
    const made = tableOf(effects)({ ...STAGE, seats: 2, progress: 7, phase: "Encounter", staging: ["f3"], under: [loot(BLADE, "f3", 1)] });
    const run = inActionWindow(made);
    expect(offered(made, run)).toBe(true);
    const done = finish(send(run, actionOf(made, run), made.ctx), made.ctx).state;
    expect(done.cards[done.questStage ?? ""]?.progress).toBe(2);
    expect(pileCodes(done, "f3")).toEqual([]);
    expect(done.cards[idOf(done, BLADE)]?.zone).toBe("discard");
    expect(done.cards[idOf(done, BLADE)]?.owner).toBe(1);
  });
  lineSpec("300086:B:2", "Encounter Action: not offered with less than 5 progress on the stage, with no card in any loot pile, or outside the encounter phase", (effects) => {
    const base: Layout = { ...STAGE, seats: 1, progress: 7, phase: "Encounter", staging: ["f3"], under: [loot(BLADE, "f3")] };
    expect(offered(tableOf(effects)(base), inActionWindow(tableOf(effects)(base)))).toBe(true);
    const poor = tableOf(effects)({ ...base, progress: 4 });
    expect(offered(poor, inActionWindow(poor))).toBe(false);
    const empty = tableOf(effects)({ ...base, under: [] });
    expect(offered(empty, inActionWindow(empty))).toBe(false);
    const planning = tableOf(effects)({ ...base, phase: "Planning" });
    expect(offered(planning, opened(planning))).toBe(false);
  });
  lineSpec("300086:B:2", "Encounter Action: once per round for each player, so a second use by the same player is not offered and the other player may use it", (effects) => {
    const made = tableOf(effects)({ ...STAGE, seats: 2, progress: 20, phase: "Encounter", staging: ["f3"], under: [loot(BLADE, "f3"), loot(AXE, "f3"), loot(SCOUT, "f3")] });
    const first = finish(send(inActionWindow(made), actionOf(made, opened(made)), made.ctx), made.ctx);
    expect(first.state.activeSeat).toBe(0);
    expect(offered(made, first)).toBe(false);
    const other = send(first, { type: "Pass" }, made.ctx);
    expect(other.state.activeSeat).toBe(1);
    expect(offered(made, other)).toBe(true);
  });
});
describe("300087 Ambush!", () => {
  const STAGE: Layout = { stage: AMBUSH, side: "B" };
  const revealA = (effects: readonly Effect[], layout: Layout, choose: (state: ScenarioState) => string = pick(SWORDSMAN)) => {
    const made = tableOf(effects)({ ...STAGE, ...layout });
    return resolveRecords(made.state, made.ctx, AMBUSH, "whenRevealed", made.state.questStage ?? "", choose, false).state;
  };
  lineSpec("300087:A:1", "When Revealed: the phase ends, Brigand Ringleader joins the staging area and a player with no engaged enemy finds one in the deck and engages it, and its Looter resolves", (effects) => {
    const done = revealA(effects, { seats: 1, phase: "Quest", setAside: [RINGLEADER], deck: [SWORDSMAN, "f0"], hand: [SCOUT], deckOf: [VIGILANT, ARNOR] });
    expect(done.phase).not.toBe("Quest");
    expect(zoneOf(done, RINGLEADER)).toBe("staging");
    expect(engagedCodes(done, 0)).toEqual([SWORDSMAN]);
    expect(pileCodes(done, SWORDSMAN)).toEqual([SCOUT, VIGILANT].sort());
  });
  lineSpec("300087:A:1", "When Revealed: a player already engaged with an enemy searches for none; the other player finds one in the discard pile; the Ringleader is not engaged by the checks", (effects) => {
    const done = revealA(effects, { seats: 2, phase: "Encounter", setAside: [RINGLEADER], engaged: [{ code: "f3", seat: 0 }], deck: ["f0"], discard: [SWORDSMAN] }, pick(SWORDSMAN, "f0"));
    expect(engagedCodes(done, 0)).toEqual(["f3"]);
    expect(engagedCodes(done, 1)).toEqual([SWORDSMAN]);
    expect(zoneOf(done, RINGLEADER)).toBe("staging");
  });
  lineSpec("300087:A:1", "When Revealed: with no enemy in the deck or the discard pile the player engages none", (effects) => {
    const done = revealA(effects, { seats: 1, phase: "Quest", setAside: [RINGLEADER], deck: ["place", "treachery"] });
    expect(engagedCodes(done, 0)).toEqual([]);
    expect(zoneOf(done, RINGLEADER)).toBe("staging");
    expect(done.phase).not.toBe("Quest");
  });
  lineSpec("300087:B:1", "Forced: after an enemy is added to the staging area it makes engagement checks at once: engaged by the first player whose threat reaches its cost, and not engaged below it", (effects) => {
    const engaged = revealWith(tableOf(effects)({ ...STAGE, seats: 1, threat: [40, 28], deck: ["f0"], hand: [SCOUT], deckOf: [VIGILANT] }), SWORDSMAN);
    expect(engagedCodes(engaged, 0)).toEqual([SWORDSMAN]);
    expect(pileCodes(engaged, SWORDSMAN)).toEqual([SCOUT, VIGILANT].sort());
    const staged = revealWith(tableOf(effects)({ ...STAGE, seats: 1, threat: [20, 28], deck: ["f0"] }), SWORDSMAN);
    expect(zoneOf(staged, SWORDSMAN)).toBe("staging");
  });
  lineSpec("300087:B:1", "Forced: with two players the first in turn whose threat reaches the cost engages it, the second player here", (effects) => {
    const made = tableOf(effects)({ ...STAGE, seats: 2, threat: [20, 35], deck: ["f0"], hand: [{ code: SCOUT, seat: 1 }, { code: ARNOR, seat: 0 }], deckOf: [{ code: VIGILANT, seat: 1 }, { code: AXE, seat: 0 }] });
    const done = revealWith(made, SWORDSMAN);
    expect(engagedCodes(done, 1)).toEqual([SWORDSMAN]);
    expect(engagedCodes(done, 0)).toEqual([]);
    expect(pileCodes(done, SWORDSMAN)).toEqual([SCOUT, VIGILANT].sort());
  });
  const PLANNING: Layout = { ...STAGE, phase: "Planning", progress: 7, staging: ["f3"] };
  const actionOf = (made: Made): Parameters<typeof send>[1] => ({ type: "Trigger", cardId: made.state.questStage ?? "", effectId: `${AMBUSH}:action:1` });
  const offered = (made: Made, state: ScenarioState): boolean => legalIntents(state, made.ctx).some((intent) => intent.type === "Trigger" && intent.effectId === `${AMBUSH}:action:1`);
  /** The Action is used, the pile card named is picked and the owner answers the question with `answer`. */
  const useAction = (made: Made, state: ScenarioState, card: string, answer: "discard" | "play"): ScenarioState => {
    const opened1 = send({ state, steps: [] }, actionOf(made), made.ctx);
    return finish(opened1, made.ctx, (st) => (st.window?.kind === "choose" && st.window.options.includes(answer) ? answer : pick(card)(st))).state;
  };
  lineSpec("300087:B:2", "Planning Action: removes 5 progress and the owner of the chosen loot pile card discards it", (effects) => {
    const made = tableOf(effects)({ ...PLANNING, seats: 2, under: [loot(BLADE, "f3", 1), loot(SCOUT, "f3")] });
    expect(offered(made, opened(made).state)).toBe(true);
    const done = useAction(made, opened(made).state, BLADE, "discard");
    expect(done.cards[done.questStage ?? ""]?.progress).toBe(2);
    expect(done.cards[idOf(done, BLADE)]?.zone).toBe("discard");
    expect(done.cards[idOf(done, BLADE)]?.owner).toBe(1);
    expect(pileCodes(done, "f3")).toEqual([SCOUT]);
  });
  lineSpec("300087:B:2", "Planning Action: the owner may play the chosen card for no cost instead, and an ally played enters play under their control", (effects) => {
    const made = tableOf(effects)({ ...PLANNING, seats: 1, under: [loot(SCOUT, "f3"), loot(BLADE, "f3")] });
    const done = useAction(made, opened(made).state, SCOUT, "play");
    expect(done.cards[idOf(done, SCOUT)]?.zone).toBe("play");
    expect(done.cards[idOf(done, SCOUT)]?.controller).toBe(0);
    expect(done.cards[done.questStage ?? ""]?.progress).toBe(2);
    expect(done.cards[idOf(done, "dh1")]?.resources).toBe(0);
  });
  lineSpec("300087:B:2", "Planning Action: not offered with less than 5 progress on the stage, with no card in a loot pile, or in the encounter phase", (effects) => {
    const base: Layout = { ...PLANNING, seats: 1, under: [loot(BLADE, "f3")] };
    const ok = tableOf(effects)(base);
    expect(offered(ok, opened(ok).state)).toBe(true);
    const poor = tableOf(effects)({ ...base, progress: 4 });
    expect(offered(poor, opened(poor).state)).toBe(false);
    const empty = tableOf(effects)({ ...base, under: [] });
    expect(offered(empty, opened(empty).state)).toBe(false);
    const resource = tableOf(effects)({ ...base, phase: "Quest" });
    expect(offered(resource, opened(resource).state)).toBe(false);
  });
  lineSpec("300087:B:2", "Planning Action: limited to four uses each round for the group", (effects) => {
    const made = tableOf(effects)({ ...PLANNING, seats: 1, progress: 25, under: [loot(BLADE, "f3"), loot(AXE, "f3"), loot(SCOUT, "f3"), loot(ARNOR, "f3"), loot(VIGILANT, "f3")] });
    let state = opened(made).state;
    for (const card of [BLADE, AXE, SCOUT, ARNOR]) {
      expect(offered(made, state)).toBe(true);
      state = useAction(made, state, card, "discard");
    }
    expect(state.cards[state.questStage ?? ""]?.progress).toBe(5);
    expect(pileCodes(state, "f3")).toEqual([VIGILANT]);
    expect(offered(made, state)).toBe(false);
  });
  lineSpec("300087:B:3", "When Brigand Ringleader is defeated the players win; another enemy defeated does not win", (effects) => {
    const won = attackWith(tableOf(effects)({ ...STAGE, seats: 1, phase: "PlayerAttacks", engaged: [{ code: RINGLEADER, damage: 9 }] }), RINGLEADER, ["dh1", "dh2"]);
    expect(zoneOf(won, RINGLEADER)).not.toBe("engaged");
    expect(won.stageCleared).toBe(true);
    const other = attackWith(tableOf(effects)({ ...STAGE, seats: 1, phase: "PlayerAttacks", engaged: ["f3", RINGLEADER] }), "f3", ["dh1", "dh2"]);
    expect(zoneOf(other, "f3")).not.toBe("engaged");
    expect(other.stageCleared).toBe(false);
  });
});
