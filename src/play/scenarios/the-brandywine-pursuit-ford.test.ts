// Rules: rr.player-elimination, alep.river-deck (data/rules/entries.json); ledger line 310087:A:2 (docs/scenarios/fell-summer/the-brandywine-pursuit.md).
// The warning on Sarn Ford's pick of the hero who takes the damage a Raft removal becomes: its amount is the X of the record's frame, which the condition of the warning reads.
import { describe, expect, it } from "vitest";

import { idOf, legalIntents, opened, run, tableFromLayout } from "../../../test/harness/scene-kit.ts";
import { sheetFor } from "../choice/sheets.ts";

describe("the damage pick at Sarn Ford (310087:A:2)", () => {
  it("warns on the row whose hero that damage destroys, and on no other", () => {
    const made = tableFromLayout("the-brandywine-pursuit", { phase: "Combat", stage: "310110", active: "310087", engaged: ["310097"] });
    const [frail, sound] = made.state.seats[0]!.heroes as [string, string];
    const state = opened(made).state;
    const health = made.cards.get(state.cards[frail]!.code)!.health!;
    const hurt = { ...state, cards: { ...state.cards, [frail]: { ...state.cards[frail]!, damage: health - 2 } } };
    const asked = run(made, hurt, { verb: "BrandywineRemoveRaftTokens", amount: 2 }, { seat: 0, sourceId: idOf(state, "310087") });
    const name = (id: string) => made.cards.get(asked.cards[id]?.code ?? id)?.name ?? id;
    const sheet = sheetFor(asked, made.ctx, legalIntents(asked, made.ctx), { card: name, line: () => null });
    const caution = (id: string) => {
      if (sheet?.kind !== "pick" || asked.window?.kind !== "choose") return "no pick";
      const option = sheet.options[asked.window.options.indexOf(id)];
      return option && "caution" in option ? option.caution : undefined;
    };
    expect(caution(frail)).toBe(`Tap again: ${name(frail)} is destroyed`);
    expect(caution(sound)).toBeUndefined();
  });
});
