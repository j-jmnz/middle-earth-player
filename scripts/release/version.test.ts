import { describe, expect, it } from "vitest";

import { branchProblem, bumpOf, isHighestRelease, nextVersion, parseCommit, parseTag, tagOf, wordsOf, type Change } from "./version.ts";

const change = (subject: string, body = ""): Change => parseCommit(subject, body);

describe("release versions (docs/agents/release-standards.md, Versioning)", () => {
  it("reads and writes release tags only in v<major>.<minor>.<patch>", () => {
    expect(parseTag("v1.20.3")).toEqual({ major: 1, minor: 20, patch: 3 });
    for (const tag of ["1.2.3", "v1.2", "v01.2.3", "v1.2.3-rc.1"]) expect(parseTag(tag)).toBeUndefined();
    expect(tagOf({ major: 0, minor: 4, patch: 0 })).toBe("v0.4.0");
  });

  it("reads a commit's type, summary and Breaking lines", () => {
    expect(change("feat: Lost in Mirkwood is playable (#40)", "Body.\n\nBreaking: Saves from 0.3 open with no scenario\n")).toEqual({
      type: "feat",
      summary: "Lost in Mirkwood is playable (#40)",
      breaking: ["Saves from 0.3 open with no scenario"],
      closes: [],
      refs: [],
    });
    expect(change("README: add an Accessibility section").type).toBeUndefined();
  });

  it("reads the issues a body closes and the ones it refers to (docs/agents/issue-standards.md, Finish)", () => {
    const body = "Summary.\n\nSettles #11\nCloses #12\nfixes: #13, #14\nResolved #15 and #16\nRefs #17 #12\nThis line names #18 in passing.\n";
    expect(change("fix: A (#41)", body)).toMatchObject({ closes: [11, 12, 13, 14, 15, 16], refs: [17] });
    expect(change("fix: A", "Prefixes #3\nCloses issue 4")).toMatchObject({ closes: [], refs: [] });
  });

  it("bumps major for a Breaking line, minor for a feat, patch for a fix, style or refactor, and nothing for repo alone", () => {
    expect(bumpOf([change("fix: A", "Breaking: Saves reset")])).toBe("major");
    expect(bumpOf([change("fix: A"), change("feat: B")])).toBe("minor");
    for (const type of ["fix", "style", "refactor"]) expect(bumpOf([change(`${type}: A`), change("repo: B")])).toBe("patch");
    expect(bumpOf([change("repo: A"), change("Untyped")])).toBeUndefined();
  });

  it("starts at 0.1.0, keeps an automatic major bump minor before 1.0.0, and takes an asked bump as given", () => {
    expect(nextVersion(undefined, [], "auto")).toEqual({ major: 0, minor: 1, patch: 0 });
    expect(nextVersion(undefined, [], "major")).toEqual({ major: 1, minor: 0, patch: 0 });
    const breaking = [change("fix: A", "Breaking: Saves reset")];
    expect(nextVersion({ major: 0, minor: 3, patch: 2 }, breaking, "auto")).toEqual({ major: 0, minor: 4, patch: 0 });
    expect(nextVersion({ major: 1, minor: 3, patch: 2 }, breaking, "auto")).toEqual({ major: 2, minor: 0, patch: 0 });
    expect(nextVersion({ major: 0, minor: 3, patch: 2 }, [change("repo: A")], "auto")).toBeUndefined();
    expect(nextVersion({ major: 0, minor: 3, patch: 2 }, [change("repo: A")], "patch")).toEqual({ major: 0, minor: 3, patch: 3 });
    expect(nextVersion({ major: 0, minor: 3, patch: 2 }, [], "major")).toEqual({ major: 1, minor: 0, patch: 0 });
  });

  it("cuts releases from main, and only matching patches from a release branch", () => {
    expect(branchProblem("main", { major: 0, minor: 4, patch: 0 })).toBeUndefined();
    expect(branchProblem("release/v0.3", { major: 0, minor: 3, patch: 3 })).toBeUndefined();
    expect(branchProblem("release/v0.3", { major: 0, minor: 4, patch: 0 })).toBeDefined();
    expect(branchProblem("fix/staging-attacks", { major: 0, minor: 4, patch: 0 })).toBeDefined();
  });
});

