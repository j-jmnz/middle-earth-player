// Rules: rr.forced, rr.quest-advancement, rr.damage (data/rules/entries.json); ledger lines 306209:B:2, 306209:B:3 (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md). The `threatLowered` event carries the amount the threat went down by.
import { expect, it } from "vitest";

import { syncConstants } from "../../../interpret/constants.ts";
import { finish, idOf, run, tableFromLayout } from "../../../../../test/harness/scene-kit.ts";
import type { Layout } from "../../../../../test/harness/scene-kit.ts";

const table = (layout: Layout) => {
  const t = tableFromLayout("blood-in-the-isen", { seats: 1, ...layout } as Layout);
  return { ...t, state: syncConstants(t.state, t.ctx) };
};
const damageOf = (state: ReturnType<typeof table>["state"]) => Object.values(state.cards).reduce((sum, card) => sum + card.damage, 0);

it("The Flight of Ealdwulf B:2: a player who lowers their threat by 2 assigns 2 damage among their characters", () => {
  const t = table({ stage: "306209", side: "B", play: ["ally"], threat: [30, 30] });
  const asked = run(t, t.state, { verb: "LowerThreat", amount: 2, who: "actor" }, { sourceId: idOf(t.state, "ally") });
  const out = finish({ state: asked, steps: [] }, t.ctx);
  expect(out.state.seats[0]?.threat).toBe(28);
  expect(damageOf(out.state)).toBe(2);
});

it("The Flight of Ealdwulf B:2: no damage while the threat does not go down", () => {
  const t = table({ stage: "306209", side: "B", play: ["ally"], threat: [0, 0] });
  const out = finish({ state: run(t, t.state, { verb: "LowerThreat", amount: 2, who: "actor" }, { sourceId: idOf(t.state, "ally") }), steps: [] }, t.ctx);
  expect(damageOf(out.state)).toBe(0);
});
