import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { PLAYMATS } from "../../../src/ui/playmats/playmats.ts";
import { createLog } from "../../log.ts";
import { DATA_DIR } from "../paths.ts";
import { sha256, type SourceRecord } from "./fetch.ts";
import { PLAYMAT_SOURCE, playmatCachePath, playmatPin, playmatUrl, syncPlaymats } from "./playmats.ts";

const roots: string[] = [];
const root = () => {
  const dir = mkdtempSync(path.join(tmpdir(), "playmats-"));
  roots.push(dir);
  return dir;
};
afterEach(() => {
  for (const dir of roots.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const jpeg = (name: string) => Uint8Array.from([0xff, 0xd8, 0xff, ...new TextEncoder().encode(name)]);

describe("the playmats source", () => {
  it("pins a picture for every mat", () => {
    const { sources } = JSON.parse(readFileSync(path.join(DATA_DIR, "sources.json"), "utf8")) as { sources: Record<string, SourceRecord> };
    expect(sources[PLAYMAT_SOURCE]?.files.map((file) => [file.path, file.url])).toEqual(PLAYMATS.map((mat) => [playmatPin(mat), playmatUrl(mat)]));
  });

  it("writes each picture to the cache and records its pin", async () => {
    const dir = root();
    const record = await syncPlaymats(createLog("test"), async (url) => jpeg(url), dir);
    expect(record.files).toHaveLength(PLAYMATS.length);
    for (const mat of PLAYMATS) {
      const body = new Uint8Array(readFileSync(playmatCachePath(mat, dir)));
      expect(record.files.find((file) => file.path === playmatPin(mat))?.sha256).toBe(sha256(body));
    }
  });

  it("refuses a page the shop answers in place of a picture", async () => {
    await expect(syncPlaymats(createLog("test"), async () => new TextEncoder().encode("<html>"), root())).rejects.toThrow("is not a JPEG picture");
  });
});
