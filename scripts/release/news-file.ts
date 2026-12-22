// The News screen's versions as the app holds them (src/screens/news/releases.ts, written by news.ts): what a player reads of a
// release, taken from its commits as the release notes take it (notes.ts), without the issue and pull request numbers. Pure.
import type { ReleaseNews } from "../../src/screens/news/news.ts";
import { wordsOf, type Change, type CommitType } from "./version.ts";

/** How many versions the app carries; the News screen links the older ones on GitHub. */
export const NEWS_LIMIT = 12;
/** How many lines a version without highlights lists; All changes opens the rest. */
export const LINE_LIMIT = 6;

// The commit types a player sees, in the order the release notes list them.
const PLAYER_TYPES: readonly CommitType[] = ["feat", "fix", "style"];

/** A release's `Highlight:` lines, or else its first changes a player sees; its `Breaking:` lines go apart, before them. */
export function newsOf(tag: string, date: string, changes: readonly Change[]): ReleaseNews {
  // A change with an `Unlisted:` line is in no list; its `Breaking:` lines still warn the player, as in the release notes.
  const listed = changes.filter((change) => change.unlisted === undefined);
  const highlights = listed.flatMap((change) => change.highlights ?? []);
  const seen = PLAYER_TYPES.flatMap((type) => listed.filter((change) => change.type === type).map((change) => wordsOf(change).text));
  return { version: tag.replace(/^v/, ""), date, before: changes.flatMap((change) => change.breaking), lines: highlights.length > 0 ? highlights : seen.slice(0, LINE_LIMIT) };
}

/** The source of releases.ts. */
export function newsFile(news: readonly ReleaseNews[]): string {
  return `// Written by \`pnpm release news\` (scripts/release/news.ts) from the release tags; do not edit. The release workflow writes it again with
// the release it cuts, so an app holds the notes of its own version (docs/releasing.md, News in the app).
import type { ReleaseNews } from "./news.ts";

export const RELEASES: readonly ReleaseNews[] = ${JSON.stringify(news, null, 2)};
`;
}
