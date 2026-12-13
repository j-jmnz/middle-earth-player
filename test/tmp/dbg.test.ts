import { it } from "vitest";
import { play } from "../harness/card-spec-play.ts";
import { legalIntents } from "../harness/scene-kit.ts";
it("dbg", async () => {
  const { EFFECTS } = await import("../../src/effects/index.ts");
  const row = { line: "501050:A:4", layout: { stage: "501011", regions: { current: "501005" }, staging: [{ code: "501050", progress: 5 }] }, act: [{ act: "announce", trigger: "questDefeated", code: "501050" }], expect: [] } as never;
  const done = play("the-nine-are-abroad", row, EFFECTS);
  console.log(done.run.state.window?.kind, JSON.stringify(legalIntents(done.run.state, done.table.ctx)).slice(0, 600), done.run.state.stack.length);
});
