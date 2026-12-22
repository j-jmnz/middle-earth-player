import { describe, expect, it } from "vitest";

import { LINE_LIMIT, newsFile, newsOf } from "./news-file.ts";
import { parseCommit } from "./version.ts";

const fix = parseCommit("fix: Staging attackers make their additional attacks (#41)", "Breaking: Saves made in 0.3 lose their open scenario");
const feat = parseCommit("feat: Build Lost in Mirkwood (#40)", "Notes: Lost in Mirkwood is playable.");

describe("a version on the News screen (docs/releasing.md, News in the app)", () => {
  it("lists what a player sees, what is new first, with no pull request number", () => {
    expect(newsOf("v0.4.0", "2026-12-22", [fix, parseCommit("repo: Tidy the brief (#44)", ""), feat])).toEqual({
      version: "0.4.0",
      date: "2026-12-22",
      before: ["Saves made in 0.3 lose their open scenario"],
      lines: ["Lost in Mirkwood is playable.", "Staging attackers make their additional attacks"],
    });
  });

  it("lists only its highlights when it has any", () => {
    expect(newsOf("v0.4.0", "2026-12-22", [feat, parseCommit("feat: Add a mode (#45)", "Highlight: A new way to play.")]).lines).toEqual(["A new way to play."]);
  });

  it("leaves out an unlisted change and keeps a long list short", () => {
    expect(newsOf("v0.4.0", "2026-12-22", [parseCommit("feat: Add a hidden thing (#46)", "Unlisted: not ready")]).lines).toEqual([]);
    expect(newsOf("v0.4.0", "2026-12-22", Array.from({ length: 20 }, (_, at) => parseCommit(`fix: Mend part ${at}`, ""))).lines).toHaveLength(LINE_LIMIT);
  });

  it("writes a module that holds the versions as data", () => {
    const news = [newsOf("v0.4.0", "2026-12-22", [parseCommit('fix: Show "useScan" and `${x}` as they are', "")])];
    const source = newsFile(news);
    expect(JSON.parse(source.slice(source.indexOf("= [") + 2, source.lastIndexOf(";")))).toEqual(news);
  });
});
