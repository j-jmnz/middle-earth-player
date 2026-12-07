import { describe, expect, it } from "vitest";

import { idOf, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import type { Instruction } from "../../../catalog/boundary.ts";
import { ruleCause } from "../../core/cause.ts";
import type { EngineStep } from "../../core/intents.ts";
import type { ScenarioState } from "../../core/state.ts";
import { settle } from "../../engine/machine.ts";
import { pushEffectFrame } from "../../interpret/effect-frames.ts";

// Rules: dwd.ambush (data/rules/entries.json); ledger line 300087:B:1.
// CheckSubjectEngagement: the enemy the event is about makes engagement checks as an ambush enemy does. Sneaky Thief (300052) has engagement cost 19, Pillaging Swordsman (300049) 30 and Brigand Ringleader (300047) 0; every seat starts at threat 28.
const table = (layout: Record<string, unknown> = {}) => tableFromLayout("ambush-at-erelas", { stage: "300087", ...layout } as never);

function check(made: ReturnType<typeof table>, subject: string | undefined): ScenarioState {
  const steps: EngineStep[] = [];
  const instructions: readonly Instruction[] = [{ verb: "CheckSubjectEngagement" }];
  const pushed = pushEffectFrame({ ...made.state, window: null, mode: "stopped" }, { frame: "forced", sourceId: idOf(made.state, "300087"), actor: 0, peril: false, effectId: "t:1", instructions, cancel: null, blockCancel: null, cause: ruleCause("dwd.ambush"), ...(subject ? { subject } : {}) }, steps);
  return settle(pushed, made.ctx, steps);
}

describe("CheckSubjectEngagement (dwd.ambush)", () => {
  it("engages an enemy in the staging area whose engagement cost the first player's threat reaches", () => {
    const made = table({ staging: ["300052"] });
    const next = check(made, idOf(made.state, "300052"));
    expect(next.cards[idOf(next, "300052")]).toMatchObject({ zone: "engaged", controller: 0 });
  });

  it("leaves an enemy whose engagement cost is above every threat in the staging area", () => {
    const made = table({ staging: ["300049"] });
    expect(check(made, idOf(made.state, "300049")).cards[idOf(made.state, "300049")]?.zone).toBe("staging");
  });

  it("checks the players in turn from the first: the second player engages it when only their threat reaches the cost", () => {
    const made = table({ seats: 2, staging: ["300049"], threat: [20, 40] });
    expect(check(made, idOf(made.state, "300049")).cards[idOf(made.state, "300049")]).toMatchObject({ zone: "engaged", controller: 1 });
  });

  it("engages an enemy of cost 0 and does nothing for an enemy already engaged, or for an event with no subject", () => {
    const made = table({ staging: ["300047"], engaged: ["300052"] });
    expect(check(made, idOf(made.state, "300047")).cards[idOf(made.state, "300047")]?.zone).toBe("engaged");
    const after = check(table({ engaged: [{ code: "300052", seat: 0 }] }), undefined);
    expect(after.cards[idOf(after, "300052")]).toMatchObject({ zone: "engaged", controller: 0 });
  });
});
