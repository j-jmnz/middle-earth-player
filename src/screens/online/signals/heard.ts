// What a screen reader is told of a mark (docs/design-system-table.md, Live signals): a Point at a card or a place, a card the other player reads and the armed sign. A plain look, a pick, a drag and a tag are never said. Pure.
import { pointsAtCard, saysAtCard } from "../../../play/words/online/signals";
import type { Mark } from "./marks-of";

export type Said = { key: string; text: string };

/** The line for `mark`, or none. `names` are the seats' names and `titleOf` a card's printed name. This player's own mark (`me`) is not said to them. */
export function heardOf(mark: Mark, names: readonly string[], me: number | null, titleOf: (cardId: string) => string): Said[] {
  if (mark.seat === me) return [];
  if (mark.kind === "ring") {
    if (mark.why === "point") return [{ key: mark.key, text: mark.say !== undefined ? saysAtCard(names[mark.seat] ?? "", mark.say, titleOf(mark.card)) : pointsAtCard(names[mark.seat] ?? "", titleOf(mark.card)) }];
    return mark.why === "open" ? [{ key: mark.key, text: mark.label }] : [];
  }
  return mark.kind === "spot" || mark.kind === "armed" ? [{ key: mark.key, text: mark.label }] : [];
}
