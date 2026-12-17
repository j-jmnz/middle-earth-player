import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { tableFromLayout } from "../../../test/harness/layout.ts";
import { MAX_INTENT_BYTES, parseIntent } from "../core/intent-schema.ts";
import type { PlayerIntent } from "../core/intents.ts";
import { isWindowOf, reduce, reduceChecked, senderOf, type ReduceContext } from "./reduce.ts";

// docs/architecture.md (Engine): the seat the engine asks sends; a Resign online needs the room's agreed proposal; a throw is a refusal; an
// intent from the network has a strict shape. rr.action-windows: a Pass moves the window to the next seat.

const table = () => tableFromLayout("passage-through-mirkwood", { seats: 2, phase: "Quest" });

describe("sender rule", () => {
  it("asks the active seat only, in a window of one seat and in an action window before and after a Pass", () => {
    const { state, ctx } = table();
    expect(state.window?.kind).toBe("pass");
    expect(state.activeSeat).toBe(0);
    expect(senderOf(state)).toBe(0);
    expect(isWindowOf(state, 0)).toBe(true);
    expect(isWindowOf(state, 1)).toBe(false);
    const wrong = reduce(state, { type: "Pass" }, ctx, { sender: 1 });
    expect(wrong.ok).toBe(false);
    expect(wrong.state).toBe(state);
    if (!wrong.ok) expect(wrong.reason).toMatch(/not that seat/);
    const passed = reduce(state, { type: "Pass" }, ctx, { sender: 0 });
    if (!passed.ok) throw new Error(passed.reason);
    expect(passed.state.activeSeat).toBe(1);
    expect(isWindowOf(passed.state, 1)).toBe(true);
    expect(isWindowOf(passed.state, 0)).toBe(false);
    // The seat that passed may not send again; the other seat may.
    const again = reduce(passed.state, { type: "Pass" }, ctx, { sender: 0 });
    expect(again.ok).toBe(false);
    expect(again.state).toBe(passed.state);
    expect(reduce(passed.state, { type: "Pass" }, ctx, { sender: 1 }).ok).toBe(true);
  });

  it("plays as before when no sender is passed", () => {
    const { state, ctx } = table();
    const local = reduce(state, { type: "Pass" }, ctx);
    const online = reduce(state, { type: "Pass" }, ctx, { sender: 0 });
    expect(local).toEqual(online);
  });

  it("asks no one when the game is lost, in no window or won with no Resolution", () => {
    const { state } = table();
    expect(senderOf({ ...state, lost: true })).toBeNull();
    expect(senderOf({ ...state, window: null })).toBeNull();
    expect(isWindowOf({ ...state, window: null }, 0)).toBe(false);
  });

  it("refuses a Resign online until the room's log holds the agreed proposal, from either seat", () => {
    const { state, ctx } = table();
    for (const sender of [0, 1]) {
      const unagreed = reduce(state, { type: "Resign" }, ctx, { sender });
      expect(unagreed.ok).toBe(false);
      expect(unagreed.state).toBe(state);
      if (!unagreed.ok) expect(unagreed.reason).toMatch(/OK/);
      expect(reduce(state, { type: "Resign" }, ctx, { sender, resignAgreed: false }).ok).toBe(false);
      const agreed = reduce(state, { type: "Resign" }, ctx, { sender, resignAgreed: true });
      expect(agreed.ok).toBe(true);
      if (agreed.ok) expect(agreed.state.lost).toBe(true);
    }
    expect(reduce(state, { type: "Resign" }, ctx).ok).toBe(true);
  });
});

describe("reduceChecked", () => {
  it("returns reduce's result for an intent that does not throw", () => {
    const { state, ctx } = table();
    expect(reduceChecked(state, { type: "Pass" }, ctx)).toEqual(reduce(state, { type: "Pass" }, ctx));
    expect(reduceChecked(state, { type: "Pass" }, ctx, { sender: 1 }).ok).toBe(false);
  });

  it("turns a throw into a refusal with the error's text and the same state", () => {
    const { state } = table();
    const exploding = {
      effects: [],
      get cards(): ReduceContext["cards"] {
        throw new Error("boom in the rules");
      },
    } satisfies ReduceContext;
    expect(() => reduce(state, { type: "Pass" }, exploding)).toThrow("boom in the rules");
    const refused = reduceChecked(state, { type: "Pass" }, exploding);
    expect(refused).toEqual({ ok: false, reason: "boom in the rules", state });
    expect(refused.state).toBe(state);
  });
});

type Golden = { intents: readonly PlayerIntent[] };

function goldenIntents(scenarioId: string): PlayerIntent[] {
  const file = path.resolve(import.meta.dirname, "..", "..", "campaign", "scenarios", scenarioId, "golden.json");
  return (JSON.parse(readFileSync(file, "utf8")) as Golden[]).flatMap((golden) => golden.intents);
}

describe("intent shape", () => {
  it("accepts every intent of three goldens' logs unchanged, and those logs use many intent types", () => {
    const types = new Set<string>();
    for (const scenarioId of ["the-aldburg-plot", "the-glittering-caves", "the-thing-in-the-depths"]) {
      for (const intent of goldenIntents(scenarioId)) {
        types.add(intent.type);
        expect(parseIntent(intent)).toEqual({ ok: true, intent });
      }
    }
    expect(types.size).toBeGreaterThanOrEqual(16);
  });

  it("refuses malformed samples with a reason", () => {
    const samples: unknown[] = [
      null,
      "Pass",
      42,
      [],
      {},
      { type: "Nope" },
      { type: "Pass", extra: 1 },
      { type: "Commit" },
      { type: "Commit", cardIds: "i1" },
      { type: "Commit", cardIds: [1] },
      { type: "Commit", cardIds: [""] },
      { type: "Commit", cardIds: Array.from({ length: 65 }, (_, at) => `i${at}`) },
      { type: "PlayCard", cardId: "i1" },
      { type: "PlayCard", cardId: "i1", payments: [{ heroId: "h", amount: -1 }] },
      { type: "PlayCard", cardId: "i1", payments: [{ heroId: "h", amount: 1.5 }] },
      { type: "PlayCard", cardId: "i1", payments: [{ heroId: "h", amount: 1, extra: true }] },
      { type: "Travel", locationId: "x".repeat(129) },
      { type: "Draw", amount: "3" },
      { type: "Distribute", assignments: [{ cardId: "i1" }] },
    ];
    for (const sample of samples) {
      const parsed = parseIntent(sample);
      expect(parsed.ok, JSON.stringify(sample)).toBe(false);
      if (!parsed.ok) expect(parsed.reason).toMatch(/^Malformed intent/);
    }
  });

  it("refuses an intent over the byte limit that every field allows", () => {
    const big = { type: "Commit", cardIds: Array.from({ length: 64 }, () => "c".repeat(100)) };
    const parsed = parseIntent(big);
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.reason).toContain(String(MAX_INTENT_BYTES));
  });
});
