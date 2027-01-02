// The dock's small words (docs/design-system-table.md, Command column): the verb and the count on its buttons, and the note beside its title.
import type { Words } from "../../../ui/words/index.ts";
import type { Sheet } from "../sheet-types.ts";

// A multi sheet's button: the verb the sheet names and the number picked, in the table's language (the verbs are Commit and Attack).
export function multiLabel(verb: string, count: number, none: boolean, w: Words): string {
  if (verb === "Commit") return none ? w.dockCommitNone : w.dockCommitN({ count });
  if (verb === "Attack") return none ? w.dockAttackNone : w.dockAttackN({ count });
  return `${verb} ${count}`;
}

// The verb on a pick's primary: the card picked is named on the line above it, so the pill stays short.
export function verbOf(verb: string): string {
  return verb.split(" ")[0] ?? verb;
}

/** The note without the card's name when the title already says it ("Street Fighting: choose a hero" under the title "Street Fighting" reads "Choose a hero"): the dock keeps one line of the note, and a name in it twice cuts the useful part. */
export function dockNote(title: string, note: string | null): string | null {
  const prefix = `${title}: `;
  const seat = /^Player \d+: /.exec(note ?? "")?.[0] ?? "";
  const rest = (note ?? "").slice(seat.length);
  if (note == null || title === "" || !rest.startsWith(prefix) || rest.length === prefix.length) return note;
  const tail = rest.slice(prefix.length);
  return `${seat}${tail.charAt(0).toUpperCase()}${tail.slice(1)}`;
}

/** The header with the note this player gets: a screen reader's own sentence where the visible note names a glow or a drag (`readerNote`), and without the sentence that says how to answer (`howTo` on an action window) while Beginner hints is off. */
export function notedHeader<T extends { note: string | null }>(header: T, sheet: Sheet, on: { readerMode: boolean; howTo: boolean }): T {
  if (on.readerMode && sheet.kind !== "outcome" && sheet.readerNote) return { ...header, note: sheet.readerNote };
  if (on.howTo || (sheet.kind !== "window" && sheet.kind !== "trigger") || !sheet.howTo || header.note == null) return header;
  return { ...header, note: header.note.replace(sheet.howTo, "").replace(/ {2,}/g, " ").trim() || null };
}
