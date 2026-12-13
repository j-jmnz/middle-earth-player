import { it } from "vitest";
import { play } from "../harness/card-spec-play.ts";
it("dbg", async () => {
  const { EFFECTS } = await import("../../src/effects/index.ts");
  const eff = EFFECTS.map((e) => (e.id === "501030:shadow:1" ? { ...e, instructions: [{ verb: "ModifyStat", stat: "attack", amount: 1, until: "endOfAttack", target: "attacker" }, { verb: "AfterAttack", instructions: [{ verb: "ImmediateAttackBy", target: "self" }] }] } : e)) as never;
  const row = { line: "501030:A:3", layout: { stage: "501011", regions: { current: "501005" }, play: [{ code: "ally", damage: 1 }], deck: ["f0", "f0"] }, act: [{ act: "attack", enemy: "f0", shadow: "501030" }, { act: "defend", with: "ally" }], expect: [] } as never;
  const done = play("the-nine-are-abroad", row, eff);
  console.log(Object.values(done.run.state.cards).slice(0,8).map((c)=>c.id+"="+c.code).join(" "), done.run.steps.length); console.log(done.run.steps.map((s) => JSON.stringify(s)).join("\n").slice(0, 3500));
});
