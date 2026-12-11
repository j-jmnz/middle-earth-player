// Rules: rr.effects, rr.cannot, rr.first-player (data/rules/entries.json); the Fords tokens of 306193 and Grimrede's tax (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md, The Fords objective).
import { expect, it } from "vitest";

import { syncConstants } from "../../../interpret/constants.ts";
import { idOf, resolveRecords, run, tableFromLayout } from "../../../../../test/harness/scene-kit.ts";
import type { Layout } from "../../../../../test/harness/scene-kit.ts";

const table = (layout: Layout) => {
  const t = tableFromLayout("blood-in-the-isen", { seats: 1, ...layout } as Layout);
  return { ...t, state: syncConstants(t.state, t.ctx) };
};
const tokens = (state: { cards: Record<string, { resources: number }> }, id: string) => state.cards[id]?.resources ?? 0;

it("PlaceFordsTokens puts the tokens on the objective", () => {
  const t = table({ staging: ["306193"] });
  expect(tokens(run(t, t.state, { verb: "PlaceFordsTokens", amount: 3 }), idOf(t.state, "306193"))).toBe(3);
});

it("PlaceFordsTokens places nothing when the objective is not in play", () => {
  const t = table({ staging: ["306195"] });
  expect(run(t, t.state, { verb: "PlaceFordsTokens", amount: 3 }).cards).toStrictEqual(t.state.cards);
});

it("fordsCap stops the tokens at the cap on side A and not on side B", () => {
  const t = table({ staging: [{ code: "306193", resources: 8 }, "306195"] });
  const id = idOf(t.state, "306193");
  expect(tokens(run(t, t.state, { verb: "PlaceFordsTokens", amount: 5 }), id), "10 at most").toBe(10);
  const flipped = run(t, t.state, { verb: "FlipFords" });
  expect(flipped.cards[id]?.face).toBe("B");
  expect(tokens(run(t, flipped, { verb: "PlaceFordsTokens", amount: 5 }), id), "no cap on side B").toBe(13);
});

// The Forced effect of side A (306193:A:1) places 3 tokens at the end of the planning phase, through the tax.
const placement = (layout: Layout, pick: (options: readonly string[]) => string) => {
  const t = table(layout);
  const id = idOf(t.state, "306193");
  const seen: (readonly string[])[] = [];
  const out = resolveRecords(t.state, t.ctx, "306193", "forced", id, (state) => {
    const options = state.window?.kind === "choose" ? state.window.options : [];
    seen.push(options);
    return pick(options);
  });
  return { state: out.state, id, seen, steps: out.steps };
};
const choosing = (wanted: string) => (options: readonly string[]) => (options.includes(wanted) ? wanted : (options[0] ?? ""));

it("placementTax: the group pays 1 damage each, or the number is 1 less", () => {
  const reduced = placement({ staging: ["306193", "306194"], phase: "Planning" }, choosing("reduce"));
  expect(reduced.seen[0], "the first player decides").toEqual(["pay", "reduce"]);
  expect(tokens(reduced.state, reduced.id)).toBe(2);
  const paid = placement({ staging: ["306193", "306194"], phase: "Planning" }, choosing("pay"));
  expect(tokens(paid.state, paid.id), "all 3 arrive").toBe(3);
  expect(Object.values(paid.state.cards).filter((card) => card.zone === "heroes" && card.damage === 1).length, "one hero hurt").toBe(1);
});

it("placementTax: nothing is asked while Grimrede is not in play", () => {
  const out = placement({ staging: ["306193"], phase: "Planning" }, choosing("pay"));
  expect(out.seen).toEqual([]);
  expect(tokens(out.state, out.id)).toBe(3);
});

it("removalToSelf: tokens removed from side B move to the holder", () => {
  const t = table({ staging: [{ code: "306193", resources: 4 }], engaged: [{ code: "306192", seat: 0 }] });
  const id = idOf(t.state, "306193");
  const holder = idOf(t.state, "306192");
  const sideA = run(t, t.state, { verb: "RemoveFordsTokens", amount: 2 });
  expect(tokens(sideA, id)).toBe(2);
  expect(tokens(sideA, holder), "side A: they are gone").toBe(0);
  const flipped = run(t, t.state, { verb: "FlipFords" });
  const out = run(t, flipped, { verb: "RemoveFordsTokens", amount: 3 });
  expect(tokens(out, id)).toBe(1);
  expect(tokens(out, holder), "side B: they move").toBe(3);
});

