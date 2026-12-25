// The dock's small words (docs/design-system-table.md, Command column): the verb and the count on its buttons, and the note beside its title.
import type { Words } from "../../../ui/words/index.ts";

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
