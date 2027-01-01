import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import Database from "better-sqlite3";
import { afterEach, describe, expect, it } from "vitest";

import { sniffImage } from "../../src/screens/images/policy.ts";
import { sha256 } from "../data/sources/fetch.ts";
import { createLog } from "../log.ts";
import { bundledRows, isBundled } from "./pack-origin.ts";
import { MAX_SIDE, bleedCut, packScans, scanMapSource, sceneOf, shrinkToMaxSide } from "./pack-scans.ts";
import { SCENE_PICTURE } from "../../src/ui/art/crop.ts";
import sharp from "sharp";

const roots: string[] = [];
const log = createLog("pack-scans");

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

function jpeg(height: number): Buffer {
  return Buffer.from([
    0xff, 0xd8, 0xff, 0xfe, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x0b, 0x08, (height >> 8) & 0xff, height & 0xff,
    0x01,
    0xa7,
    0x01,
    0x01,
    0x11,
    0x00,
    0xff,
    0xd9,
  ]);
}

const BAG_END_URL = "https://s3.amazonaws.com/hallofbeorn-resources/Images/Cards/The-Black-Riders/Bag-End.jpg";
const THREE_URL = "https://s3.amazonaws.com/hallofbeorn-resources/Images/Cards/The-Black-Riders/Three-is-Company-1A.jpg";

function stage() {
  const root = mkdtempSync(path.join(tmpdir(), "pack-scans-"));
  roots.push(root);
  const cache = path.join(root, "cache");
  const pictures = path.join(root, "pictures");
  const pdfs = path.join(root, "pdf");
  mkdirSync(cache, { recursive: true });
  const catalog = path.join(root, "catalog.db");
  const database = new Database(catalog);
  database.exec("create table cards (code text primary key, name text not null, imagesrc text, type_code text not null default 'ally', origin text)");
  const insert = database.prepare("insert into cards (code, name, imagesrc) values (?, ?, ?)");
  insert.run("141031", "Bag End", null);
  insert.run("141001", "Frodo Baggins", "/bundles/cards/141001.png");
  insert.run("141022", "Three is Company", THREE_URL);
  insert.run("01134", "Appointed by Fate", "/bundles/cards/01134.png");
  insert.run("99999", "Unpinned", null);
  database.close();
  const pin = (code: string, url: string, body: Buffer) => ({ path: `scans/${code}.A.jpg`, url, sha256: sha256(body), bytes: body.length });
  const sources = path.join(root, "sources.json");
  writeFileSync(
    sources,
    JSON.stringify({
      sources: {
        scans: {
          files: [
            pin("141031", BAG_END_URL, jpeg(600)),
            { ...pin("141031", BAG_END_URL, jpeg(600)), path: "scans/141031.B.jpg" },
            pin("141022", THREE_URL, jpeg(560)),
            pin("141001", "https://example.invalid/frodo.jpg", jpeg(600)),
          ],
        },
      },
    }),
  );
  writeFileSync(path.join(cache, "141031.A.jpg"), jpeg(600));
  writeFileSync(path.join(cache, "141031.B.jpg"), jpeg(600));
  writeFileSync(path.join(cache, "141022.A.jpg"), jpeg(100));
  writeFileSync(path.join(cache, "141001.A.jpg"), jpeg(600));
  return {
    cache,
    pictures,
    sources,
    pin,
    options: {
      catalogDb: catalog,
      sourcesPath: sources,
      scanCacheDir: cache,
      pictureCacheDir: pictures,
      pdfCacheDir: pdfs,
      scansDir: path.join(root, "scans"),
      mapPath: path.join(root, "scan-map.ts"),
      shrink: (body: Uint8Array) => Promise.resolve(body),
    },
  };
}

