// Rules: rr.blank (data/rules/entries.json); ledger lines 132016:A:2, 02084:A:2. What the table says about a blank text box: the travel sheet prints no Travel line for a location Thrór's Key holds blank, and a refused attachment names the location that blanks it.
import { describe, expect, it } from "vitest";

import { whyNotPlayable } from "./playable/why.ts";
import { sheetFor } from "./sheets.ts";
import type { SheetNames } from "./sheet-types.ts";
import { idOf, legalIntents, opened, tableFromLayout, type Layout } from "../../../test/harness/scene-kit.ts";

const WEB = "01094";
const names: SheetNames = { card: (id) => id, line: (id) => (id === "01094:A:1" ? "TRAVEL LINE" : null) };

function label(layout: Layout): string {
  const made = tableFromLayout("the-hills-of-emyn-muil", layout, { extra: [WEB, "132016", "01016"] });
  const run = opened(made);
  const sheet = sheetFor(run.state, made.ctx, legalIntents(run.state, made.ctx), names);
  if (sheet?.kind !== "pick") throw new Error("expected the travel sheet");
  return sheet.options.find((option) => option.id === idOf(run.state, WEB))?.label ?? "";
}

describe("the travel sheet and a blank location", () => {
  // Great Forest Web's cost is 2 random cards from the hand (01094:A:1).
  const layout: Layout = { phase: "Travel", staging: [WEB], hand: ["01016", "01016"] };

  it("prints the Travel line of a location with its text box", () => {
    expect(label(layout)).toContain("TRAVEL LINE");
  });

  it("prints none while Thrór's Key is on it", () => {
    expect(label({ ...layout, attached: [{ code: "132016", to: WEB }], modified: [{ code: WEB, from: "132016", stats: [["blankText", 1]] }] })).not.toContain("TRAVEL LINE");
  });
});

describe("why an attachment that would enter play blank cannot be played", () => {
  it("names the location that blanks it (ruling 3.021)", () => {
    const made = tableFromLayout("the-hills-of-emyn-muil", { phase: "Planning", hand: ["02056"], active: "02084", heroes: [{ code: "01007", seat: 0, resources: 3 }] }, { extra: ["02056", "02084", "01007"] });
    const run = opened(made);
    const name = (id: string) => id;
    expect(whyNotPlayable(run.state, made.ctx, idOf(run.state, "02056"), name)).toBe("No card can take it now. Attachments are blank while Amon Lhaw is active.");
  });
});