describe("the public site takes the highest release only (docs/releasing.md, Web app)", () => {
  const tags = ["v0.3.0", "v0.4.0", "v0.4.1", "v0.10.0", "release/v0.3", "latest"];

  it("accepts the highest version, compared as numbers", () => {
    expect(isHighestRelease("v0.10.0", tags)).toBe(true);
    expect(isHighestRelease("v1.0.0", tags)).toBe(true);
  });

  it("refuses a patch of an older line and a rerun of an older release", () => {
    expect(isHighestRelease("v0.3.1", tags)).toBe(false);
    expect(isHighestRelease("v0.4.1", tags)).toBe(false);
  });

  it("takes a planned tag the repository does not hold yet as it takes a made one, and a rerun finds the same answer", () => {
    expect(isHighestRelease("v0.10.1", tags)).toBe(true);
    expect(isHighestRelease("v0.10.1", [...tags, "v0.10.1"])).toBe(true);
    expect(isHighestRelease("v0.9.1", tags)).toBe(false);
    expect(isHighestRelease("v0.1.0", [])).toBe(true);
  });

  it("accepts the only release, and refuses a name that is no release tag", () => {
    expect(isHighestRelease("v0.1.0", ["v0.1.0"])).toBe(true);
    expect(isHighestRelease("main", tags)).toBe(false);
  });
});

describe("a change in a player's words (docs/agents/release-standards.md, Release notes)", () => {
  it("reads the Notes and Highlight lines, and keeps the pull request apart from the words", () => {
    const withNotes = parseCommit("fix: Answer the pages with their bytes for Safari (#395)", "Why.\n\nNotes: The web app opens again in Safari.\nHighlight: Safari works.\nHighlight: So does Firefox.");
    expect(withNotes).toMatchObject({ notes: "The web app opens again in Safari.", highlights: ["Safari works.", "So does Firefox."] });
    expect(wordsOf(withNotes)).toEqual({ text: "The web app opens again in Safari.", pullRequest: 395 });
    expect(parseCommit("repo: Add a page (#629)", "Unlisted: For the owner\nonly.\nSettles #1").unlisted).toBe("For the owner only.");
    const plain = parseCommit("feat: add Nightmare scenarios (#372)", "Release notes: none here");
    expect(plain.notes).toBeUndefined();
    expect(plain.highlights).toBeUndefined();
    expect(plain.unlisted).toBeUndefined();
    expect(wordsOf(plain)).toEqual({ text: "Add Nightmare scenarios", pullRequest: 372 });
    expect(wordsOf(parseCommit("Add open-source community files", ""))).toEqual({ text: "Add open-source community files", pullRequest: undefined });
  });

  it("reads a labelled line wrapped over several lines whole, up to the next paragraph, label or issue line", () => {
    const body = [
      "Why.",
      "",
      "Notes: The first post to Discord now shows a preview of the post and",
      "asks in one line.",
      "Highlight: Earned feats now sit in a lit seat with a check, feats not earned",
      "  stay dim.",
      "Highlight: One more.",
      "Breaking: Saved decks from before 1.0 are",
      "dropped.",
      "Settles #12",
      "",
      "### style: Show a preview",
      "Notes: Ignored, a later Notes line.",
    ].join("\n");
    expect(parseCommit("style: Show a preview (#540)", body)).toMatchObject({
      notes: "The first post to Discord now shows a preview of the post and asks in one line.",
      highlights: ["Earned feats now sit in a lit seat with a check, feats not earned stay dim.", "One more."],
      breaking: ["Saved decks from before 1.0 are dropped."],
      closes: [12],
    });
    expect(parseCommit("fix: Keep it", "Notes: Ends here.\nMeasure: 3 s to 1 s.").notes).toBe("Ends here.");
    expect(parseCommit("fix: Keep it", "Notes: Ends here.\n- a list item").notes).toBe("Ends here.");
  });
});
