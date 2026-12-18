// What the phone's and the desktop's fan-made downloads count and fetch (plan.ts).
import { describe, expect, it } from "vitest";

import type { FanMadeFile } from "./files";
import { countOf, filesOf, heldBytesOf, offerBytes, publisherBytes, publishersOf, staleOf, storageSummary, wantedOf } from "./plan";
import { TABLES } from "../../../ui/words";
import { failureLine, picturesMissingLine } from "./words";

const file = (key: string, publisher: string, sha: string, size: number): FanMadeFile => ({ key, publisher, sha256: sha.repeat(64), size, width: 750, height: 1050 });
const FILES = [file("1", "alep", "a", 100), file("1.B", "alep", "b", 200), file("2", "alep", "c", 300), file("9", "other", "d", 50)];

describe("the fan-made plan", () => {
  it("lists the publishers in the order they appear", () => {
    expect(publishersOf(FILES)).toEqual(["alep", "other"]);
    expect(publishersOf([])).toEqual([]);
  });

  it("counts a publisher's files held and in all, in files and in bytes", () => {
    const held = new Map([["a".repeat(64), 100], ["c".repeat(64), 300]]);
    expect(countOf(FILES, "alep", held)).toEqual({ id: "alep", held: 2, total: 3, heldBytes: 400, totalBytes: 600, wanted: 1 });
    expect(countOf(FILES, "alep", new Map())).toMatchObject({ held: 0, heldBytes: 0, wanted: 3 });
    expect(countOf(FILES, "none", held)).toMatchObject({ total: 0, totalBytes: 0 });
  });

  it("counts two keys of the same bytes as one file", () => {
    const twin = [file("1", "alep", "a", 100), file("1.B", "alep", "a", 100)];
    expect(filesOf(twin, "alep")).toHaveLength(1);
    expect(countOf(twin, "alep", new Map())).toMatchObject({ total: 1, totalBytes: 100 });
  });

  it("wants the files of one publisher that the device lacks, in the list's order", () => {
    const held = new Map([["b".repeat(64), 200]]);
    expect(wantedOf(FILES, "alep", held).map((each) => each.key)).toEqual(["1", "2"]);
    expect(wantedOf(FILES, "other", held).map((each) => each.key)).toEqual(["9"]);
  });

  it("finds a held file the list no longer names, and sums the bytes held", () => {
    const held = new Map([["a".repeat(64), 100], ["e".repeat(64), 77]]);
    expect(staleOf(FILES, held)).toEqual(["e".repeat(64)]);
    expect(heldBytesOf(held)).toBe(177);
    expect(heldBytesOf(new Map())).toBe(0);
  });

  it("offers the bytes of the publishers with a set on and nothing held", () => {
    const none = new Map<string, number>();
    expect(publisherBytes(FILES, "alep")).toBe(600);
    expect(offerBytes(FILES, new Set(["alep"]), none)).toBe(600);
    expect(offerBytes(FILES, new Set(["alep", "other"]), none)).toBe(650);
    expect(offerBytes(FILES, new Set(), none)).toBe(0);
    // One file of the publisher on the device ends the offer; Storage's own row says the rest.
    expect(offerBytes(FILES, new Set(["alep"]), new Map([["a".repeat(64), 100]]))).toBe(0);
    expect(offerBytes(FILES, new Set(["alep", "other"]), new Map([["a".repeat(64), 100]]))).toBe(50);
  });

  it("says the state of the downloads on the Settings row", () => {
    const idle = { running: false, paused: false, failure: null };
    const all = new Map(FILES.map((each) => [each.sha256, each.size] as const));
    const some = new Map([["a".repeat(64), 100]]);
    const base = { scanned: true, held: new Map<string, number>(), runs: {} };
    expect(storageSummary(FILES, { ...base, scanned: false })).toBe("Fan-made pictures");
    expect(storageSummary(FILES, base)).toBe("Fan-made pictures");
    expect(storageSummary(FILES, base, "Card pictures", "Not downloaded")).toBe("Card pictures · Not downloaded");
    expect(storageSummary(FILES, { ...base, held: some })).toBe("Fan-made pictures · Under 1 MB");
    expect(storageSummary(FILES, { ...base, held: all })).toBe("Fan-made pictures · Ready offline");
    expect(storageSummary(FILES, { ...base, held: some, runs: { alep: { ...idle, running: true } } })).toBe("Fan-made pictures · Downloading");
    expect(storageSummary(FILES, { ...base, held: some, runs: { alep: { running: true, paused: true, failure: null } } })).toBe("Fan-made pictures · Paused");
    expect(storageSummary(FILES, { ...base, held: some, runs: { alep: { ...idle, failure: "offline" } } })).toBe("Fan-made pictures · Download stopped");
    expect(storageSummary(FILES, { ...base, held: some, runs: { alep: { ...idle, failure: "missing" } } })).toBe("Fan-made pictures · Under 1 MB");
  });

  it("says one phrase more when a download stopped after some pictures came", () => {
    expect(failureLine("offline", false)).toBe("Can't reach the site. Try again when you're online.");
    expect(failureLine("offline", true)).toBe("Can't reach the site. Try again when you're online. The pictures that finished are kept.");
    expect(failureLine("offline", true, TABLES.it)).toBe("Impossibile raggiungere il sito. Riprova quando sei online. Le immagini già scaricate restano.");
  });

  it("says on the Scenarios tab that the pictures are not on the device, until they all are or while a download runs", () => {
    expect(picturesMissingLine(0, 4, false)).toBe("These pictures are not on this device, so the cards show as text. Tap Download to get them. No set needs to be on in the Collection.");
    expect(picturesMissingLine(1, 4, false)).toBe("Some of these pictures are not on this device, so those cards show as text. Tap Download to get them. No set needs to be on in the Collection.");
    expect(picturesMissingLine(4, 4, false)).toBeNull();
    expect(picturesMissingLine(0, 4, true)).toBeNull();
    expect(picturesMissingLine(0, 0, false)).toBeNull();
  });
});
