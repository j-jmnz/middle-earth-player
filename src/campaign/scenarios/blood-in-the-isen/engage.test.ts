// Rules: rr.engagement-check, rr.optional-engagement, rr.cannot, rr.damage, rr.modifiers (data/rules/entries.json); ledger lines 306208:B:1, 306207:B:1 (docs/scenarios/oaths-of-the-rohirrim/blood-in-the-isen.md, Grimrede, West Bank and the enemies).
import { expect } from "vitest";

import { endPhase } from "../../../../test/harness/card-spec.ts";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { lineSpec } from "../../../../test/harness/line-spec.ts";
import { idOf, legalIntents, run, type Layout } from "../../../../test/harness/scene-kit.ts";
import { damageOf, engagedWith, ISEN, isenTable } from "../../../../test/scenarios/blood-in-the-isen/moments.ts";

// The engagement costs of stage 2B and the protections of Grimrede in stage 1B, played with the records of the scenario in the encounter phase (Wild Ravager has engagement cost 50, Grimrede 50).
lineSpec("306208:B:1", "enemies get -10 engagement cost (cost 50 engages a player at threat 40 at the check) and no player may engage one by choice (cost 50, threat 50: no Engage is offered)", (effects) => {
  const checked = playedLayout(ISEN, { stage: "306208", side: "B", phase: "Encounter", threat: [40, 40], staging: ["300034"] }, [endPhase], effects);
  expect(engagedWith(checked.run.state, "300034"), "engaged by the check").toBe(0);
  const optional = playedLayout(ISEN, { stage: "306208", side: "B", phase: "Encounter", threat: [50, 50], staging: ["300034"] }, [], effects);
  expect(optional.run.state.window?.kind).toBe("optionalEngage");
  expect(legalIntents(optional.run.state, optional.table.ctx).some((intent) => intent.type === "Engage")).toBe(false);
});

lineSpec("306207:B:1", "Grimrede cannot be optionally engaged (cost 50, threat 50: no Engage is offered)", (effects) => {
  const optional = playedLayout(ISEN, { stage: "306207", side: "B", phase: "Encounter", threat: [50, 50], staging: ["306194"] } as Layout, [], effects);
  expect(optional.run.state.window?.kind).toBe("optionalEngage");
  expect(legalIntents(optional.run.state, optional.table.ctx).some((intent) => intent.type === "Engage")).toBe(false);
});

lineSpec("306207:B:1", "Grimrede cannot take damage: 2 damage dealt to him leaves none on him", (effects) => {
  const t = isenTable({ stage: "306207", side: "B", staging: ["306194"] }, effects);
  const hit = run(t, t.state, { verb: "DamageCard", amount: 2, target: "self" }, { sourceId: idOf(t.state, "306194") });
  expect(damageOf(hit, "306194")).toBe(0);
});
