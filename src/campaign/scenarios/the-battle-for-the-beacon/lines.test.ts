// Rules: rr.damage, rr.cancel, rr.forced, rr.shadow-effects, rr.immune, hrd.current-quest, mec108.time-x, rr.step-6-4-2 (data/rules/entries.json); ledger lines of The Battle for the Beacon (data/printed/oaths-of-the-rohirrim.json).
import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { flagged, type ScenarioState } from "../../../rules/core/state.ts";
import type { PlayerIntent } from "../../../rules/engine/reduce.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { announce, attack, endPhase, endRound, resolve, travel } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { sendUnledgered } from "../../../../test/harness/player-table.ts";
import { codesIn, drive, fight, finish, idOf, legalIntents, opened, opening, resolveRecords, legalTargets, revealFromTop, run, send, statOf, tableFromLayout, type Layout, type Run, type ScenePhase } from "../../../../test/harness/scene-kit.ts";

// Moments of The Battle for the Beacon that a spec row cannot hold: the Beacon's hit points for one, two and three players and the loss that waits for the Response, the side quest's cancel and its flips, the control of the beacon after each flip, a real cancel, the
// mark of Surprise Attack, the limits of Narrow Stair, Time 3 over three rounds and the stage that is not heard the round it is revealed. The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points; every seat starts at threat 28. The Beacon has 2 plus 3 hit points for each player.
const ID = "the-battle-for-the-beacon";
const BEACON = "300059";
const QUEST = "300070";
const HOST = "300060";
const STAGE_2 = "300089";
const STAGE_1 = "300088";
const STAGE_3 = "300090";
const table = (layout: Layout, effects: readonly Effect[], extra: readonly string[] = []) => tableFromLayout(ID, layout, { effects, extra });
const damageOf = (state: ScenarioState, code = BEACON): number => state.cards[idOf(state, code)]?.damage ?? 0;
const progressOf = (state: ScenarioState, code = QUEST): number => state.cards[idOf(state, code)]?.progress ?? 0;
const faceOf = (state: ScenarioState, code = QUEST): string | undefined => state.cards[idOf(state, code)]?.face;
const players = (state: ScenarioState, count: 3): ScenarioState => ({ ...state, seatCount: count as never, seats: [...state.seats, state.seats[1]!] as never });
const trigger = (state: ScenarioState, ctx: Parameters<typeof legalIntents>[1], effectId: string) => legalIntents(state, ctx).find((intent) => intent.type === "Trigger" && intent.effectId === effectId);

describe("300059:A:2 Erelas Beacon: hit points and the loss", () => {
  lineSpec("300059:A:2", "the hit points are 2 plus 3 for each player: the players lose at 5 damage alone, at 8 with two and at 11 with three, and not one point before", (effects) => {
    for (const count of [1, 2, 3] as const) {
      const hitPoints = 2 + 3 * count;
      const made = table({ seats: count === 1 ? 1 : 2, phase: "Encounter", staging: [{ code: BEACON, damage: hitPoints - 2 }, QUEST] }, effects);
      const state = count === 3 ? players(made.state, 3) : made.state;
      const short = run(made, state, { verb: "DamageBeacon", amount: 1 });
      expect(short.lost, `${count} players, ${hitPoints - 1} of ${hitPoints}`).toBeFalsy();
      expect(run(made, short, { verb: "DamageBeacon", amount: 1 }).lost, `${count} players, ${hitPoints} of ${hitPoints}`).toBe(true);
    }
  });

  lineSpec("300059:A:2", "the loss waits for the Responses to the damage: a cancel that brings it under the hit points is no loss, one that leaves it at them is, and so is no cancel", (effects) => {
    const hit = () => {
      const made = table({ phase: "Encounter", staging: [{ code: BEACON, damage: 3 }, { code: QUEST, upgraded: true, progress: 3 }] }, effects);
      const after = run(made, opened(made).state, { verb: "DamageBeacon", amount: 2 });
      return { made, after };
    };
    const { made, after } = hit();
    expect(after.lost, "the damage that reaches the hit points waits for the Response").toBeFalsy();
    const cancel = (amount: string): Run => {
      const offered = hit();
      const intent = trigger(offered.after, offered.made.ctx, "300070:response:1");
      expect(intent, "the Response is offered").toBeDefined();
      return finish(send(send({ state: offered.after, steps: [] }, intent as PlayerIntent, offered.made.ctx), { type: "Choose", optionId: amount }, offered.made.ctx), offered.made.ctx);
    };
    expect(cancel("2").state.lost, "2 canceled: 3 of 5").toBeFalsy();
    expect(damageOf(cancel("2").state)).toBe(3);
    expect(cancel("1").state.lost, "1 canceled: 4 of 5").toBeFalsy();
    expect(damageOf(cancel("1").state)).toBe(4);
    expect(finish(send({ state: after, steps: [] }, { type: "Pass" }, made.ctx), made.ctx).state.lost, "no cancel: 5 of 5").toBe(true);
  });
});

