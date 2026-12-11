// Rules: rr.forced, rr.objective-cards, rr.replacement-effects, rr.cannot, rr.first-player (data/rules/entries.json); ledger lines 306192:A:3, 306193:A:1, 306193:A:2, 306193:B:1, 306193:B:2, 306194:A:2, 306195:A:2, 306208:B:2, 306202:A:2, 306197:A:1.
import { describe, expect } from "vitest";

import { answer, endPhase, quest, respond, type Act } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { finish, idOf, resolveRecords, run, type Layout } from "../../../../test/harness/scene-kit.ts";
import { answering, damageOf, ISEN, isenTable, tokensOn } from "../../../../test/scenarios/blood-in-the-isen/moments.ts";
import type { Effect } from "../../../catalog/boundary.ts";
import { modifiedStat } from "../../../rules/core/modified-stat.ts";
import { updateCard } from "../../../rules/core/state.ts";

// The tokens of the Fords objective, played with the records of the scenario: the end of the planning phase on both sides, Grimrede's tax, the caps of West Bank and stage 2B, and the token Ealdwulf takes.
const PLANNING = { stage: "306207", side: "A", phase: "Planning" } as const satisfies Layout;
// `lenient` skips a Response nobody offers and an answer nobody asks for: the run of a `lineSpec` without the records of its line, where the expectation says what is missing (test/harness/card-spec-play.ts).
const played = (layout: Layout, act: Act | readonly Act[], effects: readonly Effect[], line?: string) => playedLayout(ISEN, layout, act, effects, line != null && !effects.some((effect) => effect.lines.includes(line)));

// The end of the planning phase played for real: the phase ends, the Forced effect of the objective resolves, and the choices it opens are answered by `answers`.
const planningEnds = (layout: Layout, effects: readonly Effect[], ...answers: string[]) => {
  const { pick, asked } = answering(...answers);
  const done = played(layout, endPhase, effects);
  return { state: finish(done.run, done.table.ctx, pick).state, asked };
};

describe("Narrow Crossing and Grimrede's tax", () => {
  lineSpec("306194:A:2", "with Grimrede in play the first player decides for the group: reduce makes the 3 tokens 2, and no hero is hurt", (effects) => {
    const { state, asked } = planningEnds({ ...PLANNING, seats: 2, staging: ["306193", "306194"] }, effects, "reduce");
    expect(asked[0]).toEqual(["pay", "reduce"]);
    expect(tokensOn(state, "306193")).toBe(2);
    expect(Object.values(state.cards).filter((card) => card.damage > 0)).toEqual([]);
  });

  lineSpec("306194:A:2", "paying makes all 3 tokens arrive and each player deals 1 damage to an undamaged character they control", (effects) => {
    const { state } = planningEnds({ ...PLANNING, seats: 2, staging: ["306193", "306194"] }, effects, "pay", "dh2");
    expect(tokensOn(state, "306193")).toBe(3);
    expect([damageOf(state, "dh1"), damageOf(state, "dh2"), damageOf(state, "dh3")]).toEqual([0, 1, 1]);
  });
});

