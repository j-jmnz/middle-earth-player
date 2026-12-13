import { it } from "vitest";
import { play } from "../harness/card-spec-play.ts";
it("dbg", async () => {
  const row = { line: "501026:A:2", layout: { stage: "501011", regions: { current: "501005" }, deck: ["f0"] }, act: [{ act: "resolve", code: "501026", timing: "shadow" }], expect: [] } as never;
  const done = play("the-nine-are-abroad", row, (await import("../../src/effects/index.ts")).EFFECTS);
  console.log(Object.values(done.run.state.cards).map((c) => c.code + ":" + c.zone + ":" + c.resources).join(" "), done.run.state.window?.kind, done.run.state.stack.length);
});
