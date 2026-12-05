// The part of the release notes (notes.ts) a player reads in an app's update text: SideStore and AltStore show it from
// source.json (sideload-source.ts), and release.yml's testflight job cuts What to Test the same way, with awk, before the
// first closed block or How to update (docs/releasing.md, Jobs).

/** The heading of the part of the notes that says how to update. */
export const HOW_TO_UPDATE = "How to update";

/** What changed, up to the first closed block or How to update: no install steps, contributor changes or checksums. */
export function playerNotes(notes: string): string {
  const lines = notes.split("\n");
  const end = lines.findIndex((line) => line === "<details>" || line === `## ${HOW_TO_UPDATE}`);
  return `${(end === -1 ? lines : lines.slice(0, end)).join("\n").trimEnd()}\n`;
}
