import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import type { ReleaseNews } from "../../src/screens/news/news.ts";
import { flagValue as flag } from "../args.ts";
import { runScript, type Log } from "../log.ts";
import { newsFile, newsOf, NEWS_LIMIT } from "./news-file.ts";
import { changesSince } from "./plan.ts";
import { parseTag } from "./version.ts";

// Writes the versions the app's News screen lists (src/screens/news/releases.ts), from the release tags and the commits between
// them (docs/releasing.md, News in the app). Offline; reads only this checkout, so `git fetch --tags` first.
// Usage: pnpm release news [--planned <tag>]
//   --planned <tag>   puts the release being cut first, dated today: its changes are the commits since the newest tag. The
//                     release workflow's assets job passes the plan job's tag, so every build of the release holds its own notes.

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const TARGET = path.join(ROOT, "src", "screens", "news", "releases.ts");
const RELEASE_TAGS = "v[0-9]*.[0-9]*.[0-9]*";

function git(args: string[]): string {
  return execFileSync("git", args, { cwd: ROOT, encoding: "utf8", env: { ...process.env, TZ: "UTC" }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 }).trim();
}

/** The release tags reachable from HEAD, newest version first, each with the day it was made (UTC). */
function releasedTags(): { tag: string; date: string }[] {
  return git(["tag", "--merged", "HEAD", "--list", RELEASE_TAGS, "--sort=-version:refname", "--format=%(refname:short) %(creatordate:short-local)"])
    .split("\n")
    .map((line) => line.split(" "))
    .filter(([tag]) => parseTag(tag ?? "") !== undefined)
    .map(([tag = "", date = ""]) => ({ tag, date }));
}

function main(log: Log): void {
  const planned = flag(process.argv.slice(2), "--planned");
  if (planned !== undefined && !parseTag(planned)) throw new Error(`"${planned}" is not a release tag`);
  const tags = releasedTags();
  if (tags.length === 0) throw new Error("no release tag in this checkout: git fetch --tags first");
  const news: ReleaseNews[] = [];
  if (planned !== undefined && !tags.some(({ tag }) => tag === planned)) news.push(newsOf(planned, new Date().toISOString().slice(0, 10), changesSince(tags[0]?.tag)));
  for (const [index, { tag, date }] of tags.entries()) {
    if (news.length >= NEWS_LIMIT) break;
    news.push(newsOf(tag, date, changesSince(tags[index + 1]?.tag, tag)));
  }
  writeFileSync(TARGET, newsFile(news));
  log.notice(`${news.length} versions, ${news[0]?.version} first`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) void runScript("release:news", async (log) => main(log));
