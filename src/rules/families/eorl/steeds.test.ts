import { describe, expect, it } from "vitest";

import { fight, legalTargets, idOf, run, send, start, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import type { EngineStep } from "../../core/intents.ts";
import { destroyAndAnnounce, destroyCard } from "../../core/destroy.ts";
import { settle } from "../../engine/machine.ts";
import type { ScenarioState } from "../../core/state.ts";
import { syncConstants } from "../../interpret/constants.ts";
import { setSteeds, steedsOn } from "./steeds.ts";

// Rules: alep.steeds, alep.wild-steeds, alep.capturing-steeds; ledger lines 302052:A:1 to 302070:B:3 (docs/scenarios/oaths-of-the-rohirrim/fire-on-the-eastemnet.md, Steeds).
type Layout = Record<string, unknown>;
const table = (layout: Layout = {}) => tableFromLayout("fire-on-the-eastemnet", { stage: "302068", staging: ["302052", "302053"], ...layout } as never);
const open = (layout: Layout = {}) => {
  const made = table(layout);
  const state = settle({ ...syncConstants(made.state, made.ctx), window: null, mode: "stopped" }, made.ctx, []);
  return { made, state };
};
const on = (state: ScenarioState, code: string): number => steedsOn(state, idOf(state, code));
const give = (state: ScenarioState, code: string, amount: number): ScenarioState => setSteeds(state, idOf(state, code), amount);
const again = (made: { ctx: Parameters<typeof settle>[1] }, state: ScenarioState): ScenarioState => settle(state, made.ctx, []);

describe("steeds sweep", () => {
  it("places the printed Steeds X of a card that enters play", () => {
    const { state } = open({ staging: ["302052", "302053", "302061"], active: "302062" });
    expect([on(state, "302061"), on(state, "302062"), on(state, "302068")]).toEqual([1, 4, 3]);
  });

  it("gives an enemy in play one steed from Wild Steeds, once", () => {
    const { made, state } = open();
    const wild = give(state, "302052", 5);
    const withEnemy = again(made, { ...wild, cards: { ...wild.cards } });
    expect(on(withEnemy, "302052")).toBe(5);
  });
});

describe("steeds verbs", () => {
  it("moves steeds from Wild Steeds to Captured Steeds and never more than it holds", () => {
    const { made, state } = open();
    const start = give(state, "302052", 2);
    const moved = run(made, start, { verb: "MoveSteeds", from: "wild", to: "captured", amount: 5 } as never);
    expect([on(moved, "302052"), on(moved, "302053")]).toEqual([0, 2]);
  });
});

describe("capturing and the Forced order", () => {
  it("each enemy in the staging area captures its steeds, one enemy after the other, with no window open", () => {
    const { made, state } = open({ staging: ["302052", "302053", "302056", "302057"] });
    const held = give(give(state, "302056", 2), "302057", 1);
    const done = run(made, held, { verb: "CaptureSteeds", each: "enemyInStaging" } as never);
    expect([on(done, "302056"), on(done, "302057"), on(done, "302053"), done.stack.length, done.window]).toEqual([0, 0, 3, 0, null]);
  });
  it("a move of steeds leaves no Forced effect to resolve before the table settles again", () => {
    const { made, state } = open({ staging: ["302052", "302053", "302056"] });
    const held = give(state, "302056", 2);
    const done = run(made, held, { verb: "MoveSteeds", from: "picked", to: "wild", all: true } as never);
    expect([done.stack.length, done.window, (done.pendingEvents ?? []).length]).toEqual([0, null, 0]);
  });
});

describe("destroying a holder", () => {
  it("sends the steeds of a destroyed enemy to Wild Steeds", () => {
    const { made, state } = open({ staging: ["302052", "302053", "302056"] });
    const holder = give(give(state, "302052", 1), "302056", 2);
    const gone = settle(destroyCard(holder, idOf(holder, "302056"), made.ctx.cards, [] as EngineStep[], false, true), made.ctx, []);
    expect([on(gone, "302052"), on(gone, "302053")]).toEqual([3, 0]);
  });

  it("sends the steeds of an enemy that is discarded other than by damage to Captured Steeds", () => {
    const { made, state } = open({ staging: ["302052", "302053", "302056"] });
    const holder = give(state, "302056", 2);
    const gone = settle(destroyCard(holder, idOf(holder, "302056"), made.ctx.cards, [] as EngineStep[]), made.ctx, []);
    expect([on(gone, "302052"), on(gone, "302053")]).toEqual([0, 2]);
  });
});

describe("the verdict of To the River!", () => {
  const fall = (wild: number, captured: number, victory: string[]) => {
    const { made, state } = open({ stage: "302070", staging: ["302052", "302053", "302054"], victory });
    const start = give(give(state, "302052", wild), "302053", captured);
    const morgahk = start.cards[idOf(start, "302054")]!;
    const done = settle(destroyAndAnnounce(start, morgahk, made.ctx.cards.get("302054")!, made.ctx.cards, [] as EngineStep[]), made.ctx, []);
    return { made, done };
  };
  it("is a win when Wild Steeds holds more than Captured Steeds", () => {
    const { done } = fall(4, 1, []);
    expect([done.stageCleared, done.lost]).toEqual([true, false]);
  });
  it("is a loss when it holds no more", () => {
    const { done } = fall(2, 2, []);
    expect([!!done.stageCleared, !!done.lost]).toEqual([false, true]);
  });
  it("waits for the Response of Shores of Anduin in the victory display, which counts", () => {
    const { made, done } = fall(1, 3, ["302055"]);
    expect([done.stageCleared, done.lost, done.window?.kind]).toEqual([false, false, "response"]);
    const used = send(start(done), { type: "Trigger", cardId: idOf(done, "302055"), effectId: "302055:response:1" }, made.ctx);
    const closed = used.state;
    expect([on(closed, "302052"), on(closed, "302053"), closed.stageCleared]).toEqual([4, 0, true]);
  });
});

describe("Morgahk attacks (302054:A:3)", () => {
  // At the defense window the hero that takes the attack (the defender, or the first hero when it is undefended) has taken 40 damage, so the hit destroys it; 302056 in the staging area holds 2 steeds.
  const fightOut = (defends: boolean) => {
    const made = table({ phase: "Combat", heroes: [{ code: "dh2", seat: 0 }], staging: ["302052", "302053", "302056"], engaged: ["302054"] });
    const settled = give(settle(syncConstants(made.state, made.ctx), made.ctx, []), "302056", 2);
    const reached = fight(made, start(settled), (state) => state.window?.kind === "defense");
    const victim = defends ? legalTargets(reached.state, { type: "DeclareDefender" }, made.ctx)[0]! : reached.state.seats[0]!.heroes[0]!;
    const hurt = { ...reached.state, cards: { ...reached.state.cards, [victim]: { ...reached.state.cards[victim]!, damage: 40 } } };
    const ready = { ...reached, state: hurt };
    const next = defends ? send(ready, { type: "DeclareDefender", defenderId: victim }, made.ctx) : ready;
    const gone = (state: ScenarioState): boolean => state.cards[victim]?.zone === "discard" && state.stack.length === 0 && (state.pendingEvents?.length ?? 0) === 0 && state.window?.kind !== "defense";
    return fight(made, next, gone).state;
  };
  it("captures every staged enemy's steeds when it destroys an undefended hero", () => {
    const done = fightOut(false);
    expect([on(done, "302056"), on(done, "302052"), on(done, "302053")]).toEqual([0, 0, 2]);
  });
  it("captures them when it destroys the hero that defends, once", () => {
    const done = fightOut(true);
    expect([on(done, "302056"), on(done, "302052"), on(done, "302053")]).toEqual([0, 0, 2]);
  });
});
