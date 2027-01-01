import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it, vi } from "vitest";

import { createLog } from "../../log.ts";
import { sha256, type SourceFile, type SourceRecord } from "../sources/fetch.ts";
import type { Mirror } from "./client.ts";
import { cachedPins, upscaledPins, notPushed, pullPins, pushPins, type CacheDirs } from "./run.ts";

const roots: string[] = [];
const log = createLog("mirror-test");

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

const bytesOf = (text: string) => new TextEncoder().encode(text);
const file = (pinPath: string, text: string): SourceFile => ({ path: pinPath, url: `https://example.test/${pinPath}`, sha256: sha256(bytesOf(text)), bytes: text.length });
const record = (id: string, files: SourceFile[]): SourceRecord => ({ id, site: "https://example.test", pin: { kind: "sha256", value: id }, fetchedAt: "", files });

function dirs(): CacheDirs {
  const root = mkdtempSync(path.join(tmpdir(), "mirror-"));
  roots.push(root);
  const made = { scans: path.join(root, "scans"), pictures: path.join(root, "pictures"), pdf: path.join(root, "pdf"), sounds: path.join(root, "sounds"), music: path.join(root, "music"), "pictures-spanish": path.join(root, "pictures-spanish"), "pictures-spanish-hd": path.join(root, "pictures-spanish-hd"), "pictures-german": path.join(root, "pictures-german"), upscale: path.join(root, "upscale") };
  for (const dir of Object.values(made)) mkdirSync(dir);
  return made;
}

function memoryMirror(objects = new Map<string, Uint8Array>()): Mirror & { objects: Map<string, Uint8Array> } {
  return {
    name: "memory",
    objects,
    get: (hash) => Promise.resolve(objects.get(hash) ?? null),
    put: (hash, body) => {
      objects.set(hash, body);
      return Promise.resolve();
    },
    list: () => Promise.resolve(new Set(objects.keys())),
  };
}

const SOURCES = {
  scans: record("scans", [file("scans/1.A.jpg", "scan one"), file("scans/2.A.jpg", "scan two")]),
  pictures: record("pictures", [file("pictures/1.A.jpg", "picture one"), file("pdf/campaign.pdf", "pdf")]),
  // Committed under data/raw: not the mirror's.
  ringsdb: record("ringsdb", [file("raw/ringsdb/packs.json", "packs")]),
};

describe("the upscaled Spanish pictures", () => {
  const entry = (code: string, chosen: "ai" | "plain", hash: string) => ({ code, original: "o".repeat(64), chosen, reason: "r", name: "N", aiDistance: 0, plainDistance: 0, aiRead: "N", plainRead: "N", file: { sha256: hash, size: 7, width: 1, height: 2, type: "webp" as const } });

  it("are the report's ai files, once each, held at .cache/language-upscaled/spanish/<sha256>.webp and pushed from there", async () => {
    const cache = mkdtempSync(path.join(tmpdir(), "mirror-up-"));
    roots.push(cache);
    mkdirSync(path.join(cache, "spanish"));
    const a = sha256(bytesOf("ai one"));
    const report = { version: 1, model: "m", ocrData: "d", files: [entry("01001", "ai", a), entry("01002", "ai", a), entry("01003", "plain", "p".repeat(64))] };
    const pins = upscaledPins(report, cache);
    expect(pins.map((pin) => pin.cached)).toEqual([path.join(cache, "spanish", `${a}.webp`)]);
    expect(upscaledPins(null, cache)).toEqual([]);
    writeFileSync(pins[0]!.cached, "ai one");
    const mirror = memoryMirror();
    expect((await pushPins(mirror, pins, log, { waits: [] })).pushed).toBe(1);
    expect(mirror.objects.has(a)).toBe(true);
  });

  it("caches the model and the OCR data under .cache/upscale", () => {
    const at = dirs();
    const sources = { upscale: record("upscale", [file("upscale/spa.traineddata", "data")]) };
    expect(cachedPins(sources, [], at).map((pin) => pin.cached)).toEqual([path.join(at.upscale, "spa.traineddata")]);
  });
});

