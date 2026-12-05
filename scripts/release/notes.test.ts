import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { WEBAPP_ORIGIN } from "../../webapp/identity.ts";
import { obtainiumUrl, renderNotes, type NotesInput } from "./notes.ts";
import { playerNotes } from "./player-notes.ts";
import { parseCommit, plainMarkdown } from "./version.ts";

const base: NotesInput = {
  tag: "v0.4.0",
  previousTag: "v0.3.2",
  changes: [
    parseCommit("feat: Lost in Mirkwood is playable (#40)", ""),
    parseCommit("fix: Staging attackers make their additional attacks (#41)", "Breaking: Saves made in 0.3 lose their open scenario"),
    parseCommit("style: The quest card shows its stage number (#42)", ""),
    parseCommit("repo: Refresh the card data (#43)", ""),
    parseCommit("repo: Tidy the brief (#44)", ""),
  ],
  repository: "j-jmnz/middle-earth-player",
  catalogVersion: 123,
  engineVersion: 25,
  reach: undefined,
};

describe("release notes (docs/agents/release-standards.md, Release notes)", () => {
  it("lists every commit by section, repo commits under Project, and links the comparison", () => {
    const notes = renderNotes(base);
    expect(notes).toContain("## Before you update\n\n- Saves made in 0.3 lose their open scenario\n");
    expect(notes).toContain("## New\n\n- Lost in Mirkwood is playable (#40)\n");
    expect(notes).toContain("## Fixes\n\n- Staging attackers make their additional attacks (#41)\n");
    expect(notes).toContain("## Look and feel\n\n- The quest card shows its stage number (#42)\n");
    expect(notes).not.toContain("Under the hood");
    expect(notes).toContain("## Project (docs, tests, tooling, data refreshes)\n\n- Refresh the card data (#43)\n- Tidy the brief (#44)\n");
    expect(notes).not.toContain("Plus ");
    expect(notes).toContain("[All changes since v0.3.2](https://github.com/j-jmnz/middle-earth-player/compare/v0.3.2...v0.4.0)");
    expect(notes.indexOf("Before you update")).toBeLessThan(notes.indexOf("## New"));
  });

  it("opens with one sentence that counts the changes a player sees", () => {
    expect(renderNotes(base).startsWith("This update brings 1 new feature, 1 fix and 1 change to how the app looks.\n")).toBe(true);
    const fixes = [parseCommit("fix: Fix one (#1)", ""), parseCommit("fix: Fix two (#2)", "")];
    expect(renderNotes({ ...base, changes: fixes }).startsWith("This update brings 2 fixes.\n")).toBe(true);
    expect(renderNotes({ ...base, changes: [parseCommit("refactor: Split a module (#3)", "")] }).startsWith("This update changes nothing you see")).toBe(true);
  });

  it("puts the contributor sections in one closed block, every line still listed, before How to update", () => {
    const notes = renderNotes({ ...base, changes: [...base.changes, parseCommit("refactor: Split the combat module (#45)", "")] });
    const open = notes.indexOf("<details>\n<summary>For contributors (3 changes)</summary>\n\n## Under the hood\n\n- Split the combat module (#45)\n\n## Project");
    expect(open).toBeGreaterThan(notes.indexOf("## Look and feel"));
    expect(open).toBeLessThan(notes.indexOf("## How to update"));
    expect(renderNotes({ ...base, changes: base.changes.slice(0, 3) })).not.toContain("For contributors");
  });

  it("gives a Notes line in place of the subject, a capital first letter, and Highlight lines on top", () => {
    const changes = [
      parseCommit("fix: Answer the web app's pages with their bytes for Safari (#395)", "Notes: The web app opens again in Safari.\nSettles #392"),
      parseCommit("feat: add Nightmare scenarios (#372)", "Highlight: Every scenario now has its Nightmare version."),
    ];
    const notes = renderNotes({ ...base, changes });
    expect(notes).toContain("## Fixes\n\n- The web app opens again in Safari. · closes #392 (#395)\n");
    expect(notes).not.toContain("bytes for Safari");
    expect(notes).toContain("## Highlights\n\n- Every scenario now has its Nightmare version.\n\n## New\n\n- Add Nightmare scenarios (#372)\n");
  });

  it("lists the fixes of issues players filed first", () => {
    const changes = [parseCommit("fix: Fix a thing we found (#10)", ""), parseCommit("fix: Fix a thing a player filed (#11)", "Settles #9")];
    expect(renderNotes({ ...base, changes })).toContain("## Fixes\n\n- Fix a thing a player filed · closes #9 (#11)\n- Fix a thing we found (#10)\n");
  });

  it("adds the issues each change closes and refers to (docs/agents/release-standards.md, Release notes)", () => {
    const notes = renderNotes({ ...base, changes: [parseCommit("fix: Make Hasty Stroke cancel the shadow effect (#105)", "Settles #99\nRefs #94")] });
    expect(notes).toContain("## Fixes\n\n- Make Hasty Stroke cancel the shadow effect · closes #99 · see #94 (#105)\n");
  });

  it("lists a subject from before the commit standards under Project", () => {
    expect(renderNotes({ ...base, changes: [parseCommit("Add open-source community files", "")] })).toContain("## Project (docs, tests, tooling, data refreshes)\n\n- Add open-source community files\n");
  });

  it("says the Windows installer is unsigned unless the plan found the certificate", () => {
    expect(renderNotes(base)).toContain("The app is not signed, so Windows SmartScreen warns first");
    const signed = renderNotes({ ...base, windowsSigned: true });
    expect(signed).toContain("The installer is signed.");
    expect(signed).not.toContain("SmartScreen");
  });

  it("names the scenarios whose open games the update can reach, and warns of nothing when none", () => {
    const some = renderNotes({ ...base, changes: [], reach: { all: false, names: ["The Oath", "The Drowned Ruins"] } });
    expect(some).toContain("## Before you update\n\n- Open games of The Oath and The Drowned Ruins may ask you to continue or restart");
    expect(renderNotes({ ...base, changes: [], reach: { all: true, names: [] } })).toContain("- Open games of any scenario may ask you to continue or restart");
    expect(renderNotes({ ...base, changes: [], reach: { all: false, names: [] } })).not.toContain("Before you update");
  });

  it("adds the APK's checksums, and marks the first release without a comparison", () => {
    const apk = { name: "middle-earth-player-v0.1.0.apk", sha256: "ab12", certificateSha256: "cd34" };
    const notes = renderNotes({ ...base, tag: "v0.1.0", previousTag: undefined, reach: undefined, apk });
    expect(notes.startsWith("The first release.\n")).toBe(true);
    expect(notes).not.toContain("compare/");
    expect(notes).toContain("<summary>Checksums and versions</summary>\n\n| File | SHA-256 |\n| --- | --- |\n| `middle-earth-player-v0.1.0.apk` | `ab12` |\n| Android signing certificate | `cd34` |\n");
    expect(notes).toContain("Card data version 123 · engine version 25");
  });

  it("gives the SideStore and AltStore source, and the TestFlight beta only while its link is set", () => {
    const notes = renderNotes({ ...base, ipa: { name: "middle-earth-player-v0.4.0.ipa", sha256: "ef56" } });
    expect(notes).toContain("add the source `https://github.com/j-jmnz/middle-earth-player/releases/latest/download/source.json`");
    expect(notes).toContain("| `middle-earth-player-v0.4.0.ipa` | `ef56` |");
    expect(notes).not.toContain("TestFlight");
    const flight = renderNotes({ ...base, testflightUrl: "https://testflight.apple.com/join/abc" });
    expect(flight).toContain("- TestFlight: the update reaches [the beta](https://testflight.apple.com/join/abc)");
    expect(flight).toContain("[its public link](https://testflight.apple.com/join/abc)");
  });

  it("links the app into Obtainium for Android updates, with the link the install guide gives", () => {
    const url = obtainiumUrl(base.repository);
    expect(JSON.parse(decodeURIComponent(url.split("obtainium://app/")[1] ?? ""))).toEqual({
      id: "com.middleearth.player",
      url: "https://github.com/j-jmnz/middle-earth-player",
      author: "j-jmnz",
      name: "Middle-Earth Player",
    });
    expect(renderNotes(base)).toContain(`[Add to Obtainium](${url})`);
    expect(readFileSync(new URL("../../guide/install.md", import.meta.url), "utf8")).toContain(`[Add to Obtainium](${url})`);
  });

  it("gives a Windows, a Mac and a Linux install line, and each desktop file's checksum", () => {
    const notes = renderNotes({
      ...base,
      desktop: [
        { name: "middle-earth-player-v0.4.0-win-x64.exe", sha256: "aa11" },
        { name: "middle-earth-player-v0.4.0-mac-universal.dmg", sha256: "bb22" },
        { name: "middle-earth-player-v0.4.0-linux-x64.AppImage", sha256: "cc33" },
      ],
    });
    expect(notes).toContain("- Windows: download the `-win-x64.exe` installer");
    expect(notes).toContain("SmartScreen warns first: choose More info, then Run anyway");
    expect(notes).toContain("- Mac: download the `.dmg`");
    expect(notes).toContain("right-click it and choose Open");
    expect(notes).toContain("- Linux: download the `.AppImage`");
    expect(notes).toContain("\n| `middle-earth-player-v0.4.0-win-x64.exe` | `aa11` |\n| `middle-earth-player-v0.4.0-mac-universal.dmg` | `bb22` |\n| `middle-earth-player-v0.4.0-linux-x64.AppImage` | `cc33` |\n");
    expect(notes).toContain("- Windows, Mac and Linux: download the installer for your computer below");
    // The install lines are there before any file is built, as the Android and iPhone ones are.
    expect(renderNotes(base)).toContain("- Windows: download");
    expect(renderNotes(base)).not.toContain("SHA-256");
    expect(renderNotes(base)).toContain("<summary>Versions</summary>");
  });

  it("says the desktop app is missing, with no desktop install line, when its build did not finish", () => {
    const notes = renderNotes({ ...base, desktopMissing: true });
    expect(notes).toContain("the desktop app is not part of this release");
    for (const gone of ["- Windows: download", "- Mac: download", "- Linux: download", "plays fully offline"]) expect(notes).not.toContain(gone);
    expect(notes).toContain("- Android: download the `.apk`");
    expect(notes).toContain("- iPhone and iPad:");
  });

  it("gives the web app's address only when the web app is part of the pipeline", () => {
    expect(renderNotes(base)).not.toContain("Web app");
    const notes = renderNotes({ ...base, webappUrl: WEBAPP_ORIGIN });
    expect(notes).toContain(`- Web app, for any phone, tablet or computer with a recent browser: open ${WEBAPP_ORIGIN}, with nothing to install.`);
    expect(notes).toContain("Add to Home Screen");
    expect(notes).toContain(`- Web app: open ${WEBAPP_ORIGIN}. It takes the new version by itself`);
    // It sits in both install lists, after the installers and before the TestFlight line.
    expect(notes.indexOf("- Web app,")).toBeGreaterThan(notes.indexOf("- Android: download"));
    const withFlight = renderNotes({ ...base, webappUrl: WEBAPP_ORIGIN, testflightUrl: "https://testflight.apple.com/join/abc" });
    expect(withFlight.indexOf("- Web app,")).toBeLessThan(withFlight.indexOf("TestFlight beta"));
    expect(withFlight.indexOf("- Web app:")).toBeLessThan(withFlight.indexOf("- TestFlight:"));
  });

  it("writes a commit's own words as plain text: no mention, link, picture, code span or HTML", () => {
    expect(plainMarkdown("Fix @j-jmnz's [link](https://x.test) <img src=x> `code` C:\\dir (#12)")).toBe("Fix @\u200bj-jmnz's \\[link](https://\u200bx.test) \\<img src=x> \\`code\\` C:\\\\dir (#12)");
    expect(plainMarkdown("See https://x.test and WWW.x.test")).toBe("See https://\u200bx.test and WWW.\u200bx.test");
    const changes = [parseCommit("fix: Thank @everyone ![x](https://x.test/p.png) (#7)", "Breaking: <b>Saves</b> from @old are lost\n\nSettles #4")];
    const notes = renderNotes({ tag: "v1.0.0", previousTag: "v0.9.0", repository: "owner/repo", catalogVersion: 1, engineVersion: 1, reach: undefined, changes });
    expect(notes).toContain("- \\<b>Saves\\</b> from @\u200bold are lost");
    expect(notes).toContain("- Thank @\u200beveryone !\\[x](https://\u200bx.test/p.png) · closes #4 (#7)");
    expect(notes).not.toMatch(/@\w/);
    // The links the notes write themselves stay links.
    expect(notes).toContain("[All changes since v0.9.0](https://github.com/owner/repo/compare/v0.9.0...v1.0.0)");
  });

  it("gives an app's update text only what changed, with no install steps, contributor lines or checksums", () => {
    const notes = renderNotes({ ...base, apk: { name: "middle-earth-player.apk", sha256: "ab12", certificateSha256: undefined } });
    const part = playerNotes(notes);
    expect(part).toContain("## Before you update");
    expect(part).toContain("## Look and feel\n\n- The quest card shows its stage number (#42)\n");
    for (const gone of ["For contributors", "Tidy the brief", "How to update", "SHA-256", "Obtainium"]) expect(part).not.toContain(gone);
    expect(playerNotes("## New\n\n- A\n")).toBe("## New\n\n- A\n");
  });
});
