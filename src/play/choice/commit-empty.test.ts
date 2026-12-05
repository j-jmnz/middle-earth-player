// Rules: mec109.hide-tests (data/rules/entries.json); ledger line 141035:A:3. A commit of no one to a test it fails for certain arms under One press too.
import { describe, expect, it } from "vitest";

import type { EngineStep } from "../../rules/core/intents.ts";
import { legalIntents } from "../../rules/engine/reduce.ts";
import { idOf, revealFromTop, send, start, tableFromLayout } from "../../../test/harness/scene-kit.ts";

import { withConfirmTime } from "./dock/one-press.ts";
import type { SheetNames } from "./sheet-types.ts";
import { sheetFor } from "./sheets.ts";
import { dockFor, startChoice } from "./table-choice.ts";
import { escapeNoneCaution } from "../words/scenarios/escape.ts";

const names: SheetNames = { card: (id) => id, line: () => null };

// The first player must make a Hide 3 test to travel to Bucklebury Ferry: the cards discarded come after the commit.
function hideDock(deck: string[]) {
  const made = tableFromLayout("a-shadow-of-the-past", { phase: "Travel", staging: ["141035"], deck }, { extra: ["141085", "141001"] });
  const run = send(start(made.state), { type: "Travel", locationId: idOf(made.state, "141035") }, made.ctx);
  const legal = legalIntents(run.state, made.ctx);
  const sheet = sheetFor(run.state, made.ctx, legal, names);
  if (sheet?.kind !== "multi") throw new Error("expected the Hide commit sheet");
  const dock = dockFor(sheet, startChoice(sheet), { game: run.state, ctx: made.ctx, legal, names }, { overlay: false, passLegal: false, surface: "table" });
  return { sheet, dock: withConfirmTime(dock, "once") };
}

describe("a commit of no one to a test it fails for certain", () => {
  it("arms a Hide X test, naming the failure, under One press", () => {
    const { sheet, dock } = hideDock(["f3", "f3", "f3", "f0"]);
    expect(sheet.emptyCaution).toMatch(/Hide test fails/);
    expect([dock.primary?.label, dock.primary?.arm, dock.primary?.plain, dock.primary?.armed]).toEqual(["Commit no one", true, undefined, sheet.emptyCaution]);
  });

  it("arms an Escape test's empty commit under One press, with the escape caution", () => {
    const made = tableFromLayout("the-dead-marshes", { stage: "02105", staging: [{ code: "02107" }], deck: ["f0", "f0", "f0"] });
    const state = revealFromTop(made.state, made.ctx, "02109", [] as EngineStep[]).state;
    const legal = legalIntents(state, made.ctx);
    const sheet = sheetFor(state, made.ctx, legal, names);
    if (sheet?.kind !== "multi") throw new Error("expected the Escape commit sheet");
    const dock = withConfirmTime(dockFor(sheet, startChoice(sheet), { game: state, ctx: made.ctx, legal, names }, { overlay: false, passLegal: false, surface: "table" }), "once");
    expect(sheet.emptyCaution).toBe(escapeNoneCaution());
    expect([dock.primary?.label, dock.primary?.arm, dock.primary?.plain, dock.primary?.armed]).toEqual(["Commit no one", true, undefined, escapeNoneCaution()]);
  });
});
