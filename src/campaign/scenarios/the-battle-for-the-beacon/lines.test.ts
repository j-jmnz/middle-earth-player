// Rules: rr.damage, rr.cancel, rr.forced, rr.shadow-effects, rr.immune, hrd.current-quest, mec108.time-x, rr.step-6-4-2 (data/rules/entries.json); ledger lines of The Battle for the Beacon (data/printed/oaths-of-the-rohirrim.json).
import { describe, expect, it } from "vitest";

import type { Effect } from "../../../catalog/boundary.ts";
import { EFFECTS } from "../../../effects/index.ts";
import { flagged, type ScenarioState } from "../../../rules/core/state.ts";
import type { PlayerIntent } from "../../../rules/engine/reduce.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { sendUnledgered } from "../../../../test/harness/player-table.ts";
import { codesIn, fight, finish, idOf, legalIntents, opened, resolveRecords, revealFromTop, run, send, start, tableFromLayout, type Layout, type Run } from "../../../../test/harness/scene-kit.ts";

// Moments of The Battle for the Beacon that a spec row cannot hold: the Beacon's hit points for one, two and three players and the loss that waits for the Response, the side quest's cancel and its flips, the control of the beacon after each flip, a real cancel, the
// mark of Surprise Attack, the limits of Narrow Stair, Time 3 over three rounds and the stage that is not heard the round it is revealed. The stand-in heroes have 2 Willpower, 2 Attack, 2 Defense and 6 hit points; every seat starts at threat 28. The Beacon has 2 plus 3 hit points for each player.
const ID = "the-battle-for-the-beacon";
const BEACON = "300059";
const QUEST = "300070";
const HOST = "300060";
const STAGE_2 = "300089";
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
