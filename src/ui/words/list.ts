// A list of names in a sentence: ICU has no list form, so the sentence takes the joined text and the joiner word is a key of the table (`listAnd`, `listOr`).
import type { Words } from "./tables.ts";

/** "A", "A and B", "A and B and C": the items joined by the table's word for and, or for or. */
export function listWords(items: readonly string[], joiner: "and" | "or", w: Words): string {
  return items.join(` ${joiner === "and" ? w.listAnd : w.listOr} `);
}

/** A word of a group (`w.phaseName`, `w.shortcutKeys`) by its id, or the id itself when the group has none for it. */
export function groupWord(group: Readonly<Record<string, string | undefined>>, id: string): string {
  return group[id] ?? id;
}
