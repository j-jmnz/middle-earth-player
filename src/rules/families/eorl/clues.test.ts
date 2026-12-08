import { describe, expect, it } from "vitest";

import { idOf, tableFromLayout } from "../../../../test/harness/scene-kit.ts";
import type { EngineStep } from "../../core/intents.ts";
import { updateCard } from "../../core/state.ts";
import { destroyCard } from "../../core/destroy.ts";
import type { ScenarioState } from "../../core/state.ts";
import { settle } from "../../engine/machine.ts";
import { syncConstants } from "../../interpret/constants.ts";
import { clueCount, cluesOn } from "./clues.ts";

// Rules: rr.objective-cards, rr.explored, rr.destroy (data/rules/entries.json); ledger lines 301019:A:2, 301022:A:3, 301022:B:2, 301019:B:1.
// The Clue objectives (docs/scenarios/oaths-of-the-rohirrim/the-aldburg-plot.md, Spreading Inferno, flips and Clues): a double-sided card flips in place where the engine would explore or destroy it, resolves the When Revealed of its Clue side and attaches to the hero with the fewest Clues.
const table = (layout: Record<string, unknown> = {}) => tableFromLayout("the-aldburg-plot", { stage: "301035", ...layout } as never);

/** The table with a Clue (the Spreading Inferno card turned to its Clue side) already held by the first hero, so the second hero holds the fewest and no choice is asked. */
const holding = (extra: Record<string, unknown>) => {
  const made = table({ claimed: [{ code: "301018", by: "dh1" }], ...extra });
  return { ...made, state: syncConstants(updateCard(made.state, idOf(made.state, "301018"), { face: "B" }), made.ctx) };
};

function flipped(made: ReturnType<typeof table>, code: string, explored: boolean): ScenarioState {
  const steps: EngineStep[] = [];
  const id = idOf(made.state, code);
  const destroyed = destroyCard({ ...made.state, window: null, mode: "stopped" }, id, made.ctx.cards, steps, explored, !explored);
  return settle(destroyed, made.ctx, steps);
}

describe("a double-sided card that flips (the eorl family)", () => {
  it("an enemy defeated flips to its Clue side in place, resolves its When Revealed and attaches to a hero", () => {
    const made = holding({ engaged: [{ code: "301019", seat: 0 }], setAside: ["301016", "301012"] });
    const next = flipped(made, "301019", false);
    const clue = next.cards[idOf(next, "301019")];
    expect(clue).toMatchObject({ face: "B", zone: "attached", claimed: true });
    expect(clueCount(next)).toBe(2);
    expect(cluesOn(next, clue?.host ?? "")).toEqual([clue?.id]);
    expect(clue?.host).not.toBe(idOf(next, "dh1"));
    expect(next.cards[idOf(next, "301016")]?.zone).toBe("staging");
    expect(next.cards[idOf(next, "301012")]?.zone).toBe("staging");
    expect(next.victory).not.toContain(clue?.id);
  });

  it("an enemy defeated with damage past its hit points stays a Clue: the damage does not destroy the Clue again", () => {
    const made = holding({ engaged: [{ code: "301019", seat: 0 }], setAside: ["301016", "301012"] });
    const hurt = { ...made, state: updateCard(made.state, idOf(made.state, "301019"), { damage: 30 }) };
    const next = flipped(hurt, "301019", false);
    expect(next.cards[idOf(next, "301019")]).toMatchObject({ face: "B", zone: "attached", damage: 0 });
    expect(next.encounterDiscard).not.toContain(idOf(next, "301019"));
  });

  it("a location explored in the staging area flips instead of going to the discard pile", () => {
    const made = holding({ staging: ["301022"], setAside: ["301014"] });
    const next = flipped(made, "301022", true);
    expect(next.cards[idOf(next, "301022")]).toMatchObject({ face: "B", zone: "attached" });
    expect(next.encounterDiscard).not.toContain(idOf(next, "301022"));
    expect(next.cards[idOf(next, "301014")]?.zone).toBe("staging");
  });

  it("with heroes tied for the fewest Clues the first player is asked, and the Clue waits in the staging area", () => {
    const made = table({ staging: ["301022"] });
    const next = flipped(made, "301022", true);
    expect(next.cards[idOf(next, "301022")]).toMatchObject({ face: "B", zone: "staging" });
    expect(next.window ?? next.stack.length).toBeTruthy();
  });

  it("a Clue whose hero leaves play lies in the staging area again, still a Clue, and attaches to another hero", () => {
    const made = holding({});
    const hero = idOf(made.state, "dh1");
    const steps: EngineStep[] = [];
    const gone = settle(destroyCard({ ...made.state, window: null, mode: "stopped" }, hero, made.ctx.cards, steps), made.ctx, steps);
    const clue = gone.cards[idOf(gone, "301018")];
    expect(clue).toMatchObject({ face: "B", zone: "attached" });
    expect(clue?.host).not.toBe(hero);
  });

  it("a location that is not explored is discarded as any other", () => {
    const made = table({ staging: ["301022"] });
    const next = flipped(made, "301022", false);
    expect(next.cards[idOf(next, "301022")]?.face).not.toBe("B");
  });
});
