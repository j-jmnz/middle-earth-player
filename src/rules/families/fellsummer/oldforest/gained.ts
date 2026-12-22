// Rules: rr.gains, rr.attachment-cards, rr.self-referential-abilities (data/rules/entries.json). "Grey Lady Poplar gains the ability text of each Forest card attached to her" (307080:A:2): a card with the marker has the records of those attachments beside its own, one instance for each attached copy
// (docs/scenarios/fell-summer/secrets-of-the-old-forest.md). A record that names the card it is on then names the source.
import type { Effect } from "../../../../catalog/boundary.ts";
import type { CardInstance, ScenarioState } from "../../../core/state.ts";
import { printedOf, type PrintedCard } from "../../../core/printed.ts";
import { effectsOf } from "../../../windows/listen.ts";

// Read for every card with attachments in every game, so it walks the records and builds nothing.
function markerOf(own: readonly Effect[]) {
  for (const effect of own) {
    for (const instruction of effect.instructions) if (instruction.verb === "OldforestGainsAttachedText") return instruction;
  }
  return null;
}

export function gainedRecords(state: ScenarioState, ctx: { effects: readonly Effect[]; cards?: ReadonlyMap<string, PrintedCard> }, instance: CardInstance, own: readonly Effect[]): readonly Effect[] {
  if (instance.attachments.length === 0 || !ctx.cards) return own;
  const marker = markerOf(own);
  if (!marker) return own;
  const cards = ctx.cards;
  const lent = instance.attachments.flatMap((id) => {
    const code = state.cards[id]?.code;
    return code && printedOf(cards, code).traits.includes(marker.trait) ? effectsOf(ctx, code) : [];
  });
  return lent.length > 0 ? [...own, ...lent] : own;
}
