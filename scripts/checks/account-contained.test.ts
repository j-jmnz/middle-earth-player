// Accounts are contained (docs/architecture.md, Accounts): nothing but the Saves page's group knows that an account exists, and one file names
// the account server. A file outside `src/screens/account/` and the Saves pages that imports the module fails, and so does a file outside the host's few places that writes its address.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { ROOT, tracked } from "./tracked.ts";

const MODULE = "src/screens/account/";

/** The online group's own files, in `src/screens/settings/online-save/` (or an `online-save-*` file beside the Settings pages): they may import the module, and nothing but the two Saves pages and each other may import them. */
const GROUP = /^src\/screens\/settings\/online-save([-/][A-Za-z0-9./-]*)?$/;

/** The two Saves pages: they mount the group. */
const SAVES_PAGES: readonly RegExp[] = [/^src\/screens\/settings\/phone-saves\.native\.tsx$/, /^src\/screens\/settings\/web\/backup-group\.tsx$/];

/** The files that may import the module: the module itself, the online play folder (`src/screens/online/`: a table needs a ticket and a sign-in's return), the group's files, the two Saves pages and this test. */
const MAY_IMPORT: readonly RegExp[] = [/^src\/screens\/account\//, /^src\/screens\/online\//, GROUP, ...SAVES_PAGES, /^scripts\/checks\/account-contained\.test\.ts$/];

/**
 * The files outside those that may import one module file each: the app's root starts the automatic upload there (auto-mount.ts), and the Settings search reads whether the server is live
 * (host.ts, `ACCOUNT_SERVER_LIVE`), so the account words are not offered before it is, and the share sheet's Discord control reads the standing and the live posts (feat-post-use.ts).
 */
const ENTRY: Readonly<Record<string, readonly string[]>> = {
  "src/screens/routes/_layout.tsx": ["src/screens/account/auto-mount"],
  "src/screens/settings/platform.ts": ["src/screens/account/host"],
  "src/screens/feats/share/discord-post.tsx": ["src/screens/account/feat-post-use"],
  // The statistics module asks whether a session is stored (a signed-in player's games come from the online save), through the token and its end alone.
  "src/screens/stats/signed-in.ts": ["src/screens/account/token-store"],
};

/** The files that may write the account server's address: the host constant, the desktop shell's request policy and server headers, the web app's site headers, the deploy script, and this test. */
const MAY_NAME_HOST: readonly RegExp[] = [
  /^src\/screens\/account\/host\.ts$/,
  /^desktop\/(policy|serve)(\.test)?\.ts$/,
  /^scripts\/webapp\/site(\.test)?\.ts$/,
  /^scripts\/accounts\//,
  /^scripts\/checks\/account-contained\.test\.ts$/,
];

const HOST = /account\.ringsplayer\.app/;

/** The room server's address: the host constant, the desktop shell's policy and server headers, the web app's site headers, the deploy script, and this test. */
const MAY_NAME_ROOM_HOST: readonly RegExp[] = [/^src\/screens\/account\/host\.ts$/, /^desktop\/(policy|serve)(\.test)?\.ts$/, /^scripts\/webapp\/site(\.test)?\.ts$/, /^scripts\/rooms\//, /^scripts\/checks\/account-contained\.test\.ts$/];
const ROOM_HOST = /rooms\.ringsplayer\.app/;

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
const insideGroup = (target: string): boolean => GROUP.test(target);

/** The files outside `allowed` that import a target `inside` says is protected. */
function importersOf(files: readonly string[], allowed: readonly RegExp[], inside: (target: string) => boolean, entry: Readonly<Record<string, readonly string[]>> = {}): string[] {
  return files
    .filter((file) => !allowed.some((pattern) => pattern.test(file)))
    .filter((file) =>
      specifiersOf(readFileSync(path.join(ROOT, file), "utf8")).some((specifier) => {
        const target = resolveSpecifier(file, specifier);
        return target !== null && inside(target) && !(entry[file] ?? []).includes(target.replace(/\.tsx?$/, ""));
      }),
    );
}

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
    const offenders = importersOf(files, MAY_IMPORT, insideModule, ENTRY);
    expect(offenders, `only the Saves pages may import src/screens/account: ${offenders.join(", ")}`).toEqual([]);
  });

  it("keeps the online group's own files to the two Saves pages: no other file imports them, so none can pass the module on", () => {
    const offenders = importersOf(files, [GROUP, ...SAVES_PAGES, /^scripts\/checks\/account-contained\.test\.ts$/], insideGroup);
    expect(offenders, `only the two Saves pages may import the online group: ${offenders.join(", ")}`).toEqual([]);
  });

  it("is started from the app's root through its one entry file", () => {
    const root = "src/screens/routes/_layout.tsx";
    const targets = specifiersOf(readFileSync(path.join(ROOT, root), "utf8")).map((specifier) => resolveSpecifier(root, specifier)).filter((target) => target !== null && insideModule(target));
    expect(targets).toEqual(ENTRY[root]);
  });

  it("is named by one file as the account server's host, besides the few places that must write it", () => {
    const offenders = files.filter((file) => !MAY_NAME_HOST.some((allowed) => allowed.test(file))).filter((file) => HOST.test(readFileSync(path.join(ROOT, file), "utf8")));
    expect(offenders, `the account server's address is src/screens/account/host.ts's alone: ${offenders.join(", ")}`).toEqual([]);
    expect(readFileSync(path.join(ROOT, "src/screens/account/host.ts"), "utf8")).toMatch(HOST);
  });
});