describe("pack scans", () => {
  it("bundles side A of every catalog card with a pin and side B where one is pinned, from the cache at its pin or else from the pinned URL", async () => {
    const staged = stage();
    const fetched: string[] = [];
    const packed = await packScans(
      {
        ...staged.options,
        fetch: (url) => {
          fetched.push(url);
          return Promise.resolve(new Uint8Array(jpeg(560)));
        },
      },
      log,
    );
    expect(fetched).toEqual([THREE_URL]);
    expect(readdirSync(staged.options.scansDir).sort()).toEqual([".packed.json", "141001.jpg", "141022.jpg", "141031.B.jpg", "141031.jpg"]);
    expect(packed.find((entry) => entry.code === "141031")).toMatchObject({ width: 423, height: 600 });
    expect(readFileSync(path.join(staged.cache, "141022.A.jpg"))).toEqual(jpeg(560));
    const map = readFileSync(staged.options.mapPath, "utf8");
    expect(map).toContain('"141031": { moduleId: require("../../../assets/scans/141031.jpg")');
    // Side B is keyed `<code>.B` (src/play/canvas/picture-key.ts); a card with no side B pin has no such key.
    expect(map).toContain('"141031.B": { moduleId: require("../../../assets/scans/141031.B.jpg")');
    expect(map).not.toContain("141022.B");
    expect(map).toContain("141022");
    expect(map).toContain("141001");
    expect(map).not.toContain("99999");
  });

  it("reads a pin the cache misses from the mirror before its URL, and fetches the URL on a mirror miss", async () => {
    const staged = stage();
    const fetched: string[] = [];
    const asked: string[] = [];
    await packScans(
      {
        ...staged.options,
        mirror: (hash) => {
          asked.push(hash);
          return Promise.resolve(hash === sha256(jpeg(560)) ? new Uint8Array(jpeg(560)) : null);
        },
        fetch: (url) => {
          fetched.push(url);
          return Promise.resolve(new Uint8Array(jpeg(560)));
        },
      },
      log,
    );
    expect(asked).toEqual([sha256(jpeg(560))]);
    expect(fetched).toEqual([]);
    expect(readFileSync(path.join(staged.cache, "141022.A.jpg"))).toEqual(jpeg(560));
  });

  it("keeps a picture packed from the same pin, and packs one again when its pin moves", async () => {
    const staged = stage();
    const fetch = () => Promise.resolve(new Uint8Array(jpeg(560)));
    const first = await packScans({ ...staged.options, fetch }, log);
    const shrunk: string[] = [];
    const shrink = (body: Uint8Array) => {
      shrunk.push(String(sniffImage(body)?.height));
      return Promise.resolve(body);
    };
    // Nothing moved: every picture is kept, nothing is loaded, and the map is the same.
    const again = await packScans({ ...staged.options, shrink, fetch: () => Promise.reject(new Error("offline")) }, log);
    expect(shrunk).toEqual([]);
    expect(again).toEqual(first);
    // Bag End's side A pin moves (a data sync pictures): only it is packed again.
    const sources = JSON.parse(readFileSync(staged.sources, "utf8")) as { sources: { scans: { files: { path: string }[] } } };
    sources.sources.scans.files = sources.sources.scans.files.map((file) => (file.path === "scans/141031.A.jpg" ? staged.pin("141031", BAG_END_URL, jpeg(700)) : file));
    writeFileSync(staged.sources, JSON.stringify(sources));
    writeFileSync(path.join(staged.cache, "141031.A.jpg"), jpeg(700));
    const moved = await packScans({ ...staged.options, shrink }, log);
    expect(shrunk).toEqual(["700"]);
    expect(moved.find((entry) => entry.code === "141031")).toMatchObject({ height: 700 });
  });

  it("stops at the first failure and keeps what it packed, so the next pack fetches only what is missing", async () => {
    const staged = stage();
    const shrunk: number[] = [];
    const shrink = (body: Uint8Array) => {
      shrunk.push(body.length);
      return Promise.resolve(body);
    };
    // One at a time, in code order: 141001 packs from the cache, 141022's fetch fails, 141031 and its side B never start.
    const failing = packScans({ ...staged.options, shrink, concurrency: 1, fetch: () => Promise.reject(new Error("dropped")) }, log);
    await expect(failing).rejects.toThrow("dropped");
    expect(shrunk).toHaveLength(1);
    const stamp = JSON.parse(readFileSync(path.join(staged.options.scansDir, ".packed.json"), "utf8")) as { entries: Record<string, unknown> };
    expect(Object.keys(stamp.entries)).toEqual(["141001"]);
    shrunk.length = 0;
    const fetched: string[] = [];
    const fetch = (url: string) => {
      fetched.push(url);
      return Promise.resolve(new Uint8Array(jpeg(560)));
    };
    await packScans({ ...staged.options, shrink, concurrency: 1, fetch }, log);
    expect(fetched).toEqual([THREE_URL]);
    expect(shrunk).toHaveLength(3);
  });

  it("fails when the fetched bytes do not match the pin", async () => {
    const staged = stage();
    await expect(packScans({ ...staged.options, retryWaitsMs: [], fetch: () => Promise.resolve(new Uint8Array(jpeg(300))) }, log)).rejects.toThrow(
      /pinned .*pnpm data sync scans/,
    );
  });

  it("fetches a pin again when the source first answers other bytes", async () => {
    const staged = stage();
    const fetched: string[] = [];
    // Google Drive's quota page comes back with a 200: the second request gets the picture.
    const fetch = (url: string) => {
      fetched.push(url);
      return Promise.resolve(fetched.length === 1 ? new TextEncoder().encode("<html>Quota exceeded</html>") : new Uint8Array(jpeg(560)));
    };
    await packScans({ ...staged.options, retryWaitsMs: [0], concurrency: 1, fetch }, log);
    expect(fetched).toEqual([THREE_URL, THREE_URL]);
  });

  it("bundles a card's picture in place of its scan, and renders a page of FFG's PDFs from the pinned PDF", async () => {
    const staged = stage();
    const pdf = Buffer.from("%PDF-1.7 campaign cards");
    const pdfUrl = "https://cdn.svc.asmodee.net/production-fantasyflightgames/uploads/2026/09/core_set_campaign_cards.pdf";
    const pictureUrl = "https://images.cardgame.tools/lotr/MEC32-31-front-Location-Bag_End.jpg";
    const sources = JSON.parse(readFileSync(staged.sources, "utf8")) as { sources: Record<string, unknown> };
    sources.sources.pictures = {
      files: [
        { path: "pdf/core_set_campaign_cards.pdf", url: pdfUrl, sha256: sha256(pdf), bytes: pdf.length },
        { ...staged.pin("141031", pictureUrl, jpeg(2100)), path: "pictures/141031.A.jpg" },
        { ...staged.pin("01134", `${pdfUrl}#page=23`, jpeg(2097)), path: "pictures/01134.A.jpg" },
      ],
    };
    writeFileSync(staged.sources, JSON.stringify(sources));
    const fetched: string[] = [];
    const rendered: number[] = [];
    const packed = await packScans(
      {
        ...staged.options,
        fetch: (url) => {
          fetched.push(url);
          if (url === pdfUrl) return Promise.resolve(new Uint8Array(pdf));
          return Promise.resolve(new Uint8Array(url === pictureUrl ? jpeg(2100) : jpeg(560)));
        },
        render: (_file, page) => {
          rendered.push(page);
          return new Uint8Array(jpeg(2097));
        },
      },
      log,
    );
    expect(fetched.sort()).toEqual([pdfUrl, pictureUrl, THREE_URL].sort());
    expect(rendered).toEqual([23]);
    expect(packed.map((entry) => [entry.code, entry.height])).toEqual([
      ["01134", 2097],
      ["141001", 600],
      ["141022", 560],
      ["141031", 2100],
      ["141031.B", 600],
    ]);
    expect(readFileSync(path.join(staged.pictures, "01134.A.jpg"))).toEqual(jpeg(2097));
  });

  it("bundles the scan of a PDF page when pdftoppm is missing, and keeps going", async () => {
    const staged = stage();
    const pdf = Buffer.from("%PDF-1.7 campaign cards");
    const pdfUrl = "https://cdn.svc.asmodee.net/production-fantasyflightgames/uploads/2026/09/core_set_campaign_cards.pdf";
    const sources = JSON.parse(readFileSync(staged.sources, "utf8")) as { sources: Record<string, { files: unknown[] }> };
    sources.sources.pictures = {
      files: [
        { path: "pdf/core_set_campaign_cards.pdf", url: pdfUrl, sha256: sha256(pdf), bytes: pdf.length },
        { ...staged.pin("141031", `${pdfUrl}#page=1`, jpeg(2097)), path: "pictures/141031.A.jpg" },
      ],
    };
    writeFileSync(staged.sources, JSON.stringify(sources));
    const packed = await packScans(
      {
        ...staged.options,
        fetch: (url) => Promise.resolve(new Uint8Array(url === pdfUrl ? pdf : jpeg(560))),
        render: () => {
          throw Object.assign(new Error("spawnSync pdftoppm ENOENT"), { code: "ENOENT" });
        },
      },
      log,
    );
    // Bag End's page could not be rendered: its scan is bundled instead.
    expect(packed.find((entry) => entry.code === "141031")).toMatchObject({ height: 600 });
  });

  it("bundles each scenario's scene on its own beside its first quest card, keyed `<code>.scene`", async () => {
    const staged = stage();
    const packed = await packScans(
      { ...staged.options, fetch: () => Promise.resolve(new Uint8Array(jpeg(560))), sceneCodes: new Set(["141022"]), scene: () => Promise.resolve(new Uint8Array(jpeg(200))) },
      log,
    );
    expect(readdirSync(staged.options.scansDir)).toContain("141022.scene.jpg");
    expect(packed.filter((entry) => entry.code.endsWith(".scene")).map((entry) => entry.code)).toEqual(["141022.scene"]);
    expect(readFileSync(staged.options.mapPath, "utf8")).toContain('"141022.scene": { moduleId: require("../../../assets/scans/141022.scene.jpg")');
  });

  it("cuts a scene from the laid-down quest picture at the source's own size", async () => {
    const upright = new Uint8Array(await sharp({ create: { width: 1412, height: 1927, channels: 3, background: "#806040" } }).jpeg().toBuffer());
    const scene = await sharp(Buffer.from(await sceneOf(upright, "quest"))).metadata();
    expect([scene.width, scene.height]).toEqual([Math.round(SCENE_PICTURE.w * 1927), Math.round(SCENE_PICTURE.h * 1412)]);
  });

  it("scales a picture down to the bundle's size and keeps a small one byte for byte", async () => {
    const large = new Uint8Array(await sharp({ create: { width: 1480, height: 2100, channels: 3, background: "#406080" } }).jpeg().toBuffer());
    const small = new Uint8Array(jpeg(600));
    const shrunk = await sharp(Buffer.from(await shrinkToMaxSide(large))).metadata();
    expect([shrunk.width, shrunk.height]).toEqual([846, MAX_SIDE]);
    expect(await shrinkToMaxSide(small)).toBe(small);
  });

  it("cuts a Drive proxy's print bleed back to a printed card's shape, and leaves a cut card's shape alone (issue #414)", async () => {
    // JvZijp's 1568 × 2140: 3.8% off each short-side edge, 2.4% off each long-side edge.
    expect(bleedCut({ width: 1568, height: 2140 })).toEqual({ left: 60, top: 51, width: 1448, height: 2038 });
    // The same cut on a quest laid down: its long side is its width.
    expect(bleedCut({ width: 2140, height: 1568 })).toEqual({ left: 51, top: 60, width: 2038, height: 1448 });
    // JvZijp's remade proxies have the bleed too, though their shape is nearly a cut card's.
    expect(bleedCut({ width: 1542, height: 2140 })).toEqual({ left: 59, top: 51, width: 1424, height: 2038 });
    // cardgame.tools' cut scans (1480 × 2100) and a Hall of Beorn render (429 × 600) have no bleed.
    expect(bleedCut({ width: 1480, height: 2100 })).toBeNull();
    expect(bleedCut({ width: 429, height: 600 })).toBeNull();
    const proxy = new Uint8Array(await sharp({ create: { width: 1568, height: 2140, channels: 3, background: "#406080" } }).jpeg().toBuffer());
    const cut = await sharp(Buffer.from(await shrinkToMaxSide(proxy, "hero", "A", "x", true))).metadata();
    expect([cut.width, cut.height]).toEqual([Math.round((1448 * MAX_SIDE) / 2038), MAX_SIDE]);
    // An upright quest proxy is laid down, then cut.
    const quest = new Uint8Array(await sharp({ create: { width: 1412, height: 1927, channels: 3, background: "#406080" } }).jpeg().toBuffer());
    const laid = await sharp(Buffer.from(await shrinkToMaxSide(quest, "quest", "A", "x", true))).metadata();
    const laidCut = bleedCut({ width: 1927, height: 1412 });
    expect(laidCut).toEqual({ left: 46, top: 54, width: 1835, height: 1304 });
    expect([laid.width, laid.height]).toEqual([MAX_SIDE, Math.round((1304 * MAX_SIDE) / 1835)]);
  });

  it("asks for the bleed cut only for a picture from Google Drive", async () => {
    const staged = stage();
    const sources = JSON.parse(readFileSync(staged.sources, "utf8")) as { sources: { scans: { files: { path: string; url: string }[] } } };
    for (const file of sources.sources.scans.files) if (file.path === "scans/141001.A.jpg") file.url = "https://drive.usercontent.google.com/download?id=frodo&export=download&confirm=t";
    writeFileSync(staged.sources, JSON.stringify(sources));
    const asked: string[] = [];
    const shrink = (body: Uint8Array, _type: string, side: "A" | "B", code: string, bleed: boolean) => {
      if (bleed) asked.push(`${code}.${side}`);
      return Promise.resolve(body);
    };
    await packScans({ ...staged.options, shrink, fetch: () => Promise.resolve(new Uint8Array(jpeg(560))) }, log);
    expect(asked).toEqual(["141001.A"]);
  });

  it("lays an upright quest picture down, each kind its own way, and re-encodes a PNG", async () => {
    // A picture whose left half is dark: turned clockwise, the dark half is the top.
    const upright = new Uint8Array(
      await sharp({ create: { width: 700, height: 1000, channels: 3, background: "#ffffff" } })
        .composite([{ input: { create: { width: 350, height: 1000, channels: 3, background: "#000000" } }, left: 0, top: 0 }])
        .png()
        .toBuffer(),
    );
    const darkTop = async (body: Uint8Array) => {
      const { data, info } = await sharp(Buffer.from(body)).greyscale().raw().toBuffer({ resolveWithObject: true });
      expect([info.width, info.height]).toEqual([1000, 700]);
      return (data[10 * info.width + 500] ?? 255) < 128;
    };
    expect(await darkTop(await shrinkToMaxSide(upright, "quest"))).toBe(true);
    expect(await darkTop(await shrinkToMaxSide(upright, "player-side-quest"))).toBe(false);
    // A quest's side B is filed the other way up.
    expect(await darkTop(await shrinkToMaxSide(upright, "quest", "B"))).toBe(false);
    // The Hunt for the Dreadnaught's quest stages are filed the other way up from other quests.
    expect(await darkTop(await shrinkToMaxSide(upright, "quest", "A", "40004"))).toBe(false);
    expect(await darkTop(await shrinkToMaxSide(upright, "quest", "B", "40005"))).toBe(true);
    const png = await shrinkToMaxSide(upright, "ally");
    expect(await sharp(Buffer.from(png)).metadata()).toMatchObject({ format: "jpeg", width: 700, height: 1000 });
  });
});

