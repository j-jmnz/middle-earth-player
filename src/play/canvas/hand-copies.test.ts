// Copies of one card in a hand are one choice to the engine (docs/brief.md, The engine plays the game), but the table draws
// each copy: every copy glows, and a tap on any of them picks the offered one (issue 356, Arwen Undómiel's discard, 10140:A:1).
import { describe, expect, it } from "vitest";

import { RECORDS as TDR } from "../../effects/authored/pool/TDR.ts";
import { expectOk } from "../../rules/core/test-fixture.ts";
import { card, put, table } from "../../rules/families/costs/fixture.ts";
import { legalIntents, reduce } from "../../rules/engine/reduce.ts";

import { highlightKeys } from "./highlight-of.ts";
import { handCopies, offeredFor } from "./hand-copies.ts";
import { sheetFor } from "../choice/sheets.ts";
import { tap, tappable, type TapContext } from "../choice/table-choice.ts";

const names = { card: (id: string) => id, line: () => null };
const CARDS = [card("10140", "hero", "spirit", null, { traits: ["Noldor"] }), card("counsel", "event", "lore", 0), card("other", "event", "lore", 0)];

function discarding() {
  const start = table(TDR, CARDS, [["10140"]]);
  const first = put(start.state, "counsel", "hand");
  const second = put(first.state, "counsel", "hand");
  const other = put(second.state, "other", "hand");
  const arwen = start.ids[0]?.[0] ?? "";
  const run = expectOk(reduce(other.state, { type: "Trigger", cardId: arwen, effectId: "10140:action:1" }, start.ctx)).state;
  const legal = legalIntents(run, start.ctx);
  const sheet = sheetFor(run, start.ctx, legal, names);
  if (!sheet) throw new Error("no sheet");
  return { game: run, ctx: start.ctx, legal, sheet, first: first.id, second: second.id, other: other.id };
}

describe("hand copies of an offered card", () => {
  it("Arwen's discard offers one copy, and the other copy stands for it", () => {
    const { game, sheet, first, second, other } = discarding();
    expect([...tappable(sheet)].sort()).toEqual([first, other].sort());
    const copies = handCopies(game, tappable(sheet));
    expect([...copies]).toEqual([[second, first]]);
    expect(offeredFor(copies, second)).toBe(first);
    expect(offeredFor(copies, other)).toBe(other);
  });

  it("every copy glows, and the tapped copy wears the picked mark", () => {
    const { game, ctx, legal, sheet, first, second } = discarding();
    const keys = highlightKeys({ game, seat: 0, sheet, choice: { key: sheet.key, ids: [], shares: [] }, panel: false });
    expect(keys.glow.split(",")).toEqual(expect.arrayContaining([first, second]));
    const context: TapContext = { game, ctx, legal, names };
    const result = tap(sheet, null, offeredFor(handCopies(game, tappable(sheet)), second), context);
    expect(result.kind === "choice" ? result.choice.ids : []).toEqual([first]);
    const picked = highlightKeys({ game, seat: 0, sheet, choice: { key: sheet.key, ids: [first], shares: [] }, panel: false, shown: { offered: first, copy: second } });
    expect(picked.picked).toBe(`${second}=1`);
  });
});
