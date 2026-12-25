// Rules: rr.quest-advancement (data/rules/entries.json). The words under the waiting primary of a quest advance question (41005:A:1): the options sit on the advance screen, so they say "above", name no glowing card and are never empty.
import { beforeAll, describe, expect, it } from "vitest";

import type { EngineStep } from "../../rules/core/intents.ts";
import { syncConstants } from "../../rules/interpret/constants.ts";
import { runInstruction } from "../../rules/interpret/interpret.ts";
import { settle } from "../../rules/engine/machine.ts";
import { legalIntents } from "../../rules/engine/reduce.ts";
import { cavesTable, loadCavesWorld, type CavesWorld } from "../../../test/scenarios/the-caves-of-nibin-dum/scene.ts";

import { sheetFor } from "../choice/sheets.ts";
import type { Sheet, SheetNames } from "../choice/sheet-types.ts";
import { dockFor } from "../choice/table-choice.ts";

let world: CavesWorld;
const names: SheetNames = { card: (id) => id, line: () => null };

beforeAll(async () => {
  world = await loadCavesWorld();
});

// The state with the Surprise Attack advance's question open (41005:A:1), and its sheet.
function asked() {
  const made = cavesTable(world, { seats: 2, stage: "41004", progress: 0, setAside: ["41027"], deck: ["41030", "41031"], discard: ["41031"] });
  const steps: EngineStep[] = [];
  const placed = runInstruction({ ...syncConstants(made.state, made.ctx), window: null }, { verb: "ProgressQuest", amount: 8 }, { seat: 0, sourceId: made.state.questStage }, made.ctx, steps);
  const state = settle(syncConstants(placed, made.ctx), made.ctx, steps);
  const legal = legalIntents(state, made.ctx);
  const sheet = sheetFor(state, made.ctx, legal, names);
  if (!sheet) throw new Error("no sheet");
  return { state, ctx: made.ctx, legal, sheet };
}

// The dock's waiting sentence of the question the Surprise Attack advance asks (41005:A:1), worded for the advance screen (surface "panel", as use-table-choice.ts picks while the screen holds the moment).
function whyOf(shape: (sheet: Sheet) => Sheet): string | null {
  const { state, ctx, legal, sheet: found } = asked();
  const sheet = shape(found);
  return dockFor(sheet, { key: sheet.key, ids: [], shares: [] }, { game: state, ctx, legal, names }, { overlay: false, passLegal: false, surface: "panel" }).why;
}

describe("the quest advance question's waiting words", () => {
  it("points a card pick at the options above, names no glowing card and is not empty", () => {
    const why = whyOf((sheet) => sheet);
    expect(why).toBe("Choose one above.");
  });

  it("points a multi pick with no empty answer at the options above too", () => {
    const why = whyOf((sheet) => (sheet.kind === "pick" ? { kind: "multi", key: sheet.key, step: sheet.step, title: sheet.title, note: sheet.note, verb: "Search", options: sheet.options, build: { kind: "Commit" }, allowEmpty: false, preselected: [], alternative: null } : sheet));
    expect(why).toBe("Choose at least one above.");
  });
});

describe("the quiet dock (Beginner hints off)", () => {
  const dockOf = (shape: (sheet: Sheet) => Sheet, quiet: boolean) => {
    const { state, ctx, legal, sheet: found } = asked();
    const sheet = shape(found);
    return dockFor(sheet, { key: sheet.key, ids: [], shares: [] }, { game: state, ctx, legal, names }, { overlay: false, passLegal: false, surface: "panel", quiet });
  };
  const nobody = (sheet: Sheet): Sheet => (sheet.kind === "pick" ? { kind: "multi", key: sheet.key, step: sheet.step, title: sheet.title, note: sheet.note, verb: "Commit", options: [], build: { kind: "Commit" }, allowEmpty: false, preselected: [], alternative: null } : sheet);

  it("marks a line that only says where to pick, and keeps its words for a screen reader", () => {
    expect(dockOf((sheet) => sheet, true)).toMatchObject({ quiet: true, why: "Choose one above." });
    expect(dockOf((sheet) => sheet, false).quiet).toBeUndefined();
  });

  it("keeps a line that says why nothing can be picked", () => {
    const dock = dockOf(nobody, true);
    expect(dock.why).not.toBeNull();
    expect(dock.quiet).toBeUndefined();
  });
});

describe("the card a question is about", () => {
  it("names the card whose When Revealed asks, so the dock's Read and its title open it", () => {
    const { state, sheet } = asked();
    expect(sheet.kind === "pick" ? sheet.about : null).toEqual([state.questStage]);
  });
});
