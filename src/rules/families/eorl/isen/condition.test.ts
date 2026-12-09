// Rules: rr.damage, rr.quest-advancement, rr.printed (data/rules/entries.json); ledger lines 306193:A:2, 306193:B:2, 306194:A:2, 306197:A:1, 306200:A:2, 306203:A:1, 306208:B:3, 306209:B:1 (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md).
// The `isen` conditions, the Fords shortfall amount and the `hostedBy` pick filter.
import { expect, it } from "vitest";

import type { Condition } from "../../../../catalog/boundary.ts";
import { frameScope, resolveAmount } from "../../../interpret/amounts.ts";
import { syncConstants } from "../../../interpret/constants.ts";
import { holds } from "../../../interpret/conditions.ts";
import { matchesPick } from "../../../interpret/pick.ts";
import { updateCard } from "../../../core/state.ts";
import { tableFromLayout } from "../../../../../test/harness/scene-kit.ts";
import type { Layout } from "../../../../../test/harness/scene-kit.ts";

const table = (layout: Layout) => {
  const t = tableFromLayout("blood-in-the-isen", { seats: 1, ...layout } as Layout);
  return { ...t, state: syncConstants(t.state, t.ctx) };
};
const holdsNow = (t: ReturnType<typeof table>, condition: Condition, state = t.state) => holds(state, condition, { actor: 0, sourceId: null, returned: 0 }, t.ctx);

it("isen fordsTokens: true while the Fords objective holds a token", () => {
  const condition: Condition = { kind: "isen", where: "fordsTokens" };
  expect(holdsNow(table({ staging: [{ code: "306193", resources: 1 }] }), condition)).toBe(true);
  expect(holdsNow(table({ staging: ["306193"] }), condition)).toBe(false);
  expect(holdsNow(table({}), condition), "no objective in play").toBe(false);
  expect(holdsNow(table({ staging: ["306193"] }), { ...condition, is: false })).toBe(true);
});

it("isen everySeatUndamaged: each player controls an undamaged hero or ally", () => {
  const condition: Condition = { kind: "isen", where: "everySeatUndamaged" };
  const t = table({ seats: 2 });
  expect(holdsNow(t, condition)).toBe(true);
  const hurt = Object.values(t.state.cards).filter((card) => card.zone === "heroes" && card.controller === 1).reduce((state, card) => updateCard(state, card.id, { damage: 1 }), t.state);
  expect(holdsNow(t, condition, hurt), "the second player has none").toBe(false);
});

it("isen pointsLeft: the quest stage in play has quest points left", () => {
  const condition: Condition = { kind: "isen", where: "pointsLeft" };
  const t = table({ stage: "306208", side: "B" });
  expect(holdsNow(t, condition)).toBe(true);
  const stage = t.state.questStage ?? "";
  const full = updateCard(t.state, stage, { progress: 99 });
  expect(holdsNow(t, condition, full)).toBe(false);
});

it("fordsShortfall: the printed cost of what the player controls in play, less the tokens", () => {
  const costly = { staging: [{ code: "306193", resources: 1 }], play: ["ally", "attachment"], hand: ["c3"] };
  const t = table(costly as Layout);
  const scope = frameScope(t.state, 0, null);
  // The ally costs 1, the attachment 0; the card in hand does not count; the token is taken off.
  expect(resolveAmount(t.state, { fordsShortfall: true }, scope, t.ctx)).toBe(0);
  const bare = table({ staging: ["306193"], play: ["ally", "ally"] });
  expect(resolveAmount(bare.state, { fordsShortfall: true }, frameScope(bare.state, 0, null), bare.ctx), "2 cost, no tokens").toBe(2);
});

it("hostedBy: an attachment on an enemy or on a location, and not on a hero", () => {
  const t = table({ engaged: ["f0"], staging: ["place"], attached: [{ code: "attachment", to: "f0", encounter: true }, { code: "attachment", to: "place", encounter: true }] });
  const at = { seat: 0, sourceId: null };
  const attachments = Object.values(t.state.cards).filter((card) => card.code === "attachment");
  const hosted = attachments.filter((card) => card.host != null);
  expect(hosted.length).toBe(2);
  const onEnemy = attachments.filter((card) => matchesPick(t.state, card.id, { type: "attachment", control: "any", hostedBy: "enemy" }, at, t.ctx));
  const onLocation = attachments.filter((card) => matchesPick(t.state, card.id, { type: "attachment", control: "any", hostedBy: "location" }, at, t.ctx));
  expect(onEnemy.map((card) => t.state.cards[card.host ?? ""]?.code)).toEqual(["f0"]);
  expect(onLocation.map((card) => t.state.cards[card.host ?? ""]?.code)).toEqual(["place"]);
});
