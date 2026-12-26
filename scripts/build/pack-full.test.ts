// `pnpm assets full` (pack-full.ts): the fan-made pictures of a full build join the packed official ones in the scan map, and the app then downloads none.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { sniffImage } from "../../src/screens/images/policy.ts";
import { bundledSource, listSource } from "./pack-fan-made.ts";
import { packFull } from "./pack-full.ts";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const log = { notice: () => undefined };

/** A checkout with one packed official picture, as pack-scans stamps it. */
function staged(stamp = true): string {
  const root = mkdtempSync(path.join(tmpdir(), "pack-full-"));
  mkdirSync(path.join(root, "assets/scans"), { recursive: true });
  mkdirSync(path.join(root, "src/screens/images/fan-made"), { recursive: true });
  const version = Number(/^const PACK_VERSION = (\d+);$/m.exec(readFileSync(path.join(import.meta.dirname, "pack-scans.ts"), "utf8"))?.[1]);
  if (stamp) writeFileSync(path.join(root, "assets/scans/.packed.json"), JSON.stringify({ version, entries: { "01001": { pin: "p", scans: [{ code: "01001", filename: "01001.jpg", width: 2, height: 3 }] } } }));
  return root;
}

const png = async (width: number, height: number) => new Uint8Array(await sharp({ create: { width, height, channels: 4, background: { r: 200, g: 10, b: 10, alpha: 1 } } }).png().toBuffer());
const at = (root: string, file: string) => readFileSync(path.join(root, "src/screens/images", file), "utf8");

describe("a full build's pictures", () => {
  it("bundles each fan-made picture as a JPEG of its own size beside the official ones, and leaves nothing to download", async () => {
    const root = staged();
    const files: Record<string, Uint8Array> = { "ally.png": await png(750, 1050), "quest.png": await png(1050, 750) };
    const packed = await packFull({ root, pictures: [{ key: "300001", file: "ally.png" }, { key: "300002.B", file: "quest.png" }], read: (file) => files[file]!, log });
    expect(packed.map(({ code, width, height }) => [code, width, height])).toEqual([["300001", 750, 1050], ["300002.B", 1050, 750]]);
    expect(sniffImage(new Uint8Array(readFileSync(path.join(root, "assets/fan-made/300002.B.jpg"))))).toMatchObject({ extension: "jpg", width: 1050, height: 750 });
    const map = at(root, "scan-map.ts");
    expect(map).toContain('"01001": { moduleId: require("../../../assets/scans/01001.jpg")');
    expect(map).toContain('"300001": { moduleId: require("../../../assets/fan-made/300001.jpg")');
    expect(map).toContain('"300002.B": { moduleId: require("../../../assets/fan-made/300002.B.jpg")');
    expect(at(root, "fan-made/list.ts")).toBe(listSource([]));
    expect(at(root, "fan-made/bundled.ts")).toBe(bundledSource(true));
  });

  it("stops, with nothing written, when the official pictures are not packed or no fan-made one is pinned", async () => {
    const bare = staged(false);
    await expect(packFull({ root: bare, pictures: [{ key: "300001", file: "a.png" }], read: () => new Uint8Array(), log })).rejects.toThrow(/run pnpm assets first/);
    const root = staged();
    await expect(packFull({ root, pictures: [], read: () => new Uint8Array(), log })).rejects.toThrow(/no fan-made picture/);
    for (const each of [bare, root]) expect(existsSync(path.join(each, "src/screens/images/scan-map.ts"))).toBe(false);
  });

  // A plain pack writes the committed file from bundledSource, so the two must not drift apart.
  it("is off in the committed bundled.ts", () => {
    expect(bundledSource(false)).toBe(readFileSync(path.join(ROOT, "src/screens/images/fan-made/bundled.ts"), "utf8"));
  });
});