describe("300070:B:3 Defend the Beacon: the cancel Response", () => {
  const offered = (effects: readonly Effect[], layout: Partial<Layout>, damage: number) => {
    const made = table({ phase: "Encounter", staging: [{ code: BEACON, damage: 1 }, { code: QUEST, upgraded: true, progress: 2 }], ...layout }, effects);
    const after = run(made, opened(made).state, { verb: "DamageBeacon", amount: damage });
    return { made, after, intent: trigger(after, made.ctx, "300070:response:1") };
  };

  lineSpec("300070:B:3", "the Response is optional and the player chooses the amount, from 1 up to the lesser of the progress and the damage just dealt", (effects) => {
    const { made, after, intent } = offered(effects, {}, 3);
    expect(intent, "the Response is offered to the damage").toBeDefined();
    const asked = send({ state: after, steps: [] }, intent as PlayerIntent, made.ctx);
    expect(asked.state.window?.kind === "choose" ? asked.state.window.options : null, "the progress is 2, the damage 3").toEqual(["1", "2"]);
    const one = finish(send(asked, { type: "Choose", optionId: "1" }, made.ctx), made.ctx).state;
    expect([progressOf(one), damageOf(one), faceOf(one)]).toEqual([1, 3, "B"]);
    // Pass leaves the damage where it was, and the progress.
    const passed = finish(send({ state: after, steps: [] }, { type: "Pass" }, made.ctx), made.ctx).state;
    expect([progressOf(passed), damageOf(passed)]).toEqual([2, 4]);
  });

  lineSpec("300070:B:3", "the amount is limited by the damage just dealt: 1 damage with 2 progress offers 1 only", (effects) => {
    const { made, after, intent } = offered(effects, {}, 1);
    expect(intent).toBeDefined();
    // One amount only: no question is asked, 1 progress comes off and 1 damage is canceled (the damage was 1, so none is left from this hit).
    const done = finish(send({ state: after, steps: [] }, intent as PlayerIntent, made.ctx), made.ctx).state;
    expect(done.window?.kind).not.toBe("choose");
    expect([progressOf(done), damageOf(done)]).toEqual([1, 1]);
  });

  lineSpec("300070:B:3", "with 0 progress, or with Reclaim the Beacon showing, the Response is not offered", (effects) => {
    expect(offered(effects, { staging: [{ code: BEACON }, { code: QUEST, upgraded: true, progress: 0 }] }, 1).intent, "no progress").toBeUndefined();
    const reclaim = offered(effects, { staging: [{ code: BEACON }, { code: QUEST, progress: 2 }] }, 1);
    expect(reclaim.intent, "Reclaim the Beacon shows").toBeUndefined();
    expect(damageOf(reclaim.after)).toBe(1);
    // The control check below: the Response is offered when Defend the Beacon shows, so the test fails without the records.
    expect(offered(effects, {}, 1).intent).toBeDefined();
  });

  lineSpec("300070:B:3", "removing all the progress flips the side quest to Reclaim the Beacon: the Dunlendings control the beacon again", (effects) => {
    const { made, after, intent } = offered(effects, {}, 2);
    expect(flagged(after, "table", "playersControlBeacon")).toBe(true);
    expect(intent).toBeDefined();
    const done = finish(send(send({ state: after, steps: [] }, intent as PlayerIntent, made.ctx), { type: "Choose", optionId: "2" }, made.ctx), made.ctx).state;
    expect([progressOf(done), faceOf(done), damageOf(done)]).toEqual([0, "A", 1]);
    expect([flagged(done, "table", "dunlendingsControlBeacon"), flagged(done, "table", "playersControlBeacon")]).toEqual([true, false]);
  });
});

// The player at the first window of the quest phase of a table that begins in the planning phase: the first player is asked which quest is the current one.
function atQuestChoice(made: ReturnType<typeof table>): Run {
  let current = opened(made);
  for (let guard = 0; guard < 8 && current.state.window?.kind !== "choose"; guard += 1) {
    const pass = legalIntents(current.state, made.ctx).find((intent) => intent.type === "Pass");
    if (!pass) break;
    current = send(current, pass as PlayerIntent, made.ctx);
  }
  return current;
}

