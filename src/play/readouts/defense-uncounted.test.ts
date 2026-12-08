// Rules: rr.step-6-8-3 (data/rules/entries.json).
// The attack readout shows the Defense the engine counts (countsDefense, families/attack/strike.ts): 0 for an enemy that does not count its
// Defense against the attack (Deeping Bowman, 300005:A:2), as strikeEnemy deals the damage.
import { beforeAll, describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { definePrinted } from "../../rules/core/printed.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import { starterBase } from "../../../test/scenarios/a-shadow-of-the-past/starter-scene.ts";
import { loadPrinted } from "../../../test/harness/catalog.ts";
import { idsOf, send } from "../../../test/harness/scene.ts";
import { combat, playerTableFor } from "../../../test/harness/player-table.ts";
import { readoutFor } from "./readout.ts";

const HERUBRAND = "300004";
const BOWMAN = "300005";
// A stand-in enemy with Defense 2 that engages nobody.
const FRAIL = "frail";

let base: Awaited<ReturnType<typeof starterBase>>;
const table = playerTableFor(() => base);

beforeAll(async () => {
  const starter = await starterBase();
  const cards = new Map([...starter.cards, ...(await loadPrinted([HERUBRAND, BOWMAN]))]);
  cards.set(FRAIL, definePrinted({ code: FRAIL, name: "Frail", type: "enemy", threat: 2, engagementCost: 50, attack: 1, defense: 2, health: 2 }));
  base = { ...starter, cards };
});

describe("the attack readout and an uncounted Defense", () => {
  it("300005:A:2 shows Defense 0 against the enemy Deeping Bowman chose, and 2 before", () => {
    const tab = table(EFFECTS, { heroes: [{ code: HERUBRAND, seat: 0 }], allies: [{ code: BOWMAN, seat: 0 }], engaged: [{ code: FRAIL, seat: 0 }] });
    const [frail, herubrand] = [idsOf(tab, FRAIL), idsOf(tab, HERUBRAND)];
    const shown = (state: ScenarioState) =>
      readoutFor({ ...state, pendingStrike: { seat: 0, enemyId: frail, attackerIds: [herubrand] } }, tab.ctx, null, null, (id) => id)?.stats.find((stat) => stat.icon === "defense")?.value;
    const before = combat(tab.state, tab);
    expect(shown(before.state)).toBe(2);
    const after = send(before, { type: "Trigger", cardId: idsOf(tab, BOWMAN), effectId: "300005:action:1" }, tab.ctx);
    expect(shown(after.state)).toBe(0);
  });
});
