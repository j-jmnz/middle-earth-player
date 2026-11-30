// Rules: rr.cancel, rr.forced (data/rules/entries.json); ledger lines 141077:A:2, 131010:A:2.
// The paid cancel of an encounter card's own effect (Gildor Inglorion at the end of the round) is the filled button and says what it costs and does; Pass says that
// the effect resolves. Gandalf's "raise your threat by 2 to cancel this effect" says that the cost keeps him in play.
import { describe, expect, it } from "vitest";

import type { Instruction } from "../../catalog/boundary.ts";
import { EFFECTS } from "../../effects/index.ts";
import { updateCard } from "../../rules/core/state.ts";
import { settle } from "../../rules/engine/machine.ts";
import { legalIntents, type ScenarioState } from "../../rules/engine/reduce.ts";
import { FRODO, SAM } from "../../../test/harness/scene.ts";
import { idOf, tableFromLayout } from "../../../test/harness/scene-kit.ts";
import { keepBranchWords, keepChooseNote } from "../words/keep-or-discard.ts";
import { cancelCost } from "./cancel-sheet.ts";
import type { SheetNames } from "./sheet-types.ts";
import { sheetFor } from "./sheets.ts";
import { choiceFor, dockFor } from "./table-choice.ts";

const GILDOR = "141077";

// Gildor Inglorion in play when the round ends, Frodo with `resources` in his pool.
function roundEnds(resources: number) {
  const made = tableFromLayout("a-shadow-of-the-past", { heroes: [FRODO, SAM], play: [GILDOR] }, { extra: [FRODO, SAM, GILDOR] });
  const placed = updateCard(made.state, idOf(made.state, FRODO), { resources });
  const idle: ScenarioState = { ...placed, window: null, stack: [], mode: "stopped", phase: "End of round", boundaryPhase: "End of round" };
  const state = settle({ ...idle, phase: "Beginning of round" }, made.ctx, []);
  const names: SheetNames = { card: (id) => made.ctx.cards.get(state.cards[id]?.code ?? "")?.name ?? id, line: () => null };
  return { state, ctx: made.ctx, names };
}

describe("the cancel offer of Gildor Inglorion (141077:A:2)", () => {
  it("makes the paid cancel the filled button and Pass the effect resolving", () => {
    const { state, ctx, names } = roundEnds(1);
    expect(state.window?.kind).toBe("cancelOffer");
    const legal = legalIntents(state, ctx);
    const sheet = sheetFor(state, ctx, legal, names);
    if (sheet?.kind !== "trigger") throw new Error(`expected a trigger sheet, got ${sheet?.kind}`);
    expect(sheet).toMatchObject({ step: "End of round", title: "Gildor Inglorion", timing: "Cancel", pass: "Let it resolve" });
    expect(sheet.note).toBe("Spend 1 Fellowship resource to cancel this Forced effect. If you pass, it resolves.");
    expect(sheet.options.map((item) => item.label)).toEqual(["Cancel it: spend 1 Fellowship resource"]);
    expect(sheet.preselect).toBe(sheet.options[0]?.id);

    const table = { game: state, ctx, legal, names };
    const dock = dockFor(sheet, choiceFor(sheet, null), table, { overlay: false, passLegal: false, surface: "table" });
    expect(dock.primary?.label).toBe("Pay to cancel");
    expect(dock.secondary.map((button) => button.label)).toEqual(["Let it resolve"]);
    // The pay step says what the payment buys, and its button pays.
    const pay = dock.primary?.action.kind === "open" ? dock.primary.action.sheet : null;
    if (pay?.kind !== "distribute") throw new Error("expected the pay sheet");
    expect(pay.title).toBe("Pay 1 to cancel Gildor Inglorion");
    const paying = dockFor(pay, { key: pay.key, ids: [], shares: [{ id: idOf(state, FRODO), amount: 1 }] }, table, { overlay: true, passLegal: false, surface: "table" });
    expect(paying.primary?.label).toBe("Pay");
  });

  it("offers nothing when the first player has no Fellowship resource: Gildor is discarded", () => {
    const { state } = roundEnds(0);
    expect(state.window).toBeNull();
    expect(state.cards[idOf(state, GILDOR)]?.zone).toBe("encounterDiscard");
  });

  it("names the cost of each pool", () => {
    expect([cancelCost(1, "fellowship"), cancelCost(2, "baggins"), cancelCost(1, null)]).toEqual(["1 Fellowship resource", "2 Baggins resources", "1 resource"]);
  });
});

describe("Gandalf's keep-or-discard choice (131010:A:2)", () => {
  const record = EFFECTS.find((effect) => effect.id === "131010:forced:1");
  const choose = record?.instructions[0];
  if (choose?.verb !== "Choose") throw new Error("131010:forced:1 holds no Choose");
  const cost = (instructions: readonly Instruction[]) => (instructions[0]?.verb === "RaiseThreat" ? "Raise your threat by 2" : "?");

  it("says that the cost keeps Gandalf in play, and the other row discards him", () => {
    expect(keepBranchWords(choose, "cancel", "Gandalf", cost)).toBe("Raise your threat by 2 to keep Gandalf in play");
    expect(keepBranchWords(choose, "discard", "Gandalf", cost)).toBe("Discard Gandalf");
    expect(keepChooseNote(choose, "Gandalf")).toBe("Gandalf is discarded now. You may pay to cancel this effect and keep Gandalf in play.");
  });

  it("leaves any other Choose to its own words", () => {
    const other: Extract<Instruction, { verb: "Choose" }> = { verb: "Choose", who: "actor", options: [{ id: "a", instructions: [] }, { id: "b", instructions: [] }] };
    expect(keepBranchWords(other, "a", "Gandalf", cost)).toBeNull();
    expect(keepChooseNote(other, "Gandalf")).toBeNull();
  });
});