describe("300070 Reclaim the Beacon and Defend the Beacon: control, the cap and the flips", () => {
  const control = (state: ScenarioState): [boolean, boolean] => [flagged(state, "table", "dunlendingsControlBeacon"), flagged(state, "table", "playersControlBeacon")];

  lineSpec("300070:A:1", "the Dunlendings control the beacon while Reclaim the Beacon shows, the players while Defend the Beacon does", (effects) => {
    const reclaim = table({ staging: [BEACON, QUEST] }, effects);
    expect(control(reclaim.state)).toEqual([true, false]);
    const defend = table({ staging: [BEACON, { code: QUEST, upgraded: true }] }, effects);
    expect(control(defend.state)).toEqual([false, true]);
  });

  lineSpec("300070:A:2", "Reclaim the Beacon takes no more than X progress and flips at X keeping it: the players control the beacon after the flip", (effects) => {
    for (const [seats, ceiling] of [[1, 3], [2, 4]] as const) {
      const made = table({ seats, phase: "Encounter", staging: [BEACON, { code: QUEST, progress: 1 }] }, effects);
      const after = run(made, made.state, { verb: "BeaconQuest", action: "placeProgress", amount: 9 });
      expect([progressOf(after), faceOf(after)], `${seats} players`).toEqual([ceiling, "B"]);
      expect(control(after), `${seats} players: the flip hands the beacon over`).toEqual([false, true]);
    }
  });

  lineSpec("300070:B:2", "Defend the Beacon takes no more than X progress and stays as it is at X; the quest phase places the progress of the committed characters on it and no more than X", (effects) => {
    const made = table({ phase: "Planning", stage: STAGE_2, timeCounters: 3, staging: [BEACON, { code: QUEST, upgraded: true, progress: 1 }], deck: ["f0", "f0", "f0"] }, effects);
    const choice = atQuestChoice(made);
    const sideQuest = idOf(choice.state, QUEST);
    expect(choice.state.window?.kind === "choose" ? choice.state.window.options : []).toContain(sideQuest);
    let quest = finish(send(choice, { type: "Choose", optionId: sideQuest }, made.ctx), made.ctx);
    quest = send(send(quest, { type: "Commit", cardIds: [idOf(quest.state, "dh1"), idOf(quest.state, "dh2")] }, made.ctx), { type: "Pass" }, made.ctx);
    for (let guard = 0; guard < 12 && quest.state.phase === "Quest"; guard += 1) {
      const pass = legalIntents(quest.state, made.ctx).find((intent) => intent.type === "Pass");
      if (!pass) break;
      quest = send(quest, pass as PlayerIntent, made.ctx);
    }
    // 4 Willpower with no threat in the staging area: the side quest holds 1 and takes 2 more, X being 3; the stage itself takes none.
    expect([progressOf(quest.state), faceOf(quest.state)]).toEqual([3, "B"]);
  });

  lineSpec("300070:B:1", "while Defend the Beacon shows shadow cards are immune to player card effects: the table holds the flag the engine reads for it, and not while Reclaim the Beacon shows", (effects) => {
    const defend = table({ staging: [BEACON, { code: QUEST, upgraded: true }] }, effects);
    expect(flagged(defend.state, "table", "shadowCardsImmune")).toBe(true);
    expect(flagged(table({ staging: [BEACON, QUEST] }, effects).state, "table", "shadowCardsImmune")).toBe(false);
  });
});

describe("300064:A:1 Rocky Slope: a canceled encounter card effect", () => {
  const EOWYN = "01007";
  const TEST_OF_WILL = "01050";
  lineSpec("300064:A:1", "A Test of Will cancels the When Revealed effect of a card just revealed: Rocky Slope deals 1 damage to the beacon, and no other damage is dealt", (effects) => {
    const made = table({ phase: "Encounter", hand: [TEST_OF_WILL], heroes: [{ code: EOWYN, resources: 2 }], staging: ["300064", BEACON, QUEST], engaged: ["f3"], deck: ["f0"] }, effects, [TEST_OF_WILL, EOWYN]);
    const revealed = revealFromTop(made.state, made.ctx, "300069", []).state;
    const intent = legalIntents(revealed, made.ctx).find((offered) => offered.type === "Trigger" && revealed.cards[offered.cardId]?.code === TEST_OF_WILL);
    expect(intent, "A Test of Will is offered").toBeDefined();
    const canceled = sendUnledgered({ state: revealed, steps: [] }, { ...(intent as Extract<PlayerIntent, { type: "Trigger" }>), payments: [{ heroId: idOf(revealed, EOWYN), amount: 1 }] } as PlayerIntent, made.ctx);
    const done = finish(canceled, made.ctx).state;
    expect(damageOf(done), "Rocky Slope hears the cancel").toBe(1);
    expect(codesIn(done, "staging"), "the canceled effect returned no enemy").not.toContain("f3");
    expect(done.cards[idOf(done, "f3")]?.zone, "the engaged enemy stayed").toBe("engaged");
  });
});

