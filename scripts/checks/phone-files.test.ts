// A branch that holds desktop work leaves every phone-only file as it was (docs/architecture.md, Screens; user instruction, 2026-11-16):
// the web gets its own variants, and a shared file gains only branches a phone cannot run. The changed files are the working tree's and the new
// files' against the merge base with origin/main; after a squash merge the diff is empty, and a branch with no desktop file is not held to it.
// Nor is a branch that changes the phone on purpose and says so in a commit body line `Phone-change: <reason>` (user instruction, 2026-12-06).
import { execFileSync } from "node:child_process";
import { describe, expect, test } from "vitest";

import { isDesktopWork, isPhoneOnly, phoneChangeDeclared, phoneFilesTouchedByDesktop } from "./phone-files.ts";
import { ROOT } from "./tracked.ts";

function git(...args: string[]): string {
  return execFileSync("git", args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
}

// The files that differ from the merge base with origin/main and the branch's commit messages, or null when git or the base is not there (a shallow checkout).
function changedSinceBase(): { changed: string[]; messages: string } | null {
  try {
    const base = git("merge-base", "HEAD", "origin/main").trim();
    if (!base) return null;
    const changed = git("diff", "--name-only", base).split("\n");
    const added = git("ls-files", "--others", "--exclude-standard").split("\n");
    return { changed: [...new Set([...changed, ...added])].filter(Boolean), messages: git("log", "--format=%B", `${base}..HEAD`) };
  } catch {
    return null;
  }
}

describe("phone-only files", () => {
  test("which files are which", () => {
    expect(["src/play/canvas/table-canvas.native.tsx", "src/x/use.ios.ts", "a.android.tsx", "modules/skia/x.ts", "app.json", "plugins/p.js", "eas.json"].every(isPhoneOnly)).toBe(true);
    expect(["src/play/canvas/table-canvas.tsx", "src/play/spotlight/burn.ts", "package.json"].some(isPhoneOnly)).toBe(false);
    expect(["desktop/main.ts", "src/ui/skia/skia-web.ts", "src/x/y.canvaskit.tsx", "metro.config.js", "src/screens/booklets/web/open-pdf.ts", "src/ui/web/shown.ts"].every(isDesktopWork)).toBe(true);
    expect(["src/screens/booklets/store.ts", "src/web.ts", "scripts/checks/a11y-web.ts"].some(isDesktopWork)).toBe(false);
  });

  test("a change with desktop work names the phone files it touches; one without is not held", () => {
    expect(phoneFilesTouchedByDesktop(["src/ui/skia/skia-web.ts", "src/a.native.ts", "src/b.ts"])).toEqual(["src/a.native.ts"]);
    expect(phoneFilesTouchedByDesktop(["src/a.native.ts", "src/b.ts"])).toEqual([]);
  });

  test("a Phone-change line in a commit body declares a phone change, with its reason", () => {
    expect(phoneChangeDeclared("feat: Reword Settings\n\nThe words change.\nPhone-change: The settings texts change on every platform\n\nfix: Other\n")).toBe("The settings texts change on every platform");
    expect(phoneChangeDeclared("fix: A\r\n\r\nPhone-change:   first  \r\n\nfix: B\n\nPhone-change: second\n")).toBe("first");
    // Not at the start of a line, with no reason, or in other words: no declaration.
    expect(phoneChangeDeclared("fix: A\n\nSee Phone-change: no\n  Phone-change: indented\nPhone-change:\nPhone-change:   \nphone-change: lower\nPhone change: spaced\n")).toBeNull();
    expect(phoneChangeDeclared("")).toBeNull();
  });

  test("no phone-only file differs from the merge base on a branch with desktop work, unless a commit declares the phone change", (context) => {
    const branch = changedSinceBase();
    if (!branch) context.skip("no git history to the merge base with origin/main (a shallow checkout)");
    if (phoneChangeDeclared(branch?.messages ?? "") !== null) return;
    const touched = phoneFilesTouchedByDesktop(branch?.changed ?? []);
    expect(touched, `desktop work must leave these phone files untouched, or a commit body says "Phone-change: <reason>": ${touched.join(", ")}`).toEqual([]);
  });
});
