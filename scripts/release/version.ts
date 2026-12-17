import { COMMIT_TYPES } from "../git/commit-message.ts";

// The release version from the commits since the last release (docs/agents/release-standards.md, Versioning). Pure: the
// git reads are in plan.ts. The version lives only in the tag `v<major>.<minor>.<patch>`; app.config.js stamps it into the
// build from APP_VERSION.

export type Version = { major: number; minor: number; patch: number };
export type Bump = "major" | "minor" | "patch";
export type BumpRequest = Bump | "auto";
export type CommitType = (typeof COMMIT_TYPES)[number];

/**
 * One commit since the last release: its type (undefined for a subject from before the commit standards), its summary, its
 * `Breaking:` lines, and the issues its body names: `closes` from a `Settles` line, which the release closes (or a `Closes`,
 * `Fixes` or `Resolves` line from before that rule, which GitHub closed at the merge), `refs` from a `Refs` line (the docs/agents/issue-standards.md,
 * Finish). `notes` is the body's `Notes:` line, the change in a player's words, which the release notes show in place of the
 * summary, `highlights` its `Highlight:` lines, and `unlisted` its `Unlisted:` line, the reason the release notes leave the change
 * out (docs/agents/release-standards.md, Release notes).
 */
export type Change = {
  type: CommitType | undefined;
  summary: string;
  breaking: string[];
  closes: number[];
  refs: number[];
  notes?: string;
  highlights?: string[];
  unlisted?: string;
};