describe("300037:A:2 Surprise Attack: the next enemy engaged", () => {
  // Wild Ravager (engagement cost 50, no Archery, no Forced effect on engaging) is engaged by a player with threat 55.
  const SCOUT = "300034";
  const markedTable = (effects: readonly Effect[], layout: Layout) => {
    const made = table({ phase: "Encounter", staging: [BEACON, { code: QUEST, upgraded: true }, ...(layout.staging ?? [])], ...layout, ...(layout.staging ? { staging: [BEACON, { code: QUEST, upgraded: true }, ...layout.staging] } : {}) }, effects);
    return { made, state: resolveRecords(made.state, made.ctx, "300037", "whenRevealed").state };
  };
  const resumed = (made: ReturnType<typeof table>, state: ScenarioState): Run => opened(made, { ...state, ...opening(state.phase as ScenePhase) });
  const marks = (state: ScenarioState, code: string): [boolean, boolean] => [flagged(state, idOf(state, code), "cannotTakeDamage"), flagged(state, idOf(state, code), "returnsAfterAttack")];

  lineSpec("300037:A:2", "an enemy the player engages by an optional engagement is the one marked: it takes no damage and goes back after its attack, and the next enemy engaged is not marked", (effects) => {
    const { made, state } = markedTable(effects, { staging: [SCOUT, "300035"], threat: [55, 28] });
    const engaged = send(resumed(made, state), { type: "Engage", enemyId: idOf(state, SCOUT) } as PlayerIntent, made.ctx);
    expect(marks(engaged.state, SCOUT)).toEqual([true, true]);
    expect(flagged(engaged.state, "table", "nextEngagedMarked"), "the mark is spent").toBe(false);
    // The engagement check of the phase engages the second enemy: it is not marked.
    const second = drive(made, engaged, (s) => s.phase === "Combat" && s.cards[idOf(s, "300035")]?.zone === "engaged");
    expect(second.state.cards[idOf(second.state, "300035")]?.zone).toBe("engaged");
    expect(marks(second.state, "300035"), "the second enemy is not marked").toEqual([false, false]);
  });

  lineSpec("300037:A:2", "an enemy a card effect engages is the one marked too (Wild Ravager's Forced effect), not only an engagement the player or the check makes", (effects) => {
    const { made, state } = markedTable(effects, { staging: ["300034"], threat: [55, 28] });
    const after = run(made, state, { verb: "EngageRandomPlayer" }, { sourceId: idOf(state, "300034") });
    expect(after.cards[idOf(after, "300034")]?.zone).toBe("engaged");
    expect(marks(after, "300034")).toEqual([true, true]);
  });

  lineSpec("300037:A:2", "the enemy is marked until the end of the round: its attack is made first and it goes back to the staging area", (effects) => {
    const { made, state } = markedTable(effects, { staging: [SCOUT], threat: [55, 28] });
    let current = drive(made, resumed(made, state), (s) => s.phase === "Combat" && s.cards[idOf(s, SCOUT)]?.zone === "engaged");
    expect(marks(current.state, SCOUT), "engaged by the engagement check").toEqual([true, true]);
    current = fight(made, current, (s) => s.cards[idOf(s, SCOUT)]?.zone === "staging");
    expect(current.state.cards[idOf(current.state, "dh1")]?.damage, "the attack was made first, undefended").toBe(3);
    // The two effects last until the end of the round: the engine clears a modifier of that duration when the round ends (the lapse below shows it for the mark).
    const held = current.state.modifiers.filter((modifier) => modifier.instanceId === idOf(current.state, SCOUT) && modifier.stat === "cannotTakeDamage");
    expect(held.map((modifier) => modifier.until)).toEqual(["endOfRound"]);
    expect(current.state.cards[idOf(current.state, SCOUT)]?.damage ?? 0).toBe(0);
  });

  lineSpec("300037:A:2", "the mark lapses unused at the end of the round: an enemy engaged in the next round is not marked", (effects) => {
    const { made, state } = markedTable(effects, { phase: "Combat", staging: ["300035"] });
    expect(flagged(state, "table", "nextEngagedMarked")).toBe(true);
    const next = drive(made, resumed(made, state), (s) => s.round > state.round);
    expect(flagged(next.state, "table", "nextEngagedMarked"), "no mark left").toBe(false);
  });
});

