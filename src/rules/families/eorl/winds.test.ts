import { describe, expect, it } from "vitest";

import { idOf, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import type { Instruction } from "../../../catalog/boundary.ts";
import { ruleCause } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import { settle } from "../../engine/machine.ts";
import { pushEffectFrame } from "../../interpret/effect-frames.ts";

// Rules: rr.damage, rr.hit-points (data/rules/entries.json). Exhausting Winds (300028:A:1) on Ingold (4 hit points) and Celador (3), heroes of the Children of Eorl box.
const EXTRA = ["300001", "300002", "300028"];
const WINDS: readonly Instruction[] = [{ verb: "DamageOrExhaustEach", amount: 1 }];

function run(damage: Record<string, number>) {
  const made = tableFromLayout("ambush-at-erelas", { seats: 2, heroes: [{ code: "300001", seat: 0, damage: damage["300001"] ?? 0 }, { code: "300002", seat: 1, damage: damage["300002"] ?? 0 }], phase: "Encounter" } as never, { extra: EXTRA });
  const steps: EngineStep[] = [];
  const pushed = pushEffectFrame({ ...made.state, window: null, mode: "stopped" }, { frame: "forced", sourceId: idOf(made.state, "300001"), actor: 0, peril: false, effectId: "t:1", instructions: WINDS, cancel: null, blockCancel: null, cause: ruleCause("rr.damage") }, steps);
  const next = settle(pushed, made.ctx, steps);
  return { ingold: next.cards[idOf(next, "300001")], celador: next.cards[idOf(next, "300002")] };
}

describe("DamageOrExhaustEach (300028:A:1)", () => {
  it("deals 1 damage to each character with more than 1 hit point left and exhausts none of them", () => {
    const { ingold, celador } = run({});
    expect(ingold).toMatchObject({ damage: 1, exhausted: false });
    expect(celador).toMatchObject({ damage: 1, exhausted: false });
  });

  it("exhausts a character with 1 hit point left without damaging it, whatever player controls it", () => {
    const { ingold, celador } = run({ "300002": 2 });
    expect(ingold).toMatchObject({ damage: 1, exhausted: false });
    expect(celador).toMatchObject({ damage: 2, exhausted: true });
  });
});
