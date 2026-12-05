import { BUNDLE_ID, sourceUrl } from "./sideload-source.ts";
import { HOW_TO_UPDATE } from "./player-notes.ts";
import { joinNames } from "./reach.ts";
import { plainMarkdown, wordsOf, type Change, type CommitType } from "./version.ts";

// The release notes, written from the commits since the last release (docs/agents/release-standards.md, Release notes).
// Pure: plan.ts gathers the commits, the versions and the APK's checksums. A player reads them top down: one sentence on the
// update, what to read before it, the highlights, the changes they see, then how to update. The contributor changes, the
// first-install steps and the checksums are in closed blocks below. The Discord announcement (discord/release.ts) reads the
// `##` headings, so the contributor sections keep theirs inside their block.

export type NotesInput = {
  tag: string;
  previousTag: string | undefined;
  changes: readonly Change[];
  /** owner/name on GitHub, for the compare link. */
  repository: string;
  catalogVersion: number;
  engineVersion: number;
  /** The scenarios whose open games the update can reach (reach.ts), by the names players read; undefined on the first release. */
  reach: { all: boolean; names: readonly string[] } | undefined;
  apk?: { name: string; sha256: string; certificateSha256: string | undefined };
  ipa?: { name: string; sha256: string };
  /** The installers the desktop jobs built (the .exe, .zip, .dmg, .AppImage and .deb), each with its SHA-256. */
  desktop?: readonly { name: string; sha256: string }[];
  /** The desktop build did not finish for this release (the publish job ships the phone builds without it): the notes say there are no desktop files instead of linking them. */
  desktopMissing?: boolean;
  /** The Windows installer was signed with the project's certificate (the plan job's desktop_signed output), so SmartScreen does not warn first. */
  windowsSigned?: boolean;
  /** The web app's address, given only while the web app is part of the pipeline (the plan job's webapp output: the Cloudflare secrets are set). The release workflow deploys it after the release is made. */
  webappUrl?: string;
  /** The TestFlight public link (the repository variable TESTFLIGHT_URL), set only while the optional TestFlight channel runs. */
  testflightUrl?: string;
};

// The sections a player reads, in order, each listing every commit of its type.
const PLAYER_SECTIONS: readonly { type: CommitType; title: string; one: string; many: string }[] = [
  { type: "feat", title: "New", one: "new feature", many: "new features" },
  { type: "fix", title: "Fixes", one: "fix", many: "fixes" },
  { type: "style", title: "Look and feel", one: "change to how the app looks", many: "changes to how the app looks" },
];
// The contributor sections, listed in full in a closed block (user request, 2026-11-17: no change is left out or only counted).
// Project holds the repo commits and any subject from before the commit standards, which has no type. discord/release.ts
// counts them by these titles.
const CONTRIBUTOR_SECTIONS: readonly { types: readonly (CommitType | undefined)[]; title: string }[] = [
  { types: ["refactor"], title: "Under the hood" },
  { types: ["repo", undefined], title: "Project (docs, tests, tooling, data refreshes)" },
];

/** The link that adds the app to Obtainium, which then installs each release from the Releases page (guide/install.md, Install). The
 * Android package is the iOS bundle id. */
export function obtainiumUrl(repository: string): string {
  const app = { id: BUNDLE_ID, url: `https://github.com/${repository}`, author: repository.split("/")[0], name: "Middle-Earth Player" };
  return `https://apps.obtainium.imranr.dev/redirect?r=obtainium://app/${encodeURIComponent(JSON.stringify(app))}`;
}

/** A change's line in its section: its words as plain text (wordsOf, plainMarkdown), the issues it settles and the ones it
 * refers to, then its pull request (GitHub links each `#n`). */