describe("300066 Narrow Stair: the limits of each player in each phase", () => {
  const STAIR = "300066";
  const attackTable = (effects: readonly Effect[]) => table({ seats: 2, phase: "PlayerAttacks", staging: [STAIR, BEACON, { code: QUEST, upgraded: true }], engaged: ["f3", "300035", { code: "300033", seat: 1 }] }, effects);
  const declare = (state: ScenarioState, attackers: readonly string[], enemy: string): PlayerIntent => ({ type: "DeclareAttackers", enemyId: idOf(state, enemy), attackerIds: attackers.map((code) => idOf(state, code)) }) as PlayerIntent;

  lineSpec("300066:A:1", "a player declares 1 attacker and 1 attack in the phase: a second attack, even with another character, is refused, and the other player still has his own", (effects) => {
    const made = attackTable(effects);
    const first = send(opened(made), declare(made.state, ["dh1"], "f3"), made.ctx);
    const after = fight(made, first, (s) => s.window?.kind === "playerAttack");
    expect(after.state.window?.kind).toBe("playerAttack");
    expect(() => send(after, declare(after.state, ["dh2"], "300035"), made.ctx), "a second attack").toThrow(/Narrow Stair/);
    const declined = send(after, { type: "DeclineAttack" } as PlayerIntent, made.ctx);
    expect(declined.state.activeSeat, "the other player's turn").toBe(1);
    expect(() => send(declined, declare(declined.state, ["dh3"], "300033"), made.ctx), "the other player's first attack").not.toThrow();
  });

  lineSpec("300066:A:1", "two characters cannot attack one enemy together while Narrow Stair is in play", (effects) => {
    const made = attackTable(effects);
    expect(() => send(opened(made), declare(made.state, ["dh1", "dh2"], "f3"), made.ctx)).toThrow(/more than 1 character|Narrow Stair/);
    expect(() => send(opened(made), declare(made.state, ["dh1"], "f3"), made.ctx)).not.toThrow();
  });

  lineSpec("300066:A:2", "while Narrow Stair is the active location each player defends 1 attack in the phase, the rest are undefended; a second player defends his own", (effects) => {
    const made = table({ seats: 2, phase: "Combat", active: STAIR, staging: [BEACON, { code: QUEST, upgraded: true }], engaged: ["f3", "300035", { code: "300033", seat: 1 }] }, effects);
    let current = drive(made, opened(made), (s) => s.window?.kind === "defense");
    const defenders = (): readonly string[] => legalTargets(current.state, { type: "DeclareDefender" }, made.ctx);
    expect(defenders().length, "the first attack can be defended").toBeGreaterThan(0);
    current = send(current, { type: "DeclareDefender", defenderId: defenders()[0] ?? "" } as PlayerIntent, made.ctx);
    current = drive(made, current, (s) => s.window?.kind === "defense");
    expect(current.state.window?.kind).toBe("defense");
    expect(defenders(), "the second attack of the same player is undefended").toEqual([]);
    expect(legalIntents(current.state, made.ctx).some((intent) => intent.type === "Undefended")).toBe(true);
    current = send(current, { type: "Undefended", heroId: idOf(current.state, "dh1") } as PlayerIntent, made.ctx);
    current = drive(made, current, (s) => s.window?.kind === "defense");
    expect(defenders(), "the second player's own first attack is defended").toEqual([idOf(current.state, "dh3")]);
  });

  lineSpec("300066:A:2", "with Narrow Stair in the staging area, not active, the second attack is defended too", (effects) => {
    const made = table({ phase: "Combat", staging: [STAIR, BEACON, { code: QUEST, upgraded: true }], engaged: ["f3", "300035"] }, effects);
    let current = drive(made, opened(made), (s) => s.window?.kind === "defense");
    current = send(current, { type: "DeclareDefender", defenderId: legalTargets(current.state, { type: "DeclareDefender" }, made.ctx)[0] ?? "" } as PlayerIntent, made.ctx);
    current = drive(made, current, (s) => s.window?.kind === "defense");
    expect(legalTargets(current.state, { type: "DeclareDefender" }, made.ctx).length).toBeGreaterThan(0);
    // The flag is what holds the limit: with Narrow Stair active the same moment offers no defender (the check above would fail without its records).
    const active = table({ phase: "Combat", active: STAIR, staging: [BEACON, { code: QUEST, upgraded: true }], engaged: ["f3", "300035"] }, effects);
    let second = drive(active, opened(active), (s) => s.window?.kind === "defense");
    second = send(second, { type: "DeclareDefender", defenderId: legalTargets(second.state, { type: "DeclareDefender" }, active.ctx)[0] ?? "" } as PlayerIntent, active.ctx);
    second = drive(active, second, (s) => s.window?.kind === "defense");
    expect(legalTargets(second.state, { type: "DeclareDefender" }, active.ctx)).toEqual([]);
  });
});

