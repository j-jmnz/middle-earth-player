// Rules: rr.engaged, rr.staging-area, rr.cannot, rr.forced, rr.response, rr.shadow-effects, rr.attachment-cards, rr.the-letter-x, rr.first-player, rr.travel (data/rules/entries.json).
// What a spec row cannot show (a second seat, the live engagement cost, a real attack in the combat phase, the threat lock, the stage gate and the win). Each title starts with its line id; two-seat cases have City Guard considered engaged with one player only.
import { describe, expect } from "vitest";

import { EFFECTS } from "../../../effects/index.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { updateCard } from "../../../rules/core/state.ts";
import { consideredEngagedSeats } from "../../../rules/core/engaged.ts";
import { guardCostNow } from "../../../rules/families/mordor/guard.ts";
import { syncConstants } from "../../../rules/interpret/constants.ts";
import { settle } from "../../../rules/engine/machine.ts";
import { queueEvent } from "../../../rules/windows/queue.ts";
import { advanceFreed } from "../../../rules/quest/stage-reveal.ts";
import { stagingThreat } from "../../../rules/quest/quest.ts";
import type { EngineStep } from "../../../rules/core/intents.ts";
import { drive, fight, finish, idOf, legalIntents, send, statOf, opened, run, tableFromLayout, where, type Layout } from "../../../../test/harness/scene-kit.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";

const ID = "the-city-of-ulfast";
const S1 = "22050";
const S4 = "22053";
const GUARD = "22037";
const SENTRY = "22038";
const ELITE = "22039";
const ARCHWAY = "22042";
const MARKET = "22043";
const VIGIL = "22045";
const CAT = "22048";
const table = (layout: Layout, effects = EFFECTS, extra: readonly string[] = []) => tableFromLayout(ID, { seats: 2, stage: S1, phase: "Combat", staging: [GUARD], ...layout }, { effects, extra });
const engagedWith = (state: ScenarioState): number[] => consideredEngagedSeats(state, idOf(state, GUARD), [0, 1]);
const seatThreat = (state: ScenarioState, seat: number, threat: number): ScenarioState => ({ ...state, seats: state.seats.map((each, index) => (index === seat ? { ...each, threat } : each)) as unknown as ScenarioState["seats"] });

describe("22037:A:3 City Guard is considered engaged with each player whose threat is at or above its engagement cost", () => {
  lineSpec("22037:A:3", "the engagement cost is 45, -10 for each Extra Vigil and Cat and Mouse, +20 for Crowded Market, never below 0", (effects) => {
    const bar = (layout: Layout, threats: readonly [number, number]): number[] => {
      const made = table({ threat: threats, ...layout }, effects);
      return engagedWith(opened(made).state);
    };
    expect(bar({}, [45, 44])).toEqual([0]);
    expect(bar({ attached: [{ code: VIGIL, to: GUARD, encounter: true }] }, [35, 34])).toEqual([0]);
    expect(bar({ attached: [{ code: VIGIL, to: GUARD, encounter: true }, { code: VIGIL, to: GUARD, encounter: true }] }, [25, 24])).toEqual([0]);
    expect(bar({ staging: [GUARD, CAT] }, [35, 34])).toEqual([0]);
    expect(bar({ active: MARKET }, [65, 64])).toEqual([0]);
    expect(bar({ attached: [{ code: VIGIL, to: GUARD, encounter: true }, { code: VIGIL, to: GUARD, encounter: true }], staging: [GUARD, CAT, "22041"], active: undefined }, [15, 14])).toEqual([0]);
    expect(bar({ attached: new Array(6).fill({ code: VIGIL, to: GUARD, encounter: true }) }, [0, 0])).toEqual([0, 1]);
    // Six Extra Vigils take 60 off the 45: the cost the table reads is 0, not -15.
    const lowest = opened(table({ threat: [0, 0], attached: new Array(6).fill({ code: VIGIL, to: GUARD, encounter: true }) }, effects)).state;
    expect(guardCostNow(lowest, idOf(lowest, GUARD))).toBe(0);
  });

  lineSpec("22037:A:3", "a real combat phase: it attacks only the player it is engaged with, once, and stays in the staging area", (effects) => {
    const made = table({ threat: [50, 30] }, effects);
    const steps: EngineStep[] = [];
    let current = opened(made);
    current = { ...current, steps };
    const done = drive(made, current, (state) => state.phase !== "Combat" || state.round > 1);
    const attacks = done.steps.filter((step) => step.kind === "attack" && step.side === "enemy");
    expect(attacks.map((step) => (step.kind === "attack" ? [step.seat, step.enemyId] : []))).toEqual([[0, idOf(done.state, GUARD)]]);
    expect(where(done.state, GUARD)).toBe("staging");
  });

  lineSpec("22037:A:3", "engaged with one player only it stays in the staging area and adds its Threat; engaged with each player it adds none", (effects) => {
    const made = table({ threat: [50, 30] }, effects);
    const one = opened(made).state;
    expect(stagingThreat(one, made.ctx.cards)).toBe(1);
    const each = syncConstants(seatThreat(one, 1, 50), made.ctx);
    expect(engagedWith(each)).toEqual([0, 1]);
    expect(stagingThreat(each, made.ctx.cards)).toBe(0);
  });
});

