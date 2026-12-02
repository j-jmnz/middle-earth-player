// Rules: dcce.sailing-tests, dcce.heading, rr.cancel, rr.modifiers (data/rules/entries.json). The Voyage Across Belegaer Nightmare's table pieces (docs/scenarios/dream-chaser/voyage-across-belegaer.md, Table): no tracker, zone or held card. The Sailing sheet names the card that
// cancels the first success symbol (Lost at Sea, 904603:B:2), and Shattered Sea's chips follow the heading (904607:A:1 to 904607:A:3).
import { beforeAll, describe, expect, it } from "vitest";

import { stageOf } from "../../catalog/scenario-data.ts";
import { EFFECTS } from "../../effects/index.ts";
import { definePrinted } from "../../rules/core/printed.ts";
import type { ScenarioState } from "../../rules/core/state.ts";
import { moveCard, spawn } from "../../rules/core/zones.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";
import { loadPrinted } from "../../../test/harness/catalog.ts";
import { send, start, type Run } from "../../../test/harness/scene-kit.ts";
import { SHIPS, loadVoyageWorld, voyageTable, type VoyageWorld } from "../../../test/scenarios/voyage-across-belegaer/scene.ts";
import { cardEffects } from "../cards/card-effects.ts";
import { cancelNote } from "../choice/sea-sheets.ts";

let world: VoyageWorld;
beforeAll(async () => {
  world = await loadVoyageWorld();
  for (const [code, card] of await loadPrinted(["904603", "904607"])) world.cards.set(code, card);
  world.cards.set("sym", definePrinted({ code: "sym", name: "sym", type: "treachery", keywords: { sailingSuccess: 1 } }));
  world.cards.set("blank", definePrinted({ code: "blank", name: "blank", type: "treachery" }));
});

describe("Lost at Sea (904603:B:2)", () => {
  it("names the stage on the Sailing sheet as the card that cancels the symbol found", () => {
    const made = voyageTable(world, { stage: "11017", heading: "Sun", phase: "Planning", ships: [{ code: SHIPS.dreamChaser, seat: 0 }], deck: ["sym", "blank", "blank", "blank"] });
    let state: ScenarioState = made.state;
    if (state.questStage) state = moveCard(state, state.questStage, { zone: "setAside" });
    const spawned = spawn(state, "904603", { zone: "questStage" }, "B");
    state = syncConstants({ ...spawned.state, stages: [...spawned.state.stages, stageOf("904603", EFFECTS)], phase: "Planning", mode: "planning", boundaryPhase: "Planning", window: { kind: "pass" }, planningSeat: 0, passed: [], round: 1 }, made.ctx);
    let run: Run = start(state);
    while (run.state.mode === "planning") run = send(run, { type: "Pass" }, made.ctx);
    run = send(run, { type: "Commit", cardIds: [made.ships[0] ?? ""] }, made.ctx);
    expect(cancelNote(run.state, made.ctx, { card: (id: string) => world.cards.get(run.state.cards[id]?.code ?? "")?.name ?? id, line: () => null })).toBe("Lost at Sea cancels 1.");
  });
});

describe("Shattered Sea (904607:A:1 to 904607:A:3)", () => {
  it("shows the Threat it gets from the heading: +2 under Cloud, +4 under Rain, +6 under Storm", () => {
    const delta = (heading: "Sun" | "Cloud" | "Rain" | "Storm") => {
      const made = voyageTable(world, { heading, staging: ["904607"], ships: [{ code: SHIPS.dreamChaser, seat: 0 }] });
      const id = Object.values(made.state.cards).find((card) => card.code === "904607")?.id ?? "";
      return cardEffects(made.state, made.ctx, id).stats.find((badge) => badge.stat === "threat")?.delta ?? 0;
    };
    expect([delta("Sun"), delta("Cloud"), delta("Rain"), delta("Storm")]).toEqual([0, 2, 4, 6]);
  });
});