describe("300089 Hold the Hilltop and 300090 The Last Push over the rounds", () => {
  const DECK = ["place", "place", "place", "place", "place", "place", "place", "place", "f0", "f0", "f0", "f0"];
  const upTo = (made: ReturnType<typeof table>, from: Run, round: number): Run => fight(made, from, (s) => s.round >= round || s.lost === true);
  const counters = (state: ScenarioState, code: string): number => state.cards[idOf(state, code)]?.resources ?? 0;

  lineSpec("300089:B:2", "Time 3: the counter comes off at the end of the refresh phase, then the end-of-round damage; the stage advances at the end of the third round, with 1 damage each round", (effects) => {
    const made = table({ stage: STAGE_2, timeCounters: 3, phase: "Combat", setAside: [HOST], staging: [BEACON, { code: QUEST, upgraded: true }], deck: DECK }, effects);
    let current = upTo(made, opened(made), 1);
    expect([damageOf(current.state), counters(current.state, STAGE_2), current.state.questStage ? current.state.cards[current.state.questStage]?.code : null], "end of round 1").toEqual([1, 2, STAGE_2]);
    current = upTo(made, current, 2);
    expect([damageOf(current.state), counters(current.state, STAGE_2)], "end of round 2").toEqual([2, 1]);
    current = upTo(made, current, 3);
    expect(current.state.cards[current.state.questStage ?? ""]?.code, "the stage advanced at the end of round 3").toBe(STAGE_3);
    expect(damageOf(current.state), "3 damage in 3 rounds").toBe(3);
  });

  lineSpec("300090:B:4", "stage 3B is not heard at the end of the round that reveals it: the Dunlendings control the beacon then and the players do not lose until the end of the next round", (effects) => {
    const made = table({ stage: STAGE_2, timeCounters: 1, phase: "Combat", setAside: [HOST], staging: [BEACON, { code: QUEST, upgraded: true }], deck: DECK }, effects);
    let current = upTo(made, opened(made), 1);
    expect(current.state.cards[current.state.questStage ?? ""]?.code, "3B is the stage").toBe(STAGE_3);
    expect(faceOf(current.state), "3A flipped the side quest to Reclaim the Beacon").toBe("A");
    expect(current.state.lost, "not lost at the end of the round that revealed 3B").toBeFalsy();
    current = upTo(made, current, 2);
    expect(current.state.lost, "lost at the end of the next round").toBe(true);
  });

  lineSpec("300089:B:4", "if a Response flips Defend the Beacon to Reclaim the Beacon the Dunlendings control the beacon and the players lose at once", (effects) => {
    const made = table({ stage: STAGE_2, timeCounters: 3, phase: "Encounter", staging: [{ code: BEACON, damage: 1 }, { code: QUEST, upgraded: true, progress: 2 }] }, effects);
    const hit = run(made, opened(made).state, { verb: "DamageBeacon", amount: 2 });
    const intent = trigger(hit, made.ctx, "300070:response:1");
    expect(intent, "the Response is offered").toBeDefined();
    const flipped = finish(send(send({ state: hit, steps: [] }, intent as PlayerIntent, made.ctx), { type: "Choose", optionId: "2" }, made.ctx), made.ctx).state;
    expect(faceOf(flipped)).toBe("A");
    expect(flipped.lost).toBe(true);
    // On stage 1B the same flip is no loss.
    const first = table({ stage: STAGE_1, phase: "Encounter", staging: [{ code: BEACON, damage: 1 }, { code: QUEST, upgraded: true, progress: 2 }] }, effects);
    const hitFirst = run(first, opened(first).state, { verb: "DamageBeacon", amount: 2 });
    const response = trigger(hitFirst, first.ctx, "300070:response:1") as PlayerIntent;
    const done = finish(send(send({ state: hitFirst, steps: [] }, response, first.ctx), { type: "Choose", optionId: "2" }, first.ctx), first.ctx).state;
    expect(faceOf(done)).toBe("A");
    expect(done.lost).toBeFalsy();
  });
});

describe("300088 Battle for the Hill", () => {
  lineSpec("300088:A:1", "Setup: the encounter deck is shuffled", (effects) => {
    const made = table({ stage: STAGE_1, side: "A", phase: "Planning", deck: ["place", "place", "place", "place", "place", "place", "place", "place", "f0", "f0", "f0", "f0"] }, effects);
    const before = [...made.state.encounterDeck];
    const done = resolveRecords(made.state, made.ctx, STAGE_1, "setup");
    expect(done.state.encounterDeck, "the same cards").toHaveLength(before.length);
    expect(done.state.encounterDeck, "in another order").not.toEqual(before);
  });

  // The quest phase: the first player keeps the main quest, both heroes commit (4 Willpower, no Threat in the staging area), and every window is passed.
  const quest = (effects: readonly Effect[], side: "reclaim" | "defend", progress: number): Run => {
    const made = table({ stage: STAGE_1, progress, phase: "Planning", staging: [BEACON, side === "defend" ? { code: QUEST, upgraded: true } : QUEST], deck: ["f0", "f0", "f0", "f0", "f0", "f0"] }, effects);
    let current = atQuestChoice(made);
    current = finish(send(current, { type: "Choose", optionId: "main" }, made.ctx), made.ctx);
    current = send(send(current, { type: "Commit", cardIds: [idOf(current.state, "dh1"), idOf(current.state, "dh2")] }, made.ctx), { type: "Pass" }, made.ctx);
    for (let guard = 0; guard < 20 && current.state.phase === "Quest" && !current.state.lost; guard += 1) {
      if (current.state.window?.kind === "choose") current = finish(current, made.ctx);
      else {
        const pass = legalIntents(current.state, made.ctx).find((intent) => intent.type === "Pass");
        if (!pass) break;
        current = send(current, pass as PlayerIntent, made.ctx);
      }
    }
    return current;
  };
  const stageCode = (state: ScenarioState): string | undefined => state.cards[state.questStage ?? ""]?.code;

  lineSpec("300088:B:2", "the stage cannot be defeated while the Dunlendings control the beacon: its progress stays above 12 and it advances when the players control the beacon", (effects) => {
    const held = quest(effects, "reclaim", 10);
    expect(stageCode(held.state), "Reclaim the Beacon shows").toBe(STAGE_1);
    expect(held.state.cards[held.state.questStage ?? ""]?.progress, "the progress stays").toBeGreaterThanOrEqual(12);
    expect(stageCode(quest(effects, "defend", 10).state), "Defend the Beacon shows").toBe(STAGE_2);
  });
});