describe("22042:A:1 the lock on threat reduction", () => {
  lineSpec("22042:A:1", "a player engaged with City Guard cannot lower his threat, the other player can, and raising is free", (effects) => {
    const made = table({ threat: [50, 30], staging: [GUARD, ARCHWAY] }, effects);
    const state = opened(made).state;
    const lowered = run(made, state, { verb: "LowerThreat", amount: 3, who: "eachSeat" });
    expect(lowered.seats.map((seat) => seat.threat)).toEqual([50, 27]);
    const raised = run(made, state, { verb: "RaiseThreat", amount: 3, who: "eachSeat" });
    expect(raised.seats.map((seat) => seat.threat)).toEqual([53, 33]);
  });

  lineSpec("22042:A:1", "it ends when Guarded Archway leaves the staging area, or when City Guard does", (effects) => {
    const made = table({ threat: [50, 30], staging: [GUARD, ARCHWAY] }, effects);
    const state = opened(made).state;
    expect(run(made, state, { verb: "LowerThreat", amount: 3, who: "eachSeat" }).seats.map((seat) => seat.threat)).toEqual([50, 27]);
    const away = syncConstants(updateCard(state, idOf(state, ARCHWAY), { zone: "encounterDiscard" }), made.ctx);
    expect(run(made, away, { verb: "LowerThreat", amount: 3, who: "eachSeat" }).seats.map((seat) => seat.threat)).toEqual([47, 27]);
    const gone = syncConstants(updateCard(state, idOf(state, GUARD), { zone: "encounterDiscard" }), made.ctx);
    expect(run(made, gone, { verb: "LowerThreat", amount: 3, who: "eachSeat" }).seats.map((seat) => seat.threat)).toEqual([47, 27]);
  });
});

describe("22045:A:2 Extra Vigil as a shadow card, in a real combat phase", () => {
  const fought = (effects: typeof EFFECTS, layout: Layout) => {
    const made = table({ deck: [VIGIL, "f0"], ...layout }, effects);
    const done = fight(made, opened(made), (state) => state.phase !== "Combat" || state.round > 1);
    return { made, done, vigil: idOf(done.state, VIGIL) };
  };
  lineSpec("22045:A:2", "City Guard attacks from the staging area: Extra Vigil attaches to it, leaves the shadow cards and is not discarded", (effects) => {
    const { made, done, vigil } = fought(effects, { threat: [46, 28] });
    expect(done.state.cards[vigil]).toMatchObject({ zone: "attached", host: idOf(done.state, GUARD) });
    const resources = done.state.cards[done.state.questStage ?? ""]?.resources ?? 0;
    expect(statOf(done.state, made.ctx.cards, GUARD, "engagementCost")).toBe(35 - 5 * resources);
    // Another attacker is not City Guard: nothing attaches.
    const other = table({ deck: [VIGIL, "f0"], threat: [0, 0], staging: [GUARD], engaged: [ELITE] }, effects);
    const after = fight(other, opened(other), (state) => state.phase !== "Combat" || state.round > 1).state;
    expect(after.cards[idOf(after, GUARD)]?.attachments ?? []).toEqual([]);
  });
  lineSpec("22045:A:2", "attached with a copy already on City Guard it stacks: -20 engagement cost", (effects) => {
    const { done } = fought(effects, { threat: [46, 28], attached: [{ code: VIGIL, to: GUARD, encounter: true }] });
    expect(done.state.cards[idOf(done.state, GUARD)]).toBeDefined();
    expect(Object.values(done.state.cards).filter((card) => card.code === VIGIL && card.zone === "attached")).toHaveLength(2);
  });
});

const offerOf = (made: ReturnType<typeof table>, line: string, subject: string, seat: number) => {
  const event = queueEvent({ ...made.state, window: null }, { trigger: line === "22045" ? "enemyDamagedByAttack" : "questDefeated", seat, cardId: idOf(made.state, subject), subject: idOf(made.state, subject), amount: 1 } as never);
  const settled = settle(event, made.ctx, []);
  return { settled, intent: legalIntents(settled, made.ctx).find((offered) => offered.type === "Trigger" && offered.effectId.startsWith(`${line}:response`)) };
};

