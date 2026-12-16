// When the table decides about Since your last move (visit.ts): once when it is first live in a visit, and again only after a real gap.
import { describe, expect, it } from "vitest";

import { FRESH_VISIT, REAL_GAP_MS, stepVisit, type Visit } from "./visit";

describe("stepVisit", () => {
  it("waits while the table is not live, and decides the first time it is, whenever that is", () => {
    const connecting = stepVisit(FRESH_VISIT, false, 100);
    expect(connecting).toEqual({ visit: { decided: false, lostAt: 100 }, act: "wait" });
    expect(stepVisit(connecting.visit, false, 900).visit.lostAt).toBe(100);
    expect(stepVisit(connecting.visit, true, 1_000_000)).toEqual({ visit: { decided: true, lostAt: null }, act: "decide" });
    expect(stepVisit(FRESH_VISIT, true, 5)).toEqual({ visit: { decided: true, lostAt: null }, act: "decide" });
  });

  it("only moves the shown number forward while the table stays live", () => {
    const live: Visit = { decided: true, lostAt: null };
    expect(stepVisit(live, true, 10)).toEqual({ visit: live, act: "mark" });
  });

  it("does not decide again after a drop shorter than the real gap: its moves came live", () => {
    const lost = stepVisit({ decided: true, lostAt: null }, false, 1_000);
    expect(lost.act).toBe("wait");
    expect(stepVisit(lost.visit, true, 1_000 + REAL_GAP_MS - 1)).toEqual({ visit: { decided: true, lostAt: null }, act: "mark" });
  });

  it("decides again when the table is live after a real gap", () => {
    const lost = stepVisit({ decided: true, lostAt: null }, false, 1_000);
    expect(stepVisit(lost.visit, true, 1_000 + REAL_GAP_MS)).toEqual({ visit: { decided: true, lostAt: null }, act: "decide" });
  });
});