describe("300060 Host of Rohan, and the last and the first player", () => {
  lineSpec("300060:A:2", "Action: the group pays 2 from any pools (1 from each of two heroes) and readies the Host; used again in the same phase it is refused", (effects) => {
    const made = table({ phase: "Planning", play: [HOST], exhaustedCards: [HOST], heroResources: 1 }, effects);
    const start = opened(made);
    const use = trigger(start.state, made.ctx, "300060:action:1");
    expect(use, "the Action is offered with 2 resources between the heroes").toBeDefined();
    let current = finish(send(start, use as PlayerIntent, made.ctx), made.ctx);
    expect(current.state.cards[idOf(current.state, HOST)]?.exhausted, "readied").toBe(false);
    // Exhausted again and paid for again: the limit refuses it.
    const refilled: ScenarioState = { ...current.state, cards: { ...current.state.cards, ...Object.fromEntries(["dh1", "dh2"].map((code) => [idOf(current.state, code), { ...current.state.cards[idOf(current.state, code)]!, resources: 3 }])), [idOf(current.state, HOST)]: { ...current.state.cards[idOf(current.state, HOST)]!, exhausted: true } } };
    current = opened(made, refilled);
    expect(trigger(current.state, made.ctx, "300060:action:1"), "the second use in the phase").toBeUndefined();
  });

  lineSpec("300040:A:1", "Forced: the last player's hero takes the attack from the staging area, not the first player's", (effects) => {
    const made = table({ seats: 2, phase: "Combat", staging: ["300040"] }, effects);
    const done = fight(made, opened(made), (s) => s.round >= 1 || s.lost === true);
    expect([damageOf(done.state, "dh3"), damageOf(done.state, "dh1")]).toEqual([3, 0]);
  });

  lineSpec("300039:A:1", "Forced: the immediate attack on entering the staging area is against the first player, whoever that is", (effects) => {
    const made = table({ seats: 2, firstPlayer: 1, phase: "Combat", staging: ["300039"] }, effects);
    const entered = resolveRecords(made.state, made.ctx, "300039", "forced", idOf(made.state, "300039"));
    expect(entered.state.window?.kind === "defense" ? entered.state.window.seat : null, "the first player defends").toBe(1);
  });
});

describe("300089:A:1 and 300090:A:1 on the advance", () => {
  const STAGE_2_ADVANCE = (effects: readonly Effect[], layout: Layout, to: string) => {
    const made = table({ phase: "Combat", setAside: [HOST], staging: [BEACON, { code: QUEST, upgraded: true }], deck: ["f3", "place", "place", "place", "place"], ...layout }, effects);
    return { made, done: fight(made, opened(made), (s) => s.round >= 1 && s.cards[s.questStage ?? ""]?.code === to) };
  };

  lineSpec("300089:A:1", "When Revealed on the advance from stage 1: Defend the Beacon is topped up to X progress and the first player adds the first enemy discarded to the staging area", (effects) => {
    const { done } = STAGE_2_ADVANCE(effects, { stage: STAGE_1, progress: 12, phase: "Quest" }, STAGE_2);
    expect(progressOf(done.state), "progress topped up to X = 3").toBe(3);
    expect(codesIn(done.state, "staging")).toContain("f3");
  });

  lineSpec("300090:A:1", "When Revealed on the advance from stage 2: Defend the Beacon loses its progress and flips, Host of Rohan enters play and the first player adds an enemy", (effects) => {
    const { done } = STAGE_2_ADVANCE(effects, { stage: STAGE_2, timeCounters: 1, staging: [BEACON, { code: QUEST, upgraded: true, progress: 3 }] }, STAGE_3);
    expect([progressOf(done.state), faceOf(done.state)]).toEqual([0, "A"]);
    expect([flagged(done.state, "table", "dunlendingsControlBeacon"), flagged(done.state, "table", "playersControlBeacon")], "the Dunlendings control the beacon again").toEqual([true, false]);
    expect(done.state.cards[idOf(done.state, HOST)]?.zone).toBe("play");
    expect(codesIn(done.state, "staging")).toContain("f3");
  });
});