const fordsSteps = (layout: Layout, answer: string) => {
  const t = table(layout);
  const out = resolveRecords(t.state, t.ctx, "306193", "forced", idOf(t.state, "306193"), (state) => (state.window?.kind === "choose" && state.window.options.includes(answer) ? answer : (state.window?.kind === "choose" ? (state.window.options[0] ?? "") : "")));
  return out.steps.flatMap((step) => (step.kind === "fordsTokens" ? [step] : []));
};

it("PlaceFordsTokens writes a step with the number asked, the tax and the cap that cut it", () => {
  const plain = fordsSteps({ staging: ["306193"], phase: "Planning" }, "");
  expect(plain).toMatchObject([{ how: "placed", amount: 3, asked: 3 }]);
  expect(plain[0]).not.toHaveProperty("reduced");
  expect(plain[0]).not.toHaveProperty("cap");
  const taxed = fordsSteps({ staging: ["306193", "306194"], phase: "Planning" }, "reduce");
  expect(taxed).toMatchObject([{ how: "placed", amount: 2, asked: 3, reduced: true }]);
  const capped = fordsSteps({ staging: [{ code: "306193", resources: 9 }, "306195", "306194"], phase: "Planning" }, "reduce");
  expect(capped).toMatchObject([{ how: "placed", amount: 1, asked: 3, reduced: true, cap: 10 }]);
  const none = fordsSteps({ staging: [{ code: "306193", resources: 10 }, "306195"], phase: "Planning" }, "");
  expect(none).toMatchObject([{ how: "placed", amount: 0, asked: 3, cap: 10 }]);
});

it("RemoveFordsTokens writes a removed step, or a moved one naming Ealdwulf when side B's token goes to him", () => {
  const removed = fordsSteps({ staging: [{ code: "306193", resources: 2, upgraded: true }], phase: "Planning" }, "");
  expect(removed).toMatchObject([{ how: "removed", amount: 1 }]);
  const t = table({ staging: [{ code: "306193", resources: 2, upgraded: true }, "306192"], phase: "Planning" });
  const moved = resolveRecords(t.state, t.ctx, "306193", "forced", idOf(t.state, "306193")).steps.flatMap((step) => (step.kind === "fordsTokens" ? [step] : []));
  expect(moved).toMatchObject([{ how: "moved", amount: 1, to: idOf(t.state, "306192") }]);
});

it("FlipFords writes the flipsOver step of the objective", () => {
  const t = table({ staging: ["306193"] });
  const out = resolveRecords(t.state, t.ctx, "306209", "whenRevealed", undefined).steps;
  expect(out.some((step) => step.kind === "flipsOver" && step.cardId === idOf(t.state, "306193"))).toBe(true);
});

it("the log names Grimrede's line for the tax damage and the placement it reduces, and the check's own line for the threat raise", () => {
  const out = placement({ staging: ["306193", "306194"], phase: "Planning", play: ["ally", "ally", "ally", "ally", "ally", "ally"] }, choosing("pay"));
  const cited = (kind: string) => out.steps.filter((step) => step.kind === kind).map((step) => ("cause" in step ? JSON.stringify(step.cause) : ""));
  const tax = JSON.stringify({ effect: "306194:constant:2", line: "306194:A:2" });
  expect(cited("fordsTokens")).toEqual([tax]);
  expect(cited("damage")).toEqual([tax]);
  const raised = cited("threat");
  expect(raised.length).toBeGreaterThan(0);
  for (const cause of raised) expect(cause).toBe(JSON.stringify({ effect: "306193:forced:1", line: "306193:A:2" }));
});

it("a placement with no tax in play names the Forced effect's first line, the check its second", () => {
  const out = placement({ staging: ["306193"], phase: "Planning", play: ["ally", "ally", "ally", "ally", "ally", "ally"] }, choosing("pay"));
  const cause = (kind: string) => out.steps.filter((step) => step.kind === kind).map((step) => ("cause" in step ? (step.cause as { line?: string }).line : undefined));
  expect(cause("fordsTokens")).toEqual(["306193:A:1"]);
  for (const line of cause("threat")) expect(line).toBe("306193:A:2");
});