describe("the room server's address", () => {
  it("is named by one file of the app, besides the few places that must write it", () => {
    const files = tracked(SCANNED).filter(isCode);
    const offenders = files.filter((file) => !MAY_NAME_ROOM_HOST.some((allowed) => allowed.test(file))).filter((file) => ROOM_HOST.test(readFileSync(path.join(ROOT, file), "utf8")));
    expect(offenders, `the room server's address is src/screens/account/host.ts's alone: ${offenders.join(", ")}`).toEqual([]);
    expect(readFileSync(path.join(ROOT, "src/screens/account/host.ts"), "utf8")).toMatch(ROOM_HOST);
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
    expect(["src/screens/settings/phone-saves.native.tsx", "src/screens/settings/web/backup-group.tsx", "src/screens/settings/online-save/group.tsx", "src/screens/settings/online-save-rows.tsx"].every(allowed)).toBe(true);
    expect(["src/screens/settings/phone-saves.tsx", "src/screens/settings/page.tsx", "src/screens/settings/web/storage-page.tsx", "src/play/chrome/x.tsx", "desktop/main.ts"].some(allowed)).toBe(false);
  });

  it("treats every online-save file as the group's, so a file outside that imports one fails (a re-export would pass the module on)", () => {
    for (const target of ["src/screens/settings/online-save/group", "src/screens/settings/online-save/new-file", "src/screens/settings/online-save-x", "src/screens/settings/online-save-x.ts"]) expect(insideGroup(target), target).toBe(true);
    for (const target of ["src/screens/settings/online-saved", "src/screens/settings/page", "src/screens/settings/web/backup-group"]) expect(insideGroup(target), target).toBe(false);
  });

  it("finds a file that imports a group file, and one that re-exports the module", () => {
    const root = path.join(ROOT, ".agent/contained-check");
    mkdirSync(root, { recursive: true });
    try {
      const outsider = ".agent/contained-check/outsider.ts";
      writeFileSync(path.join(ROOT, outsider), 'import { SavesPanels } from "../../src/screens/settings/online-save/group";\nexport { SavesPanels };\n');
      expect(importersOf([outsider], [], insideGroup)).toEqual([outsider]);
      const relay = ".agent/contained-check/online-save-x.ts";
      writeFileSync(path.join(ROOT, relay), 'export * from "../../src/screens/account/session";\n');
      expect(importersOf([relay], [], insideModule)).toEqual([relay]);
      expect(importersOf([relay], [/online-save-x\.ts$/], insideModule)).toEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