// Rows that say what a card does not do. They pass without the records, so they are plain tests (a card-spec row must fail without them); the positive rows of spec.test.ts are the tests that fail without the records.
describe("what the Battle for the Beacon cards leave alone", () => {
  const SPEC = (layout: Layout, acts: Parameters<typeof playedLayout>[2]) => playedLayout(ID, layout, acts, EFFECTS).run.state;
  const RECLAIM = [BEACON, QUEST];
  const DEFEND = [BEACON, { code: QUEST, upgraded: true as const }];

  it("300033:A:1 a card of another title in play stays when the discarded card has no copy", () => {
    const state = SPEC({ engaged: ["300033"], hand: ["event", "event"], play: ["ally"] }, announce("engaged", "300033"));
    expect(state.cards[idOf(state, "ally")]?.zone).toBe("play");
  });
  it("300036:A:2 an exhausted ally is not chosen and nothing is exhausted", () => {
    const state = SPEC({ engaged: ["300036"], play: ["ally"], exhaustedCards: ["ally"] }, announce("engaged", "300036"));
    expect(state.cards[idOf(state, "dh1")]?.exhausted).toBe(false);
  });
  it("300036:A:3 a character with 2 Attack is not exhausted", () => {
    const state = SPEC({ engaged: ["f3"] }, attack("f3", { shadow: "300036", undefended: true }));
    expect([state.cards[idOf(state, "dh1")]?.exhausted, state.cards[idOf(state, "dh2")]?.exhausted]).toEqual([false, false]);
  });
  it("300038:A:2 an enemy that is not a Dunland one discards no resource", () => {
    const state = SPEC({ staging: ["300038"], engaged: ["f3"], heroResources: 2 }, announce("engaged", "f3"));
    expect([state.cards[idOf(state, "dh1")]?.resources, state.cards[idOf(state, "dh2")]?.resources]).toEqual([2, 2]);
  });
  it("300062:A:1 and 300062:A:2 Bald Hill with the Dunlendings in control keeps its Threat and deals no damage when travelled to", () => {
    const state = SPEC({ phase: "Travel", staging: ["300062", ...RECLAIM] }, travel("300062"));
    expect([damageOf(state), statOf(state, tableFromLayout(ID, {}).ctx.cards, "300062", "threat")]).toEqual([0, 2]);
  });
  it("300063:A:1 Wooden Barricade as the active location deals no damage and takes no progress at the end of the combat phase", () => {
    const state = SPEC({ phase: "Combat", active: "300063", staging: RECLAIM }, endRound);
    expect([damageOf(state), progressOf(state, "300063")]).toEqual([0, 0]);
  });
  it("300065:A:2 a copy of Surrounding Grassland in the staging area keeps the one that left play in the discard pile", () => {
    const state = SPEC({ discard: ["300065"], staging: ["300065"] }, announce("leftPlay", "300065", { explored: true }));
    expect([codesIn(state, "staging").filter((code) => code === "300065").length, state.encounterDiscard.length]).toEqual([1, 1]);
  });
  it("300068:A:2 with the Dunlendings in control nothing is chosen or revealed", () => {
    const state = SPEC({ staging: RECLAIM, deck: ["f0"] }, resolve("300068", "whenRevealed"));
    expect([damageOf(state), state.encounterDeck.length]).toEqual([0, 1]);
  });
  it("300070:A:1 with the players in control an enemy in the staging area can take damage and be engaged by choice", () => {
    const made = table({ staging: [...DEFEND, "f0"] }, EFFECTS);
    expect([flagged(made.state, idOf(made.state, "f0"), "cannotTakeDamage"), flagged(made.state, idOf(made.state, "f0"), "cannotBeOptionallyEngaged")]).toEqual([false, false]);
  });
  it("300061:A:2 an undefended attack deals its damage to the hero, not to the beacon", () => {
    const state = SPEC({ staging: RECLAIM, engaged: ["300035"] }, attack("300035", { shadow: "300061", undefended: true }));
    expect([damageOf(state), damageOf(state, "dh1")]).toEqual([0, 4]);
  });
  it("300059:A:2 the players do not lose one point short of the hit points: 4 of 5 for one player, 7 of 8 for two", () => {
    const one = SPEC({ phase: "Combat", staging: [{ code: BEACON, damage: 3 }, "f3"] }, endPhase);
    expect([damageOf(one), one.lost]).toEqual([4, false]);
    const two = SPEC({ seats: 2, phase: "Combat", staging: [{ code: BEACON, damage: 5 }, "f3", "f0"] }, endPhase);
    expect([damageOf(two), two.lost]).toEqual([7, false]);
  });
  it("300089:B:4 with the players in control the game goes on at the end of the phase", () => {
    expect(SPEC({ stage: STAGE_2, staging: DEFEND, phase: "Combat" }, endPhase).lost).toBeFalsy();
  });
  it("300089:B:3 a side quest other than Defend the Beacon chosen as the current quest reveals no encounter card", () => {
    const made = table({ phase: "Planning", stage: STAGE_2, timeCounters: 3, staging: [...DEFEND, "300038"], deck: ["f0", "f0"] }, EFFECTS);
    const choice = atQuestChoice(made);
    const strife = idOf(choice.state, "300038");
    const chosen = finish(send(choice, { type: "Choose", optionId: strife }, made.ctx), made.ctx);
    expect(chosen.state.encounterDeck.length, "the deck is as it was").toBe(2);
  });
});
