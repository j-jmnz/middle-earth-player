// A seat's fault report (rooms/reports.ts, docs/architecture.md, Room server, Fault report): taken once for each fault, handed on as an effect, and held to its size and its count.
import { MAX_REPORT_BYTES, MAX_REPORTS_PER_SEAT } from "../src/campaign/online/protocol/index.ts";
import { describe, expect, it } from "vitest";

import { Harness, SPEC, startedGame } from "./test-kit.ts";

const fault = (n: number) => ({ kind: "difference" as const, n, reason: "digest" });
const report = (faults: ReturnType<typeof fault>[]) => ({
  version: 1 as const, scenarioId: SPEC.scenarioId, difficulty: "Normal", seed: 1, decks: [{}, {}] as [object, object], startN: 0, entries: [], digests: [], faults, stamp: { engine: 27, world: "ab" }, roomStamp: null,
});

describe("a fault report", () => {
  it("is acknowledged and handed on with the seat's public id", () => {
    const { h, alice } = startedGame();
    h.say(alice, { type: "report", report: report([fault(3)]) } as never);
    expect(h.last(alice, "reported")).toEqual({ type: "reported" });
    expect(h.reports).toHaveLength(1);
    expect(h.reports[0]?.publicId).toBe(alice.publicId);
  });

  it("is taken once for each fault, and again for a new one", () => {
    const { h, alice, bob } = startedGame();
    h.say(alice, { type: "report", report: report([fault(3)]) } as never);
    h.say(alice, { type: "report", report: report([fault(3)]) } as never);
    expect(h.last(alice, "refused")?.reason).toBe("no_change");
    expect(h.reports).toHaveLength(1);
    h.say(alice, { type: "report", report: report([fault(3), fault(5)]) } as never);
    expect(h.reports).toHaveLength(2);
    // The other seat reports the same fault for itself.
    h.say(bob, { type: "report", report: report([fault(3)]) } as never);
    expect(h.reports).toHaveLength(3);
  });

  it("stops at the limit for a seat", () => {
    const { h, alice } = startedGame();
    for (let n = 1; n <= MAX_REPORTS_PER_SEAT; n++) {
      h.advance(1000);
      h.say(alice, { type: "report", report: report([fault(n)]) } as never);
    }
    expect(h.reports).toHaveLength(MAX_REPORTS_PER_SEAT);
    h.advance(1000);
    h.say(alice, { type: "report", report: report([fault(99)]) } as never);
    expect(h.last(alice, "refused")?.reason).toBe("rate");
    expect(h.reports).toHaveLength(MAX_REPORTS_PER_SEAT);
  });

  it("is refused from a spectator and before the deal", () => {
    const lobby = new Harness();
    const a = lobby.client("alice");
    lobby.connect(a, { open: SPEC });
    lobby.say(a, { type: "report", report: report([fault(1)]) } as never);
    expect(lobby.last(a, "refused")?.reason).toBe("not_started");
    const { h, alice } = startedGame({ spec: { ...SPEC, options: { openHands: false, spectators: true } } });
    const watcher = h.client("watcher");
    h.connect(watcher);
    h.say(watcher, { type: "resume", last: 0, digest: null });
    h.say(watcher, { type: "report", report: report([fault(1)]) } as never);
    expect(h.last(watcher, "refused")?.reason).toBe("spectator");
    expect(h.reports).toHaveLength(0);
    expect(alice.closed).toBeNull();
  });

  it("is refused over the size limit", () => {
    const { h, alice } = startedGame();
    h.sayText(alice, JSON.stringify({ type: "report", report: { ...report([fault(1)]), entries: "x".repeat(MAX_REPORT_BYTES) } }));
    expect(h.reports).toHaveLength(0);
  });
});
