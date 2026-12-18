import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { sha256 } from "./fetch.ts";
import { MODEL_FILE, SPANISH_DATA_FILE, UPSCALE_FILES, pinnedTool, toolCachePath } from "./upscale.ts";

const quiet = { info: () => {}, warn: () => {}, debug: () => {} };
const body = new TextEncoder().encode("the model");
const file = { path: "upscale/m.zip", url: "https://example.test/m.zip", sha256: sha256(body), bytes: body.length };

describe("the pinned tools", () => {
  it("are the model zip and the Spanish OCR data, each at a SHA-256 and a fixed URL", () => {
    expect(UPSCALE_FILES.map((each) => each.path)).toEqual(["upscale/real_esrgan_x4plus-onnx-float.zip", "upscale/spa.traineddata"]);
    for (const each of [MODEL_FILE, SPANISH_DATA_FILE]) {
      expect(each.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(each.url).toMatch(/^https:\/\//);
    }
    expect(SPANISH_DATA_FILE.url).toContain("tessdata_best/4.1.0/");
  });

  it("are read from the cache at the pin, then the mirror, then the URL, and kept in the cache", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "upscale-tools-"));
    const calls: string[] = [];
    const sources = { dir, mirror: async () => (calls.push("mirror"), null), get: async () => (calls.push("get"), body) };
    expect(await pinnedTool(file, quiet, sources)).toBe(toolCachePath(file, dir));
    expect(calls).toEqual(["mirror", "get"]);
    expect(readFileSync(toolCachePath(file, dir))).toEqual(Buffer.from(body));
    await pinnedTool(file, quiet, sources);
    expect(calls).toEqual(["mirror", "get"]);
    const fromMirror = mkdtempSync(path.join(tmpdir(), "upscale-tools-"));
    await pinnedTool(file, quiet, { dir: fromMirror, mirror: async () => body, get: async () => { throw new Error("no request"); } });
    expect(readFileSync(toolCachePath(file, fromMirror))).toEqual(Buffer.from(body));
  });

  it("refuses bytes that are not the pin, from the cache, the mirror or the URL", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "upscale-tools-"));
    writeFileSync(toolCachePath(file, dir), "tampered");
    await expect(pinnedTool(file, quiet, { dir, mirror: async () => new TextEncoder().encode("also wrong"), get: async () => new TextEncoder().encode("wrong"), waits: [] })).rejects.toThrow("pinned");
  });
});