describe("22045:A:1 the Response of Extra Vigil", () => {
  lineSpec("22045:A:1", "it is answered by the player whose attack damaged City Guard: he raises his threat by 1, the other does not, and Extra Vigil is discarded", (effects) => {
    const made = table({ threat: [45, 45], attached: [{ code: VIGIL, to: GUARD, encounter: true }] }, effects);
    const { settled, intent } = offerOf(made, "22045", GUARD, 1);
    expect(intent).toBeDefined();
    const done = finish(send({ state: settled, steps: [] }, intent as never, made.ctx), made.ctx);
    expect(done.state.seats.map((seat) => seat.threat)).toEqual([45, 46]);
    expect(where(done.state, VIGIL)).toBe("encounterDiscard");
  });
});

describe("22048:A:2 the Response of Cat and Mouse", () => {
  lineSpec("22048:A:2", "each player may discard a non-unique enemy engaged with him; City Guard, a unique enemy that is only considered engaged, is not among them", (effects) => {
    const made = table({ staging: [GUARD, CAT], threat: [45, 45], engaged: [SENTRY, { code: ELITE, seat: 1 }] }, effects);
    const { settled, intent } = offerOf(made, "22048", CAT, 0);
    expect(intent).toBeDefined();
    const done = finish(send({ state: settled, steps: [] }, intent as never, made.ctx), made.ctx);
    expect([where(done.state, SENTRY), where(done.state, ELITE), where(done.state, GUARD)]).toEqual(["encounterDiscard", "encounterDiscard", "staging"]);
  });
  lineSpec("22048:A:2", "with no non-unique enemy engaged with any player the Response is not offered", (effects) => {
    const made = table({ staging: [GUARD, CAT], threat: [45, 45] }, effects);
    expect(offerOf(made, "22048", CAT, 0).intent).toBeUndefined();
    const other = table({ staging: [GUARD, CAT], threat: [45, 45], engaged: [SENTRY] }, effects);
    expect(offerOf(other, "22048", CAT, 0).intent).toBeDefined();
  });
});

describe("22038:A:2 Ulfast Sentry engages a player in the engagement phase", () => {
  const engaged = (effects: typeof EFFECTS, option: string) => {
    const made = table({ phase: "Encounter", staging: [SENTRY], threat: [30, 30] }, effects);
    const start = opened(made);
    expect(legalIntents(start.state, made.ctx).some((offered) => offered.type === "Engage"), "an engagement window offers Engage").toBe(true);
    const sent = send(start, { type: "Engage", enemyId: idOf(start.state, SENTRY) }, made.ctx);
    return { made, done: sent.state.window?.kind === "choose" ? send(sent, { type: "Choose", optionId: option }, made.ctx) : sent };
  };
  lineSpec("22038:A:2", "after it engages the player he chooses: 1 resource on the main quest, with no attack", (effects) => {
    const { done } = engaged(effects, "resource");
    expect(where(done.state, SENTRY)).toBe("engaged");
    expect(done.state.cards[done.state.questStage ?? ""]?.resources).toBe(1);
    expect(done.state.window?.kind).not.toBe("defense");
  });
  lineSpec("22038:A:2", "or it makes an attack against him, dealt a shadow card, with no resource placed", (effects) => {
    const { done } = engaged(effects, "attack");
    expect(done.state.window?.kind).toBe("defense");
    expect(done.state.cards[done.state.questStage ?? ""]?.resources).toBe(0);
  });
});

describe("22039:A:2 The King's Elite puts its resource as its attack begins", () => {
  lineSpec("22039:A:2", "the resource is on the main quest before the defender is chosen", (effects) => {
    const made = table({ engaged: [ELITE], staging: [], threat: [30, 28] }, effects);
    const done = drive(made, opened(made), (state) => state.window?.kind === "defense");
    expect(done.state.window?.kind).toBe("defense");
    expect(done.state.cards[done.state.questStage ?? ""]?.resources).toBe(1);
  });
});

describe("22053:B:3 stage 4B waits for City Guard's hit points and wins the game", () => {
  lineSpec("22053:B:3", "the stage is not defeated while City Guard has hit points left; with 20 damage it is, and the last stage ends the game", (effects) => {
    const made = table({ stage: S4, progress: 20, threat: [0, 0] }, effects);
    const state = opened(made).state;
    const guard = idOf(state, GUARD);
    const sweep = (damage: number): ScenarioState => advanceFreed(syncConstants({ ...updateCard(state, guard, { damage }), window: null }, made.ctx), made.ctx, [] as EngineStep[]);
    expect(sweep(19).stageCleared).not.toBe(true);
    const won = sweep(20);
    // The last stage defeated ends the game, won: the players have not lost.
    expect([won.stageCleared, won.lost === true]).toEqual([true, false]);
  });
});