describe("the tax and the caps on the other placements", () => {
  lineSpec("306194:A:2", "a player with no undamaged character cannot pay: the tax is not offered and the tokens are reduced by 1", (effects) => {
    const t = isenTable({ ...PLANNING, seats: 2, staging: ["306193", "306194"] }, effects);
    const hurt = updateCard(t.state, idOf(t.state, "dh3"), { damage: 1 });
    const { pick, asked } = answering();
    const out = resolveRecords(hurt, t.ctx, "306193", "forced", idOf(hurt, "306193"), pick);
    expect(asked, "the one option left is taken without a question").toEqual([]);
    expect(tokensOn(out.state, "306193")).toBe(2);
    expect(Object.values(out.state.cards).filter((card) => card.damage > 0).map((card) => card.code), "no one paid").toEqual(["dh3"]);
  });

  lineSpec("306194:A:2", "the tax is asked when the cap of West Bank makes both answers place the same tokens: the players may want the damage, and paying deals it", (effects) => {
    const at = (resources: number, ...answers: string[]) => planningEnds({ ...PLANNING, seats: 2, staging: [{ code: "306193", resources }, "306195", "306194"] }, effects, ...answers);
    const reduced = at(8, "reduce");
    expect(reduced.asked[0], "room 2: the question is asked").toEqual(["pay", "reduce"]);
    expect(tokensOn(reduced.state, "306193")).toBe(10);
    expect(Object.values(reduced.state.cards).filter((card) => card.damage > 0), "no one is hurt").toEqual([]);
    const paid = at(8, "pay", "dh2");
    expect(tokensOn(paid.state, "306193"), "paying places the same 2 tokens").toBe(10);
    expect([damageOf(paid.state, "dh1"), damageOf(paid.state, "dh2"), damageOf(paid.state, "dh3")], "and deals the damage").toEqual([0, 1, 1]);
    expect(at(9, "reduce").asked[0], "room 1").toEqual(["pay", "reduce"]);
    expect(at(7, "reduce").asked[0], "room 3: paying lets the third token stay").toEqual(["pay", "reduce"]);
  });

  lineSpec("306202:A:2", "the Response of North-South Road places 1 token on the Fords objective when it is explored", (effects) => {
    const done = played({ stage: "306207", side: "A", active: { code: "306202", progress: 1 }, staging: ["306193"] }, [quest("success"), respond("306202")], effects, "306202:A:2");
    expect(tokensOn(done.run.state, "306193")).toBe(1);
  });

  lineSpec("306194:A:2", "the tax is asked for the 1 token of the Response too: reducing it by 1 leaves none", (effects) => {
    const done = played({ stage: "306207", side: "A", active: { code: "306202", progress: 1 }, staging: ["306193", "306194"] }, [quest("success"), respond("306202"), answer("reduce")], effects, "306194:A:2");
    expect(tokensOn(done.run.state, "306193")).toBe(0);
  });

  lineSpec("306202:A:2", "the Response is offered below the cap of West Bank (9 of 10) and not at the cap, where it could change nothing", (effects) => {
    const at = (resources: number) => played({ stage: "306207", side: "A", active: { code: "306202", progress: 2 }, staging: [{ code: "306193", resources }, "306195"] }, [quest("success"), respond("306202")], effects, "306202:A:2");
    expect(tokensOn(at(9).run.state, "306193")).toBe(10);
    // At the cap the Response is not offered: the run without the records skips it, and with them the kit refuses to use it.
    expect(() => playedLayout(ISEN, { stage: "306207", side: "A", active: { code: "306202", progress: 2 }, staging: [{ code: "306193", resources: 10 }, "306195"] }, [quest("success"), respond("306202")], effects)).toThrow("no Response of 306202 is offered");
  });
});

describe("the caps of Narrow Crossing", () => {
  const at = (layout: Layout, effects: readonly Effect[]) => {
    const t = isenTable({ phase: "Planning", staging: [], ...layout }, effects);
    return resolveRecords(t.state, t.ctx, "306193", "forced", idOf(t.state, "306193"));
  };

  lineSpec("306195:A:2", "with West Bank in play the objective stops at 10 tokens at the end of two planning phases in a row", (effects) => {
    const t = isenTable({ ...PLANNING, staging: [{ code: "306193", resources: 7 }, "306195"] }, effects);
    const first = resolveRecords(t.state, t.ctx, "306193", "forced", idOf(t.state, "306193"));
    expect(tokensOn(first.state, "306193")).toBe(10);
    const second = resolveRecords({ ...first.state, phase: "Planning" }, t.ctx, "306193", "forced", idOf(first.state, "306193"));
    expect(tokensOn(second.state, "306193")).toBe(10);
  });

  lineSpec("306208:B:2", "in stage 2B the objective stops at 15 tokens, and at 10 while West Bank is in play too (the least cap)", (effects) => {
    expect(tokensOn(at({ stage: "306208", side: "B", staging: [{ code: "306193", resources: 13 }] }, effects).state, "306193")).toBe(15);
    expect(tokensOn(at({ stage: "306208", side: "B", staging: [{ code: "306193", resources: 9 }, "306195"] }, effects).state, "306193")).toBe(10);
    expect(tokensOn(at({ stage: "306207", side: "A", staging: [{ code: "306193", resources: 13 }] }, effects).state, "306193"), "no cap in stage 1").toBe(16);
    // The cap is for side A: once the objective is turned over a placement is not cut.
    const t = isenTable({ stage: "306208", side: "B", staging: [{ code: "306193", resources: 14 }] }, effects);
    expect(tokensOn(run(t, run(t, t.state, { verb: "FlipFords" }), { verb: "PlaceFordsTokens", amount: 3 }), "306193")).toBe(17);
  });
});

