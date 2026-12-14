// Statistics are contained (docs/architecture.md, Statistics): nothing but a few named entry files knows that the statistics module exists, and one file names the stats server. A file outside `src/screens/stats/`
// that imports the module fails unless it is listed with the one module file it may import, and so does a file outside the host's few places that writes the server's address.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { ROOT, tracked } from "./tracked.ts";

const MODULE = "src/screens/stats/";

/** The files outside the module that may import one module file each: the app's root starts it, the update frame hosts the sheet, the Settings pages draw the Community page and its line, Settings' platform reads whether the server is live, the Profile and the feat's sheet read the community totals, and the policy test reads the intervals. */
const ENTRY: Readonly<Record<string, readonly string[]>> = {
  "src/screens/routes/_layout.tsx": ["src/screens/stats/mount"],
  "src/screens/update/ribbon.tsx": ["src/screens/stats/sheet-host"],
  "src/screens/update/ribbon.canvaskit.tsx": ["src/screens/stats/sheet-host"],
  "src/screens/settings/page.tsx": ["src/screens/stats/settings-page"],
  "src/screens/settings/home.tsx": ["src/screens/stats/summary"],
  "src/screens/settings/home.canvaskit.tsx": ["src/screens/stats/summary"],
  "src/screens/settings/platform.ts": ["src/screens/stats/host"],
  // The policy test reads the intervals the policy states from the module's one file of plain numbers.
  "scripts/checks/privacy-policy.test.ts": ["src/screens/stats/timing"],
  // The Profile asks for the totals on a tap and the feat's sheet reads the copy it left (stats/totals.ts).
  "src/screens/profile/view.tsx": ["src/screens/stats/totals"],
  "src/screens/feats/sheet.tsx": ["src/screens/stats/totals"],
};

/** The files that may write the stats server's address: the host constant, the desktop shell's request policy and server headers, the web app's site headers, the stats scripts, and this test. */
const MAY_NAME_HOST: readonly RegExp[] = [
  /^src\/screens\/stats\/host\.ts$/,
  /^desktop\/(policy|serve)(\.test)?\.ts$/,
  /^scripts\/webapp\/site(\.test)?\.ts$/,
  /^scripts\/stats\//,
  /^scripts\/checks\/stats-contained\.test\.ts$/,
];

const HOST = /stats\.ringsplayer\.app/;

/** The module specifiers of a source: `from "x"`, `import("x")`, `require("x")` and a bare `import "x"`. */
function specifiersOf(source: string): string[] {
  const found: string[] = [];
  for (const match of source.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\s*\(\s*|\bimport\s+)["']([^"']+)["']/g)) found.push(match[1] ?? "");
  return found;
}

/** The repo-relative path a specifier of `file` names: a relative one, or the `@/` alias of `src/`; null for a package. */
function resolveSpecifier(file: string, specifier: string): string | null {
  if (specifier.startsWith("@/")) return path.posix.join("src", specifier.slice(2));
  if (specifier.startsWith(".")) return path.posix.join(path.posix.dirname(file), specifier);
  return null;
}

const insideModule = (target: string): boolean => `${target}/`.startsWith(MODULE) || target.startsWith(MODULE);

/** The files outside the module (and this test) that import it by a file the entry table does not give them. */
function importersOf(files: readonly string[], entry: Readonly<Record<string, readonly string[]>>): string[] {
  return files
    .filter((file) => !file.startsWith(MODULE) && file !== "scripts/checks/stats-contained.test.ts")
    .filter((file) =>
      specifiersOf(readFileSync(path.join(ROOT, file), "utf8")).some((specifier) => {
        const target = resolveSpecifier(file, specifier);
        return target !== null && insideModule(target) && !(entry[file] ?? []).includes(target.replace(/\.tsx?$/, ""));
      }),
    );
}

const SCANNED = ["src", "desktop", "webapp", "scripts", "test", "discord"];
const isCode = (file: string): boolean => /\.(ts|tsx|js|cjs|mjs)$/.test(file);

describe("statistics stay contained", () => {
  const files = tracked(SCANNED).filter(isCode);

  it("reads the files it checks", () => {
    expect(files.length).toBeGreaterThan(500);
    expect(files).toContain("src/screens/stats/host.ts");
    for (const file of Object.keys(ENTRY)) expect(files, file).toContain(file);
  });

  it("is imported only through the entry files, each by the one module file it is listed with", () => {
    const offenders = importersOf(files, ENTRY);
    expect(offenders, `only the entry files may import src/screens/stats: ${offenders.join(", ")}`).toEqual([]);
  });

  it("is imported by each entry file, so the table lists no file that does not need it", () => {
    for (const [file, targets] of Object.entries(ENTRY)) {
      const imported = specifiersOf(readFileSync(path.join(ROOT, file), "utf8")).map((specifier) => resolveSpecifier(file, specifier)).filter((target) => target !== null && insideModule(target));
      expect(imported.map((target) => target?.replace(/\.tsx?$/, "")), file).toEqual([...targets]);
    }
  });

  it("is named by one file as the stats server's host, besides the few places that must write it", () => {
    const offenders = files.filter((file) => !MAY_NAME_HOST.some((allowed) => allowed.test(file))).filter((file) => HOST.test(readFileSync(path.join(ROOT, file), "utf8")));
    expect(offenders, `the stats server's address is src/screens/stats/host.ts's alone: ${offenders.join(", ")}`).toEqual([]);
    expect(readFileSync(path.join(ROOT, "src/screens/stats/host.ts"), "utf8")).toMatch(HOST);
  });

  it("keeps the module's one account import in signed-in.ts", () => {
    const offenders = files
      .filter((file) => file.startsWith(MODULE) && file !== "src/screens/stats/signed-in.ts" && !file.endsWith(".test.ts"))
      .filter((file) => specifiersOf(readFileSync(path.join(ROOT, file), "utf8")).some((specifier) => /\baccount\//.test(specifier)));
    expect(offenders).toEqual([]);
  });
});

describe("the check's own reading", () => {
  it("finds every kind of import", () => {
    const source = `import a from "./a";\nexport { b } from "../b";\nconst c = await import("@/screens/stats/mount");\nconst d = require("./d");\nimport "./e";\nimport type { F } from 'pkg';`;
    expect(specifiersOf(source)).toEqual(["./a", "../b", "@/screens/stats/mount", "./d", "./e", "pkg"]);
  });

  it("resolves a relative path and the alias, and leaves a package alone", () => {
    expect(resolveSpecifier("src/screens/settings/page.tsx", "../stats/mount")).toBe("src/screens/stats/mount");
    expect(resolveSpecifier("src/screens/settings/page.tsx", "@/screens/stats/mount")).toBe("src/screens/stats/mount");
    expect(resolveSpecifier("src/screens/settings/page.tsx", "react")).toBeNull();
    expect(insideModule("src/screens/stats/mount")).toBe(true);
    expect(insideModule("src/screens/stats")).toBe(true);
    expect(insideModule("src/screens/statistics/x")).toBe(false);
  });
});
