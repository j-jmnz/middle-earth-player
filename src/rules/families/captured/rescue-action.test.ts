// Rules: rr.limits, mec108.captured-cards, rr.triggered-ability, rr.then (data/rules/entries.json); ledger lines 904103:A:2, 904104:A:2, 904209:A:2.
// The Planning Action the Escape from Mount Gram Nightmare cards give (Limit once per round) and the Limit 1 per quest of Barren and Desolate, on tables built from data/ by the layout kit.
import { describe, expect, it } from "vitest";

import { legalIntents } from "../../engine/reduce.ts";
import { spawn } from "../../core/zones.ts";
import { drive, idOf, opened, resolveRecords, send, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import { capturedUnder } from "./pile.ts";

const gram = (layout: Parameters<typeof tableFromLayout>[1] = {}) => tableFromLayout("escape-from-mount-gram", layout);
const offers = (made: ReturnType<typeof opened>, ctx: ReturnType<typeof gram>["ctx"], effectId: string): boolean => legalIntents(made.state, ctx).some((intent) => intent.type === "Trigger" && intent.effectId === effectId);

describe("904104:A:2 Prison Cell: Limit once per round", () => {
  it("904104:A:2 the Action is offered while it is the active location and not a second time in the same round", () => {
    const t = gram({ phase: "Planning", active: "904104" });
    const cell = idOf(t.state, "904104");
    const one = spawn(t.state, "10179", { zone: "captured", hostId: cell, seat: 0 }, "down");
    const two = spawn(one.state, "10179", { zone: "captured", hostId: cell, seat: 0 }, "down");
    const start = opened(t, two.state);
    expect(offers(start, t.ctx, "904104:action:1")).toBe(true);
    const used = drive(t, send(start, { type: "Trigger", cardId: cell, effectId: "904104:action:1" }, t.ctx), (state) => capturedUnder(state, cell).length < 2);
    expect(capturedUnder(used.state, cell)).toHaveLength(1);
    expect(offers(used, t.ctx, "904104:action:1"), "a second use in the same round").toBe(false);
  });

  it("904104:A:2 the Action is not offered while the Prison Cell is in the staging area", () => {
    const t = gram({ phase: "Planning", staging: ["904104"] });
    expect(offers(opened(t), t.ctx, "904104:action:1")).toBe(false);
  });
});

describe("904103:A:2 Prison Guard: Limit once per round", () => {
  it("904103:A:2 the Action is offered to the player engaged with it, once, and not again in the same round", () => {
    const t = gram({ phase: "Planning", engaged: ["904103"] });
    const guard = idOf(t.state, "904103");
    const one = spawn(t.state, "10179", { zone: "captured", hostId: guard, seat: 0 }, "down");
    const two = spawn(one.state, "10179", { zone: "captured", hostId: guard, seat: 0 }, "down");
    const start = opened(t, two.state);
    expect(offers(start, t.ctx, "904103:action:1")).toBe(true);
    const used = drive(t, send(start, { type: "Trigger", cardId: guard, effectId: "904103:action:1" }, t.ctx), (state) => capturedUnder(state, guard).length < 2);
    expect(capturedUnder(used.state, guard)).toHaveLength(1);
    expect(offers(used, t.ctx, "904103:action:1"), "a second use in the same round, again").toBe(false);
  });

  it("904103:A:2 the Action is not offered while the Prison Guard is in the staging area", () => {
    const t = gram({ phase: "Planning", staging: ["904103"] });
    expect(offers(opened(t), t.ctx, "904103:action:1")).toBe(false);
  });
});

describe("904209:A:2 Barren and Desolate: Limit 1 per quest", () => {
  const ettenmoors = (layout: Parameters<typeof tableFromLayout>[1] = {}) => tableFromLayout("across-the-ettenmoors", layout);

  it("904209:A:2 a second copy does not attach to a quest that holds one: the second use is for another side quest, or none", () => {
    const t = ettenmoors({ staging: ["10081"] });
    const first = resolveRecords(t.state, t.ctx, "904209", "whenRevealed");
    expect(first.state.cards[first.id]?.host).toBe(idOf(first.state, "10081"));
    const second = resolveRecords(first.state, t.ctx, "904209", "whenRevealed");
    expect(second.state.cards[second.id]?.zone).not.toBe("attached");
    const more = ettenmoors({ staging: ["10081", "10082"] });
    const again = resolveRecords(resolveRecords(more.state, more.ctx, "904209", "whenRevealed").state, more.ctx, "904209", "whenRevealed");
    expect(again.state.cards[again.id]?.host).toBe(idOf(again.state, "10082"));
  });
});
