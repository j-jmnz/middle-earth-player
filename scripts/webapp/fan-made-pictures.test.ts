import { describe, expect, it } from "vitest";

import { sha256 } from "../data/sources/fetch.ts";
import { planFanMade, type FanMadeCard } from "./fan-made-pictures.ts";

// A 1x1 PNG, and one of another size.
const png = (width: number, height: number): Uint8Array => {
  const bytes = new Uint8Array(24);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  new DataView(bytes.buffer).setUint32(16, width);
  new DataView(bytes.buffer).setUint32(20, height);
  return bytes;
};

const FRONT = png(420, 600);
const BACK = png(600, 420);
const UUID = "c2411ac7-0000-4000-8000-000000000001";
const card = (code: string, uuid: string, origin = true): FanMadeCard => ({ code, printings: [{ pack: "ALeP - X", number: 1, octgnGuid: uuid.toUpperCase() }], ...(origin ? { origin: { publisher: "alep" } } : {}) });
const pin = (name: string, body: Uint8Array) => ({ path: `pictures/${name}`, url: `https://example.invalid/${name}`, sha256: sha256(body) });
const sources = { alep: { files: [pin(`${UUID}.A.png`, FRONT), pin(`${UUID}.B.png`, BACK)] } };
const cache = (files: Record<string, Uint8Array>) => (file: string) => files[file] ?? null;

describe("planFanMade", () => {
  it("lists a fan-made card's pinned pictures by key, with the size and the sha256 of the cached file", () => {
    const plan = planFanMade({ cards: [card("800001", UUID)], sources, campaigns: [], read: cache({ [`${UUID}.A.png`]: FRONT, [`${UUID}.B.png`]: BACK }) });
    expect(plan.pictures.map((picture) => [picture.key, picture.size, picture.width, picture.height, picture.type, picture.sha256, picture.file])).toEqual([
      ["800001", FRONT.length, 420, 600, "image/png", sha256(FRONT), `${UUID}.A.png`],
      ["800001.B", BACK.length, 600, 420, "image/png", sha256(BACK), `${UUID}.B.png`],
    ]);
    expect(plan.shared).toEqual([]);
  });

  it("is empty for an official card, which no publisher's pin names, and when nothing is fan-made", () => {
    expect(planFanMade({ cards: [card("01001", UUID, false)], sources, campaigns: [{ id: "core" }], read: cache({}) })).toEqual({ pictures: [], shared: [], campaigns: {} });
    expect(planFanMade({ cards: [], sources: {}, campaigns: [], read: cache({}) }).pictures).toEqual([]);
  });

  it("maps a fan-made campaign to its publisher and leaves an official one out", () => {
    const plan = planFanMade({ cards: [], sources: {}, campaigns: [{ id: "b-camp", origin: { publisher: "alep" } }, { id: "core" }, { id: "a-camp", origin: { publisher: "alep" } }], read: cache({}) });
    expect(plan.campaigns).toEqual({ "a-camp": "alep", "b-camp": "alep" });
  });

  it("fails, naming the command that fetches it, when a pinned file is not cached or is not the pinned one", () => {
    expect(() => planFanMade({ cards: [card("800001", UUID)], sources, campaigns: [], read: cache({}) })).toThrow(/pnpm data sync alep/);
    expect(() => planFanMade({ cards: [card("800001", UUID)], sources, campaigns: [], read: cache({ [`${UUID}.A.png`]: BACK, [`${UUID}.B.png`]: BACK }) })).toThrow(/not in \.cache\/pictures at its pin/);
  });

  it("leaves out a file the cache lacks or holds at another hash when asked to skip it, and keeps the rest", () => {
    const plan = planFanMade({ cards: [card("800001", UUID)], sources, campaigns: [], read: cache({ [`${UUID}.A.png`]: FRONT, [`${UUID}.B.png`]: FRONT }), skipMissing: true });
    expect(plan.pictures.map((picture) => picture.key)).toEqual(["800001"]);
    expect(planFanMade({ cards: [card("800001", UUID)], sources, campaigns: [], read: cache({}), skipMissing: true }).pictures).toEqual([]);
  });

  it("holds one file under one key when two sides have the same bytes, and reports the other", () => {
    const same = { alep: { files: [pin(`${UUID}.A.png`, FRONT), pin(`${UUID}.B.png`, FRONT)] } };
    const plan = planFanMade({ cards: [card("800001", UUID)], sources: same, campaigns: [], read: cache({ [`${UUID}.A.png`]: FRONT, [`${UUID}.B.png`]: FRONT }) });
    expect(plan.pictures.map((picture) => picture.key)).toEqual(["800001"]);
    expect(plan.shared).toEqual(["800001.B"]);
  });

  it("takes a known file's size, pixels and type with no read of it, and still holds one file under one key", () => {
    const known = new Map([[sha256(FRONT), { size: 77, width: 4, height: 5, type: "image/jpeg" }]]);
    const read = (file: string) => (file === `${UUID}.A.png` ? (() => { throw new Error("read a known file"); })() : BACK);
    const plan = planFanMade({ cards: [card("800001", UUID)], sources, campaigns: [], read, known });
    expect(plan.pictures.map((picture) => [picture.key, picture.size, picture.width, picture.height, picture.type])).toEqual([["800001", 77, 4, 5, "image/jpeg"], ["800001.B", BACK.length, 600, 420, "image/png"]]);
    const same = { alep: { files: [pin(`${UUID}.A.png`, FRONT), pin(`${UUID}.B.png`, FRONT)] } };
    expect(planFanMade({ cards: [card("800001", UUID)], sources: same, campaigns: [], read: cache({}), known }).shared).toEqual(["800001.B"]);
  });
});
