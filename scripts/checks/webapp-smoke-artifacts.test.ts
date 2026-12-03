// The web app smoke's failure files (webapp-smoke-artifacts.ts): their names, and that a save writes the text without a page.
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { artifactName, saveFailure } from "./webapp-smoke-artifacts.ts";

describe("artifactName", () => {
  it("names the engine and the check, with dashes for what is not a letter or a digit", () => {
    expect(artifactName("webkit", "offline: a large file is kept whole and answers a range")).toBe("webkit-offline-a-large-file-is-kept-whole-and-answers-a-range");
    expect(artifactName("chromium", "pictures: text offline, then the queue fills the cache with no reload")).toBe("chromium-pictures-text-offline-then-the-queue-fills-the-cache-with-no-reload");
  });

  it("cuts a long name and never ends it with a dash", () => {
    const name = artifactName("webkit", `${"a".repeat(79)} b`);
    expect(name).toBe(`webkit-${"a".repeat(79)}`);
    expect(artifactName("webkit", "???")).toBe("webkit-check");
  });
});

describe("saveFailure", () => {
  it("writes the failure's text when there is no page", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "mep-artifacts-"));
    try {
      await saveFailure(path.join(dir, "out"), "webkit", "a check", "it failed\n  page at /", undefined);
      expect(readdirSync(path.join(dir, "out"))).toEqual(["webkit-a-check.txt"]);
      expect(readFileSync(path.join(dir, "out", "webkit-a-check.txt"), "utf8")).toBe("webkit: a check\n\nit failed\n  page at /\n");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