function changeLine(change: Change): string {
  const { text, pullRequest } = wordsOf(change);
  const parts = [plainMarkdown(text)];
  if (change.closes.length > 0) parts.push(`closes ${change.closes.map((n) => `#${n}`).join(", ")}`);
  if (change.refs.length > 0) parts.push(`see ${change.refs.map((n) => `#${n}`).join(", ")}`);
  return `- ${parts.join(" · ")}${pullRequest === undefined ? "" : ` (#${pullRequest})`}`;
}

/** The changes of the given types, those that settle an issue a player filed first (a stable sort keeps the rest in order). */
function linesOf(changes: readonly Change[], types: readonly (CommitType | undefined)[]): string[] {
  const picked = changes.filter((change) => types.includes(change.type));
  return [...picked.filter((change) => change.closes.length > 0), ...picked.filter((change) => change.closes.length === 0)].map(changeLine);
}

/** The opening sentence: how many changes of each kind a player sees. */
function summaryOf(changes: readonly Change[]): string {
  const counts = PLAYER_SECTIONS.flatMap(({ type, one, many }) => {
    const n = changes.filter((change) => change.type === type).length;
    return n === 0 ? [] : [`${n} ${n === 1 ? one : many}`];
  });
  return counts.length === 0 ? "This update changes nothing you see: its work is behind the scenes." : `This update brings ${joinNames(counts)}.`;
}

/** The short steps for a player who has the app, then every first-install step in a closed block. */
function installLines(input: NotesInput): string[] {
  const guide = `https://github.com/${input.repository}/blob/main/guide/install.md`;
  const update = [
    "- Android: Obtainium installs the update by itself. Or download the `.apk` below and open it: it installs over the earlier release.",
    "- iPhone and iPad: SideStore or AltStore offers the update from the source you added. Or install the `.ipa` below.",
    input.desktopMissing
      ? "- Windows, Mac and Linux: the desktop app is not part of this release, because its build did not finish. The next release brings it."
      : "- Windows, Mac and Linux: download the installer for your computer below and install it as before.",
    ...(input.webappUrl ? [`- Web app: open ${input.webappUrl}. It takes the new version by itself once this release is made.`] : []),
    ...(input.testflightUrl ? [`- TestFlight: the update reaches [the beta](${input.testflightUrl}) once Apple has reviewed the build.`] : []),
  ];
  const first = [
    "- Android: download the `.apk` below and open it. Allow your browser or file manager to install unknown apps when it asks. It installs over an earlier release and keeps your campaigns.",
    `- Android, with automatic updates: install [Obtainium](https://obtainium.imranr.dev), then tap [Add to Obtainium](${obtainiumUrl(input.repository)}) on your phone, or add \`https://github.com/${input.repository}\` in Obtainium yourself. It installs each new release over the last and keeps your campaigns.`,
    `- iPhone and iPad: in SideStore or AltStore, add the source \`${sourceUrl(input.repository)}\` and install Middle-Earth Player from it, or install the \`.ipa\` below. It is signed with your own Apple ID, updates over an earlier release and keeps your campaigns. The [install guide](${guide}) has the steps.`,
    ...(input.desktopMissing
      ? []
      : [
        input.windowsSigned
          ? "- Windows: download the `-win-x64.exe` installer below and run it, or unzip the `-win-x64.zip` and run the app from the folder without installing. The installer is signed."
          : "- Windows: download the `-win-x64.exe` installer below and run it, or unzip the `-win-x64.zip` and run the app from the folder without installing. The app is not signed, so Windows SmartScreen warns first: choose More info, then Run anyway.",
        "- Mac: download the `.dmg`, open it and drag Middle-Earth Player to Applications. The app is not signed by Apple, so the first time, right-click it and choose Open, then Open again. It runs on Apple silicon and Intel Macs.",
        "- Linux: download the `.AppImage`, make it executable (`chmod +x`) and run it, or install the `.deb` with your package manager.",
        "- The desktop app plays fully offline and keeps your campaigns on that computer; Settings can back them up to a file.",
      ]),
    ...(input.webappUrl ? [`- Web app, for any phone, tablet or computer with a recent browser: open ${input.webappUrl}, with nothing to install. On an iPhone or iPad, Share, then Add to Home Screen. It plays offline once opened, and keeps your campaigns in that browser: Settings, Saves can back them up.`] : []),
    ...(input.testflightUrl ? [`- Or join the TestFlight beta through [its public link](${input.testflightUrl}); a release reaches it once Apple has reviewed the build.`] : []),
  ];
  return [
    `## ${HOW_TO_UPDATE}`,
    "",
    ...update,
    "",
    `Your campaigns are kept. New to the app? The [install guide](${guide}) has every step.`,
    "",
    ...closedBlock("First-time install", first),
  ];
}

/** Every file's SHA-256 and the signing certificate in one table, with the data and engine versions. */
function checksumLines(input: NotesInput): string[] {
  const files = [...(input.apk ? [input.apk] : []), ...(input.ipa ? [input.ipa] : []), ...(input.desktop ?? [])];
  const rows = files.map((file) => `| \`${file.name}\` | \`${file.sha256}\` |`);
  if (input.apk?.certificateSha256) rows.push(`| Android signing certificate | \`${input.apk.certificateSha256}\` |`);
  const table = rows.length > 0 ? ["| File | SHA-256 |", "| --- | --- |", ...rows, ""] : [];
  return closedBlock(rows.length > 0 ? "Checksums and versions" : "Versions", [...table, `Card data version ${input.catalogVersion} · engine version ${input.engineVersion}`]);
}

/** A closed `<details>` block; the blank lines let GitHub render the Markdown inside it. */
function closedBlock(summary: string, lines: readonly string[]): string[] {
  return ["<details>", `<summary>${summary}</summary>`, "", ...lines, "", "</details>", ""];
}

export function renderNotes(input: NotesInput): string {
  const out: string[] = [];
  const warnings = input.changes.flatMap((change) => change.breaking.map(plainMarkdown));
  if (input.previousTag && input.reach?.all) warnings.push("Open games of any scenario may ask you to continue or restart; the campaign log is kept.");
  else if (input.previousTag && input.reach && input.reach.names.length > 0) warnings.push(`Open games of ${joinNames(input.reach.names)} may ask you to continue or restart; the campaign log is kept.`);
  out.push(input.previousTag ? summaryOf(input.changes) : "The first release.", "");
  if (warnings.length > 0) out.push("## Before you update", "", ...warnings.map((line) => `- ${line}`), "");
  const highlights = input.changes.flatMap((change) => (change.highlights ?? []).map(plainMarkdown));
  if (highlights.length > 0) out.push("## Highlights", "", ...highlights.map((line) => `- ${line}`), "");
  for (const { type, title } of PLAYER_SECTIONS) {
    const lines = linesOf(input.changes, [type]);
    if (lines.length > 0) out.push(`## ${title}`, "", ...lines, "");
  }
  const contributor = CONTRIBUTOR_SECTIONS.flatMap(({ types, title }) => {
    const lines = linesOf(input.changes, types);
    return lines.length === 0 ? [] : [{ title, lines }];
  });
  const count = contributor.reduce((sum, section) => sum + section.lines.length, 0);
  if (count > 0) out.push(...closedBlock(`For contributors (${count} ${count === 1 ? "change" : "changes"})`, contributor.flatMap(({ title, lines }) => [`## ${title}`, "", ...lines, ""]).slice(0, -1)));
  out.push(...installLines(input), ...checksumLines(input));
  if (input.previousTag) out.push(`[All changes since ${input.previousTag}](https://github.com/${input.repository}/compare/${input.previousTag}...${input.tag})`, "");
  return `${out.join("\n").trimEnd()}\n`;
}
