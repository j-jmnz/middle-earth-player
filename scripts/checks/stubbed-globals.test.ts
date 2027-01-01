// Rules: docs/architecture.md (Tests). A worker runs its files over one set of globals (`isolate: false` in vitest.config.mts), so a test file that stubs a global (`vi.stubGlobal`, or a helper that
// does) puts it back with `vi.unstubAllGlobals`. A stub left behind fails whichever file the worker runs next, and only in the runs whose order puts that file there.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { ROOT, tracked } from "./tracked.ts";

// `stubProviders` (accounts/test-kit.ts) stubs `fetch` for its caller.
const STUBS = /\b(?:stubGlobal|stubProviders)\(/;

/** Whether a test file's source stubs a global and never puts the globals back. */
export const leavesStubs = (source: string): boolean => STUBS.test(source) && !/\bunstubAllGlobals\(/.test(source);

describe("leavesStubs", () => {
  it("fails a stub that is never put back, its own or a helper's", () => {
    expect(leavesStubs('beforeEach(() => void vi.stubGlobal("document", {}));')).toBe(true);
    expect(leavesStubs("stubProviders({});")).toBe(true);
  });

  it("passes a file that puts its stubs back, and one that stubs nothing", () => {
    expect(leavesStubs('vi.stubGlobal("document", {});\nafterEach(() => vi.unstubAllGlobals());')).toBe(false);
    expect(leavesStubs('import { stubProviders } from "./test-kit.ts";')).toBe(false);
  });
});

describe("the test files", () => {
  it("put back every global they stub", () => {
    const files = tracked(["src", "scripts", "test", "desktop", "accounts", "rooms", "stats", "discord", "webapp"]).filter((file) => /\.test\.tsx?$/.test(file));
    expect(files.filter((file) => leavesStubs(readFileSync(path.join(ROOT, file), "utf8"))), "a test file that stubs a global and never calls vi.unstubAllGlobals").toEqual([]);
  });
});