describe("Hasty Pursuit, side B, and Ealdwulf", () => {
  // The objective turned over with 4 tokens at the end of a planning phase; Ealdwulf in the staging area unless `ealdwulf` is false, and 4 allies of cost 1 (the check counts 4 against the tokens left).
  const sideB = (effects: readonly Effect[], ealdwulf = true) => {
    const t = isenTable({ stage: "306209", side: "B", phase: "Planning", play: ["ally", "ally", "ally", "ally"], staging: [{ code: "306193", resources: 4 }, ...(ealdwulf ? ["306192"] : [])] }, effects);
    return { t, state: run(t, t.state, { verb: "FlipFords" }) };
  };
  const planningEnd = (effects: readonly Effect[], ealdwulf = true) => {
    const { t, state } = sideB(effects, ealdwulf);
    return resolveRecords(state, t.ctx, "306193", "forced", idOf(state, "306193")).state;
  };

  lineSpec("306192:A:3", "a token removed from Hasty Pursuit moves to Ealdwulf (4 tokens: 3 left and 1 on him), and is gone while he is not in play", (effects) => {
    const done = planningEnd(effects);
    expect([tokensOn(done, "306193"), tokensOn(done, "306192")]).toEqual([3, 1]);
    expect(tokensOn(planningEnd(effects, false), "306193")).toBe(3);
  });

  lineSpec("306192:A:2", "the token he takes is +2 hit points for him", (effects) => {
    const done = planningEnd(effects);
    const { t } = sideB(effects);
    expect(modifiedStat(done, done.cards[idOf(done, "306192")]!, "hitPoints", t.ctx.cards)).toBe(10);
  });

  lineSpec("306193:B:1", "at the end of the planning phase the first player removes 1 token from Hasty Pursuit", (effects) => {
    expect(tokensOn(planningEnd(effects, false), "306193")).toBe(3);
  });

  lineSpec("306193:B:2", "after the removal the player whose cards cost more than the tokens left raises their threat by the difference (4 cost, 3 tokens: 1)", (effects) => {
    expect(planningEnd(effects, false).seats[0]?.threat).toBe(29);
  });

  lineSpec("306193:A:2", "the total printed cost counts the cards in play the player controls: heroes and a card in the hand count 0 (2 allies, 1 token on side A after 3 placed: no raise)", (effects) => {
    const t = isenTable({ ...PLANNING, staging: ["306193"], play: ["ally", "ally"], hand: ["event", "event"] }, effects);
    const out = resolveRecords(t.state, t.ctx, "306193", "forced", idOf(t.state, "306193"));
    expect(tokensOn(out.state, "306193")).toBe(3);
    expect(out.state.seats[0]?.threat).toBe(28);
    const rich = isenTable({ ...PLANNING, staging: ["306193"], play: ["ally", "ally", "ally", "ally", "ally"] }, effects);
    expect(resolveRecords(rich.state, rich.ctx, "306193", "forced", idOf(rich.state, "306193")).state.seats[0]?.threat, "5 cost against 3 tokens").toBe(30);
  });
});