export const BUMP_REQUESTS: readonly BumpRequest[] = ["auto", "patch", "minor", "major"];
const TAG = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const TYPED = new RegExp(`^(${COMMIT_TYPES.join("|")}): (.+)$`);
// A line that starts a body paragraph of its own, so it ends the labelled line above it: a blank line, a heading, a list item, another
// label (`Measure:`, `Pipeline measure:`) or an issue line.
const PARAGRAPH_START = /^(\s*$|#|[-*] |[A-Za-z][\w-]*(?: [\w-]+)?:(?: |$)|(?:settle[sd]?|close[sd]?|fix(?:e[sd])?|resolve[sd]?|refs?)\b:? *#\d)/i;
// The pull request number GitHub's squash puts at the end of a subject.
const PULL_REQUEST = / \(#(\d+)\)$/;
// A line that names issues: `Settles #12`, `Settles: #12, #13`, `Refs #14`, and GitHub's closing keywords of older commits.
const ISSUES = /^(settle[sd]?|close[sd]?|fix(?:e[sd])?|resolve[sd]?|refs?)\b:? *(#\d+(?:(?:, *| +and +| +)#\d+)*)/gim;
// The branches a release may be cut from (release-standards.md, Branches).
const RELEASE_BRANCH = /^(main|release\/v(0|[1-9]\d*)\.(0|[1-9]\d*))$/;

export function parseTag(tag: string): Version | undefined {
  const match = TAG.exec(tag);
  return match ? { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]) } : undefined;
}

export function tagOf(version: Version): string {
  return `v${version.major}.${version.minor}.${version.patch}`;
}

/** The issues a body closes and the ones it only refers to, each once; an issue both closed and referred to counts as closed. */
function issuesOf(body: string): { closes: number[]; refs: number[] } {
  const closes = new Set<number>();
  const refs = new Set<number>();
  for (const [, keyword, list] of body.matchAll(ISSUES)) {
    const into = /^ref/i.test(keyword) ? refs : closes;
    for (const [, number] of list.matchAll(/#(\d+)/g)) into.add(Number(number));
  }
  return { closes: [...closes], refs: [...refs].filter((number) => !closes.has(number)) };
}

/**
 * A commit's own words (its summary, a `Breaking:` line) as text for the release notes and the issue comments, which GitHub
 * renders as Markdown: anyone who lands a commit writes them. A backslash goes before the backtick, `[`, `<` and the backslash
 * itself, so no code span, link, picture or HTML starts; a zero-width space goes after `@`, so no account is mentioned (a
 * backslash does not stop a mention), and after `://` and `www.`, so GitHub links no bare address. `#123` stays an issue link.
 */
export function plainMarkdown(text: string): string {
  return text.replace(/[\\`[<]/g, "\\$&").replace(/@|:\/\/|www\./gi, "$&\u200b");
}

/**
 * The text of each `<label>:` line of a body, in order. A body is wrapped near 72 columns (.claude/rules/commit-standards.md, Body), so a
 * labelled line goes on over the lines below it until a line that starts a paragraph of its own; the lines are joined with a space.
 */
export function labelled(body: string, label: string): string[] {
  const start = new RegExp(`^${label}: *(.*)$`);
  const found: string[] = [];
  let open: string[] | null = null;
  for (const line of body.split(/\r?\n/)) {
    const match = start.exec(line);
    if (match) {
      if (open) found.push(open.join(" "));
      open = [match[1].trim()];
    } else if (open && !PARAGRAPH_START.test(line)) open.push(line.trim());
    else if (open) {
      found.push(open.join(" "));
      open = null;
    }
  }
  if (open) found.push(open.join(" "));
  return found.filter((text) => text !== "");
}

export function parseCommit(subject: string, body: string): Change {
  const match = TYPED.exec(subject.trim());
  const breaking = labelled(body, "Breaking");
  const issues = issuesOf(body);
  const notes = labelled(body, "Notes")[0];
  const highlights = labelled(body, "Highlight");
  const unlisted = labelled(body, "Unlisted")[0];
  const words = { ...(notes ? { notes } : {}), ...(highlights.length > 0 ? { highlights } : {}), ...(unlisted ? { unlisted } : {}) };
  if (!match) return { type: undefined, summary: subject.trim(), breaking, ...issues, ...words };
  return { type: match[1] as CommitType, summary: match[2], breaking, ...issues, ...words };
}

/**
 * A change as a player reads it: its `Notes:` line, or else its summary, with a capital first letter, and apart from it the
 * pull request number the squash put at the end of the subject (the notes link it after the issues).
 */
export function wordsOf(change: Change): { text: string; pullRequest: number | undefined } {
  const pr = PULL_REQUEST.exec(change.summary);
  const text = (change.notes ?? change.summary.replace(PULL_REQUEST, "")).trim();
  return { text: text.charAt(0).toUpperCase() + text.slice(1), pullRequest: pr ? Number(pr[1]) : undefined };
}

/** The bump the commits call for: a `Breaking:` line is major, a feat minor, a fix, style or refactor patch; repo alone none. */
export function bumpOf(changes: readonly Change[]): Bump | undefined {
  if (changes.some((change) => change.breaking.length > 0)) return "major";
  if (changes.some((change) => change.type === "feat")) return "minor";
  if (changes.some((change) => change.type === "fix" || change.type === "style" || change.type === "refactor")) return "patch";
  return undefined;
}

/**
 * The next version, or undefined when "auto" finds nothing a player would notice. The first release is 0.1.0 (1.0.0 when
 * major is asked). Before 1.0.0 an automatic major bump is a minor one: 1.0.0 is a decision, asked for with "major".
 */
export function nextVersion(previous: Version | undefined, changes: readonly Change[], request: BumpRequest): Version | undefined {
  if (!previous) return request === "major" ? { major: 1, minor: 0, patch: 0 } : { major: 0, minor: 1, patch: 0 };
  const found = request === "auto" ? bumpOf(changes) : request;
  const bump = request === "auto" && found === "major" && previous.major === 0 ? "minor" : found;
  if (bump === "major") return { major: previous.major + 1, minor: 0, patch: 0 };
  if (bump === "minor") return { major: previous.major, minor: previous.minor + 1, patch: 0 };
  if (bump === "patch") return { ...previous, patch: previous.patch + 1 };
  return undefined;
}

/** Why a release may not be cut from this branch, or undefined; a release/vX.Y branch only cuts X.Y patches. */
export function branchProblem(branch: string, next: Version): string | undefined {
  const match = RELEASE_BRANCH.exec(branch);
  if (!match) return `releases are cut from main or a release/v<major>.<minor> branch, not "${branch}"`;
  if (match[2] === undefined) return undefined;
  if (Number(match[2]) !== next.major || Number(match[3]) !== next.minor) return `${branch} only cuts v${match[2]}.${match[3]}.x patches, not ${tagOf(next)}`;
  return undefined;
}

/** Orders versions by major, minor, then patch: negative when `a` is lower, zero when equal. */
export function compareVersions(a: Version, b: Version): number {
  return a.major - b.major || a.minor - b.minor || a.patch - b.patch;
}

/**
 * Whether `tag` is the highest released version among `tags` (the tags of the repository; a name that is no release tag is
 * ignored; `tag` itself may be in the list or not, since the site deploys before the release makes its tag). The public site only ever takes the highest release, so a patch cut from a release branch after `main` shipped
 * a higher version, and a rerun of an older release's deploy, never put an older build on it (docs/releasing.md, Web app).
 */
export function isHighestRelease(tag: string, tags: readonly string[]): boolean {
  const version = parseTag(tag);
  if (!version) return false;
  return tags.every((other) => {
    const parsed = parseTag(other);
    return !parsed || compareVersions(parsed, version) <= 0;
  });
}
