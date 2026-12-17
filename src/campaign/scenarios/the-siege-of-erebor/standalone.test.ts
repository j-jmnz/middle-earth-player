// Rules: rr.setup, easy-mode.easy-mode, alep.multiple-stages (data/rules/entries.json); ledger lines 502002:A:1, 502007:A:1, 502007:B:1.
import { beforeAll, describe, expect, it } from "vitest";

import { loadAnyScenario } from "../../../../scripts/data/load-scenarios.ts";
import { ereborStart, ereborWorld } from "../../../../test/scenarios/the-siege-of-erebor/game.ts";
import { send, start } from "../../../../test/harness/scene-kit.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { startScenario, type ReduceContext } from "../../../rules/engine/reduce.ts";

let ctx: ReduceContext;
beforeAll(async () => {
  ctx = (await ereborWorld("strong")).ctx;
});

// The game after the Setup, with the players' first Keep answered.
const dealt = (seats: 1 | 2, difficulty: "Easy" | "Normal"): ScenarioState => send(start(startScenario(ereborStart(seats, 1, difficulty), ctx)), { type: "Keep" }, ctx).state;
const assault = (state: ScenarioState) => Object.values(state.cards).find((card) => card.code === "502007");

// What is The Siege of Erebor's own in the standalone game. The cycle checks (a part of its cycle, no campaign card, playable, scored and recorded as a standalone run with nothing earned, the loss reasons) are the golden suite's
// (test/harness/golden-suite.ts, standalone: true); its Setup is the golden suite's opening check (golden.test.ts).
describe("The Siege of Erebor in the alep-standalone-scenarios cycle", () => {
  it("has no Nightmare deck", () => {
    expect(loadAnyScenario("the-siege-of-erebor").nightmare).toBeUndefined();
  });

  it("plays Eastern Assault on its Normal side and flips it on Easy (502002:A:1), with the same two stages' cards in play", () => {
    const normal = dealt(1, "Normal");
    const easy = dealt(1, "Easy");
    expect(assault(normal)?.face).toBe("A");
    expect(assault(easy)?.face).toBe("B");
    expect(assault(easy)?.zone).toBe("modeCard");
    expect(easy.siege?.easy).toBe(true);
    expect(normal.siege?.easy).toBe(false);
  });
});
