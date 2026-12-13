import { it } from "vitest";
import { playedLayout } from "../../../../test/harness/card-spec-play.ts";
import { answer, attack, defend } from "../../../../test/harness/card-spec.ts";

it("scratch", () => {
  const done = playedLayout("the-scouring-of-the-shire", {}, [attack("500024", { shadow: "500036" }), defend("dh1"), answer("allow")]);
  const s = done.run.state;
  throw new Error(JSON.stringify({ steps: done.run.steps.map((x) => x.kind + ":" + ((x as { enemyId?: string }).enemyId ?? "")).join(","), deck: s.encounterDeck.length }));
});