describe("asset mirror commands", () => {
  it("pushes the Spanish and German originals when they are named, each from its own cache folder", async () => {
    const at = dirs();
    const sources = { ...SOURCES, spanish: record("spanish", [file("raw/spanish/files.json", "rows"), file("pictures-spanish/01001.png", "es one")]), german: record("german", [file("pictures-german/01001.jpg", "de one")]) };
    expect(cachedPins(sources, ["spanish", "german"], at).map((pin) => pin.cached)).toEqual([path.join(at["pictures-spanish"], "01001.png"), path.join(at["pictures-german"], "01001.jpg")]);
    writeFileSync(path.join(at["pictures-spanish"], "01001.png"), "es one");
    writeFileSync(path.join(at["pictures-german"], "01001.jpg"), "de one");
    const mirror = memoryMirror();
    const pushed = await pushPins(mirror, cachedPins(sources, ["spanish", "german"], at), log, { waits: [] });
    expect(pushed.pushed).toBe(2);
    expect(mirror.objects.get(sha256(bytesOf("es one")))).toEqual(bytesOf("es one"));
  });

  it("takes the cached pins of the named sources, each in its .cache folder, and refuses an unknown source", () => {
    const at = dirs();
    expect(cachedPins(SOURCES, [], at).map((pin) => pin.cached)).toEqual([
      path.join(at.scans, "1.A.jpg"),
      path.join(at.scans, "2.A.jpg"),
      path.join(at.pictures, "1.A.jpg"),
      path.join(at.pdf, "campaign.pdf"),
    ]);
    expect(cachedPins(SOURCES, ["pictures"], at)).toHaveLength(2);
    expect(() => cachedPins(SOURCES, ["nope"], at)).toThrow(/no source nope/);
  });

  it("leaves out the pins of a source that has an origin, named or not, on push and pull alike", async () => {
    const at = dirs();
    const alep = { ...record("alep", [file("pictures/u.A.png", "fan picture"), file("pdf/alep-x.pdf", "fan pdf")]), origin: "fan-made" as const, publisher: "A Long-extended Party", licence: "permission" };
    const sources = { ...SOURCES, alep };
    expect(cachedPins(sources, [], at)).toHaveLength(4);
    expect(cachedPins(sources, ["alep"], at)).toEqual([]);
    mkdirSync(at.pictures, { recursive: true });
    writeFileSync(path.join(at.pictures, "u.A.png"), "fan picture");
    const mirror = memoryMirror();
    await pushPins(mirror, cachedPins(sources, [], at), log, { waits: [] });
    expect([...mirror.objects.keys()]).not.toContain(sha256(bytesOf("fan picture")));
    mirror.objects.set(sha256(bytesOf("fan pdf")), bytesOf("fan pdf"));
    const fresh = dirs();
    await pullPins(mirror, cachedPins(sources, [], fresh), log);
    expect(() => readFileSync(path.join(fresh.pdf, "alep-x.pdf"))).toThrow();
  });

  it("caches a sound beside the others, and never fetches one from its URL, which only names the bank it was cut from", async () => {
    const at = dirs();
    const sound = { ...file("sounds/ui.tab.m4a", "tab"), url: "ui.bank#ui_shared_tab" };
    const pins = cachedPins({ sounds: record("sounds", [sound]) }, [], at);
    expect(pins.map((pin) => pin.cached)).toEqual([path.join(at.sounds, "ui.tab.m4a")]);
    let fetched = 0;
    const result = await pushPins(memoryMirror(), pins, log, { waits: [], fetchSource: () => ((fetched += 1), Promise.resolve(bytesOf("tab"))) });
    expect(fetched).toBe(0);
    expect(result.absent).toEqual(["sounds/ui.tab.m4a"]);
  });

  it("pushes what the bucket lacks from the cache at its pin, and pulls it back into an empty cache", async () => {
    const at = dirs();
    writeFileSync(path.join(at.scans, "1.A.jpg"), "scan one");
    writeFileSync(path.join(at.scans, "2.A.jpg"), "stale");
    writeFileSync(path.join(at.pictures, "1.A.jpg"), "picture one");
    const held = file("pictures/1.A.jpg", "picture one").sha256;
    const mirror = memoryMirror(new Map([[held, bytesOf("picture one")]]));
    const pushed = await pushPins(mirror, cachedPins(SOURCES, [], at), log, { waits: [] });
    expect(pushed).toEqual({ pushed: 1, held: 1, absent: ["pdf/campaign.pdf", "scans/2.A.jpg"] });
    expect(mirror.objects.get(file("scans/1.A.jpg", "scan one").sha256)).toEqual(bytesOf("scan one"));

    const fresh = dirs();
    const pulled = await pullPins(mirror, cachedPins(SOURCES, [], fresh), log);
    expect(pulled).toEqual({ pulled: 2, missing: ["pdf/campaign.pdf", "scans/2.A.jpg"] });
    expect(readFileSync(path.join(fresh.scans, "1.A.jpg"), "utf8")).toBe("scan one");
    expect(readFileSync(path.join(fresh.pictures, "1.A.jpg"), "utf8")).toBe("picture one");
  });

  it("holds a player's Spanish scan, which has no URL, in its own cache folder, and passes one the mirror has", async () => {
    const at = dirs();
    const scan = { ...file("pictures-spanish-hd/02001.png", "hd scan"), url: "02001.png" };
    const pins = cachedPins({ "spanish-hd": record("spanish-hd", [scan]) }, [], at);
    expect(pins.map((pin) => pin.cached)).toEqual([path.join(at["pictures-spanish-hd"], "02001.png")]);
    let fetched = 0;
    const fetchSource = () => ((fetched += 1), Promise.resolve(bytesOf("hd scan")));
    expect((await pushPins(memoryMirror(), pins, log, { waits: [], fetchSource })).absent).toEqual(["pictures-spanish-hd/02001.png"]);
    expect(await pushPins(memoryMirror(new Map([[scan.sha256, bytesOf("hd scan")]])), pins, log, { waits: [], fetchSource })).toEqual({ pushed: 0, held: 1, absent: [] });
    expect(fetched).toBe(0);
  });

  it("counts as not pushed every absent file but a page a pack renders from its PDF", () => {
    const pin = (name: string, url: string) => ({ file: { path: name, url, sha256: name, bytes: 1 } });
    const pins = [pin("pictures/1.A.jpg", "https://example.test/1.jpg"), pin("pictures/2.A.jpg", "https://example.test/book.pdf#page=2")];
    expect(notPushed(pins, ["pictures/1.A.jpg", "pictures/2.A.jpg"])).toEqual(["pictures/1.A.jpg"]);
  });

  it("pushes a Drive folder's listing the cache holds, and does not require or fetch one it misses", async () => {
    const at = dirs();
    const listing = { ...file("pictures/jvzijp.json", "the list"), url: "https://drive.google.com/drive/folders/abc" };
    const picture = file("pictures/1.A.jpg", "picture one");
    const pins = cachedPins({ pictures: record("pictures", [listing, picture]) }, [], at);
    const fetched: string[] = [];
    const fetchSource = (url: string) => (fetched.push(url), Promise.reject(new Error(`GET ${url} answered 404`)));
    const lines = vi.spyOn(log, "info");
    const { absent } = await pushPins(memoryMirror(), pins, log, { waits: [], fetchSource });
    // The picture still fails --strict; the listing does not, and one line says so.
    expect(absent).toEqual(["pictures/1.A.jpg", "pictures/jvzijp.json"]);
    expect(notPushed(pins, absent)).toEqual(["pictures/1.A.jpg"]);
    expect(fetched).toEqual([picture.url]);
    expect(lines.mock.calls.map(([line]) => line).filter((line) => line.includes("Drive folder"))).toEqual([expect.stringContaining("pictures/jvzijp.json not pushed and not needed")]);
    lines.mockRestore();

    writeFileSync(path.join(at.pictures, "jvzijp.json"), "the list");
    const mirror = memoryMirror();
    await pushPins(mirror, pins, log, { waits: [] });
    expect(mirror.objects.get(listing.sha256)).toEqual(bytesOf("the list"));
  });

  it("with --fetch, downloads a pin the cache misses from its URL, keeps it and pushes it, and skips bytes that are not the pin", async () => {
    const at = dirs();
    const mirror = memoryMirror();
    const served: Record<string, string> = { "https://example.test/scans/1.A.jpg": "scan one", "https://example.test/scans/2.A.jpg": "changed upstream" };
    const fetchSource = (url: string) => (served[url] ? Promise.resolve(bytesOf(served[url])) : Promise.reject(new Error(`GET ${url} answered 404`)));
    const pushed = await pushPins(mirror, cachedPins(SOURCES, ["scans"], at), log, { waits: [], fetchSource });
    expect(pushed).toEqual({ pushed: 1, held: 0, absent: ["scans/2.A.jpg"] });
    expect(readFileSync(path.join(at.scans, "1.A.jpg"), "utf8")).toBe("scan one");
  });
});
