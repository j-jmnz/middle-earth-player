// Rules: rr.the-word-choose (data/rules/entries.json). Widfast's Setup (301002:A:1) asks the player which Creature ally of the collection goes to the hand: the sheet's title, its sentence and its rows (by name; two allies that share a name carry their sphere and pack).
import { describe, expect, it } from "vitest";

import { EFFECTS } from "../../effects/index.ts";
import { printedOf } from "../../rules/core/printed.ts";
import { legalIntents } from "../../rules/engine/reduce.ts";
import { CARD, PAL, WIDFAST, started } from "../../../test/scenarios/the-aldburg-plot/player-kit.ts";

import { sheetFor } from "./sheets.ts";

describe("the Setup sheet of Widfast", () => {
  it("301002:A:1 asks for a Creature ally from the collection and lists each by name", () => {
    const asked = started(EFFECTS, [PAL, WIDFAST], Array.from({ length: 12 }, () => CARD));
    const names = { card: (id: string) => printedOf(asked.ctx.cards, asked.state.cards[id]?.code ?? "").name, line: () => null };
    const sheet = sheetFor(asked.state, asked.ctx, legalIntents(asked.state, asked.ctx), names);
    expect(sheet?.kind).toBe("pick");
    if (sheet?.kind !== "pick") return;
    expect(sheet.title).toBe("Widfast");
    expect(sheet.note).toBe("Choose a Creature ally from your collection to add to your hand. It costs 2 less to play in the first round.");
    expect(sheet.verb).toBe("Take");
    const rows = sheet.options.map((option) => option.code ?? "");
    for (const code of rows) {
      const printed = printedOf(asked.ctx.cards, code);
      expect([printed.type, printed.traits.includes("Creature")], `${code} is a Creature ally`).toEqual(["ally", true]);
    }
    // By name, each row its card's name (a name that two rows share also carries its sphere and pack, collection-sheets.ts).
    const labels = sheet.options.map((option) => option.label);
    expect(labels).toEqual([...labels].sort((left, right) => left.localeCompare(right)));
    expect(labels).toContain("Gavin");
    expect(labels).toContain("Hunting Hound");
  });
});