describe("a fan-made card", () => {
  it("is never packed, read from the cache, the mirror or its URL, even when a source pins it", async () => {
    const staged = stage();
    const database = new Database(staged.options.catalogDb);
    database.prepare("insert into cards (code, name, imagesrc, origin) values (?, ?, ?, ?)").run("800001", "A fan-made ally", null, "alep");
    database.close();
    const pinned = jpeg(600);
    const record = JSON.parse(readFileSync(staged.sources, "utf8")) as { sources: { scans: { files: unknown[] } } };
    record.sources.scans.files.push(staged.pin("800001", "https://example.invalid/fan-made.jpg", pinned));
    writeFileSync(staged.sources, JSON.stringify(record));
    writeFileSync(path.join(staged.cache, "800001.A.jpg"), pinned);
    const asked: string[] = [];
    const packed = await packScans({ ...staged.options, mirror: (hash) => (asked.push(hash), Promise.resolve(null)), fetch: (url) => (asked.push(url), Promise.resolve(new Uint8Array(jpeg(560)))) }, log);
    expect(packed.map((entry) => entry.code)).not.toContain("800001");
    expect(readdirSync(staged.options.scansDir)).not.toContain("800001.jpg");
    expect(readFileSync(staged.options.mapPath, "utf8")).not.toContain("800001");
    expect(asked).not.toContain(sha256(pinned));
    expect(asked).not.toContain("https://example.invalid/fan-made.jpg");
  });

  it("is told from an official card by its origin alone", () => {
    expect(isBundled({ origin: null })).toBe(true);
    expect(isBundled({ origin: "alep" })).toBe(false);
    expect(bundledRows([{ code: "a", origin: null }, { code: "b", origin: "alep" }])).toEqual({ rows: [{ code: "a", origin: null }], left: 1 });
  });
});

// A release pack writes scan-map.ts from scanMapSource, so an export the committed file gains and the source lacks is missing from every phone and desktop bundle (issue #653: 1.24.0 shipped with no useScan).
describe("the scan map source", () => {
  it("is the committed scan-map.ts with no scans", () => {
    expect(scanMapSource([])).toBe(readFileSync(path.join(import.meta.dirname, "../../src/screens/images/scan-map.ts"), "utf8"));
  });

  it("keeps useScan beside a filled map", () => {
    const source = scanMapSource([{ code: "01001", filename: "01001.jpg", width: 2, height: 3 }]);
    expect(source).toContain('"01001": { moduleId: require("../../../assets/scans/01001.jpg") as number | { uri: string }, width: 2, height: 3 },');
    expect(source).toContain("export function useScan(key: string): ScanAsset | null {");
  });
});
