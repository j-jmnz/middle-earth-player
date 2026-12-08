// Accounts are contained (docs/architecture.md, Accounts; docs/plans/accounts.md, What must stay true): nothing but the Saves page's group knows that an account exists, and one file names
// the account server. A file outside `src/screens/account/` and the Saves pages that imports the module fails, and so does a file outside the host's few places that writes its address.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { ROOT, tracked } from "./tracked.ts";

const MODULE = "src/screens/account/";

/** The files that may import the module: the two Saves pages and the online group's own components, whose names are fixed here (`online-save*.tsx` beside the Settings pages). */
const MAY_IMPORT: readonly RegExp[] = [
  /^src\/screens\/account\//,
  /^src\/screens\/settings\/phone-saves\.native\.tsx$/,
  /^src\/screens\/settings\/web\/backup-group\.tsx$/,
  /^src\/screens\/settings\/online-save[A-Za-z0-9.-]*\.tsx?$/,
  /^scripts\/checks\/account-contained\.test\.ts$/,
];

/** The one file outside those that may import the module, and the one module file it may import: the app's root starts the automatic upload there (auto-mount.ts). */
const ENTRY: Readonly<Record<string, string>> = { "src/screens/routes/_layout.tsx": "src/screens/account/auto-mount" };

/** The files that may write the account server's address: the host constant, the desktop shell's request policy and server headers, the web app's site headers, the deploy script, and this test. */
const MAY_NAME_HOST: readonly RegExp[] = [
  /^src\/screens\/account\/host\.ts$/,
  /^desktop\/(policy|serve)(\.test)?\.ts$/,
  /^scripts\/webapp\/site(\.test)?\.ts$/,
  /^scripts\/accounts\//,
  /^scripts\/checks\/account-contained\.test\.ts$/,
];

const HOST = /account\.ringsplayer\.app/;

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

const SCANNED = ["src", "desktop", "webapp", "scripts", "test", "discord"];
const isCode = (file: string): boolean => /\.(ts|tsx|js|cjs|mjs)$/.test(file);

describe("accounts stay contained", () => {
  const files = tracked(SCANNED).filter(isCode);

  it("reads the files it checks", () => {
    expect(files.length).toBeGreaterThan(500);
    expect(files).toContain("src/screens/account/host.ts");
    expect(files).toContain("src/screens/settings/phone-saves.native.tsx");
  });

  it("is imported only by the Saves pages' group and by the module itself", () => {
    const offenders = files
      .filter((file) => !MAY_IMPORT.some((allowed) => allowed.test(file)))
      .filter((file) => specifiersOf(readFileSync(path.join(ROOT, file), "utf8")).some((specifier) => {
        const target = resolveSpecifier(file, specifier);
        return target !== null && insideModule(target) && target !== ENTRY[file];
      }));
    expect(offenders, `only the Saves pages may import src/screens/account: ${offenders.join(", ")}`).toEqual([]);
  });

  it("is started from the app's root through its one entry file", () => {
    const root = "src/screens/routes/_layout.tsx";
    const targets = specifiersOf(readFileSync(path.join(ROOT, root), "utf8")).map((specifier) => resolveSpecifier(root, specifier)).filter((target) => target !== null && insideModule(target));
    expect(targets).toEqual([ENTRY[root]]);
  });

  it("is named by one file as the account server's host, besides the few places that must write it", () => {
    const offenders = files.filter((file) => !MAY_NAME_HOST.some((allowed) => allowed.test(file))).filter((file) => HOST.test(readFileSync(path.join(ROOT, file), "utf8")));
    expect(offenders, `the account server's address is src/screens/account/host.ts's alone: ${offenders.join(", ")}`).toEqual([]);
    expect(readFileSync(path.join(ROOT, "src/screens/account/host.ts"), "utf8")).toMatch(HOST);
  });
});

describe("the check's own reading", () => {
  it("finds every kind of import", () => {
    const source = `import a from "./a";\nexport { b } from "../b";\nconst c = await import("@/screens/account/session");\nconst d = require("./d");\nimport "./e";\nimport type { F } from 'pkg';`;
    expect(specifiersOf(source)).toEqual(["./a", "../b", "@/screens/account/session", "./d", "./e", "pkg"]);
  });

  it("resolves a relative path and the alias, and leaves a package alone", () => {
    expect(resolveSpecifier("src/screens/settings/page.tsx", "../account/session")).toBe("src/screens/account/session");
    expect(resolveSpecifier("src/screens/settings/page.tsx", "@/screens/account/session")).toBe("src/screens/account/session");
    expect(resolveSpecifier("src/screens/settings/page.tsx", "react")).toBeNull();
    expect(insideModule("src/screens/account/session")).toBe(true);
    expect(insideModule("src/screens/account")).toBe(true);
    expect(insideModule("src/screens/accounting/x")).toBe(false);
  });

  it("allows the Saves pages and the online group's files, and no other screen", () => {
    const allowed = (file: string) => MAY_IMPORT.some((pattern) => pattern.test(file));
    expect(["src/screens/settings/phone-saves.native.tsx", "src/screens/settings/web/backup-group.tsx", "src/screens/settings/online-save-group.tsx", "src/screens/settings/online-save-rows.tsx"].every(allowed)).toBe(true);
    expect(["src/screens/settings/phone-saves.tsx", "src/screens/settings/page.tsx", "src/screens/settings/web/storage-page.tsx", "src/play/chrome/x.tsx", "desktop/main.ts"].some(allowed)).toBe(false);
  });
});
