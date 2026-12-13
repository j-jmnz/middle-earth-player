import { appendFileSync } from "node:fs";
import { it } from "vitest";
import { legalIntents } from "../../../../test/harness/scene-kit.ts";
import { event, patch, put, seatsAt, table } from "../../../../test/scenarios/the-siege-of-erebor/lines-kit.ts";
const out = (...a: unknown[]) => appendFileSync("/tmp/claude-0/s/040594525737/scratchpad/probe.txt", a.map((x) => typeof x === "string" ? x : JSON.stringify(x)).join(" ") + "\n");
it("probe", async () => {
  const t = await table();
  const gates = put(seatsAt(t.state, 1, 1), "502024", 1);
  const ex = event(t, gates.state, { trigger: "locationExplored", cardId: gates.id });
  const hero = ex.seats[0]!.heroes[0]!;
  const paid = patch(ex, hero, { resources: 2 });
  out("win", ex.window, "res", ex.cards[hero]?.resources, legalIntents(paid, t.ctx).map((i: any) => i.type + ":" + (i.effectId ?? "")));
  const w = ex;
  out("pending", w.pendingEvents, w.stack.length);
});
