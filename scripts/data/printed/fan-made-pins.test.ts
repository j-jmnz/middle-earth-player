import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { sha256 } from "../sources/fetch.ts";
import { parseLedger, verifyScans } from "./ledger.ts";

import { pinsByCode, publisherPins, sourcesOf } from "./fan-made-pins.ts";

const uuid = "00000000-0000-4000-8000-000000000001";
const pin = (name: string) => ({ path: `pictures/${name}`, url: `https://x.test/${name}`, sha256: sha256(name) });
const sources = { alep: { files: [pin(`${uuid}.A.png`), pin(`${uuid}.B.png`), { path: "pdf/alep-x.pdf", url: "u", sha256: "p" }] }, scans: { files: [pin("01001.A.jpg")] } };

describe("a fan-made publisher's picture pins", () => {
  it("names the sources of a publisher, and its pictures by uuid and side", () => {
    expect(sourcesOf("alep")).toEqual(["alep"]);
    expect([...publisherPins(sources, "alep").keys()]).toEqual([`${uuid}.A`, `${uuid}.B`]);
    expect(publisherPins(sources, "nobody").size).toBe(0);
  });

  it("finds a card's pins through the uuid its printing names", () => {
    const pins = publisherPins(sources, "alep");
    const card = { code: "300001", printings: [{ pack: "CoE", number: 1, octgnGuid: uuid.toUpperCase() }] };
    expect([...pinsByCode(pins, [card, { code: "01001", printings: [{ pack: "Core", number: 1 }] }]).keys()]).toEqual(["300001.A", "300001.B"]);
  });
});

describe("the ledger's fan-made scans", () => {
  const file = path.join(mkdtempSync(path.join(tmpdir(), "fan-made-")), "sources.json");
  writeFileSync(file, JSON.stringify({ sources: sources }));
  const entry = (extra: object) => ({ code: "300001", side: "A", printing: "CoE", scan: { url: pin(`${uuid}.A.png`).url, sha256: pin(`${uuid}.A.png`).sha256 }, lines: ["x"], inert: [], misprints: [], readBy: "", confirmedBy: null, ...extra });
  const verify = (extra: object) => verifyScans(parseLedger({ campaign: "t", conventions: [], entries: [entry(extra)] }), file);

  it("accepts a picture its publisher's source pins, matched by url and sha256", () => {
    expect(verify({ publisher: "alep", version: "2026-12-06" })).toEqual([]);
  });

  it("refuses a picture the source does not pin, and an official entry whose scan is not a scans pin", () => {
    expect(verify({ publisher: "alep", version: "2026-12-06", scan: { url: "https://x.test/other.png", sha256: "1".repeat(64) } })).toEqual([expect.stringContaining("does not pin")]);
    expect(verify({})).toEqual([expect.stringContaining("pins no scan")]);
  });
});
