// What the Storage page counts (count.ts) over a stand-in for the page's session: the file list with its sizes and the keys on the device. A campaign's row counts the whole campaign and
// wants what its kept entry asked for; the decks' row is the union of the decks' pictures; the music and the booklets are rows only where the list names their files; the shares are the
// bytes on the device by kind; and the first page's line is their sum.
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { OfflineList } from "../../../ui/web/offline-cache";
import { counted, heldBytes, storageLine } from "./count";
import { buildFiles, fileKey } from "./files";
import { flush, markDropped, markHeld, resetHere } from "./here";
import { decodeCounted } from "../storage/rows";
import { bindLanguages } from "./language";
import { session } from "./session";
import type { Entry } from "./state";

// session.ts resolves a bundled picture through expo-asset, which loads react-native; the files here carry their own URL.
vi.mock("expo-asset", () => ({ Asset: { fromModule: () => ({ uri: "" }) } }));
// Two campaigns of two scenarios each, which share the picture c: `north` is a, b (first) and c (second); `south` is c (first) and d (second).
vi.mock("./codes", () => ({
  campaignPictureCodes: (campaignId: string, scenarioIds?: readonly string[]) => {
    const scenarios: Record<string, Record<string, string[]>> = { "count-north": { first: ["a", "b"], second: ["c"] }, "count-south": { first: ["c"], second: ["d"] } };
    const mine = scenarios[campaignId] ?? {};
    return (scenarioIds ?? Object.keys(mine)).flatMap((id) => mine[id] ?? []);
  },
}));

const ORIGIN = "https://app.test";
const SCANS = "assets/assets/scans/";
const packed = Object.fromEntries(["a", "b", "c", "d"].map((code) => [code, { moduleId: { uri: `/${SCANS}${code}.jpg` }, width: 1, height: 1 }]));
const pictures = [{ folder: SCANS, files: { "a.jpg": 100, "b.jpg": 200, "c.jpg": 400, "d.jpg": 800 } }];
const full: OfflineList = {
  version: 1,
  kinds: {
    pictures,
    music: [{ folder: "assets/assets/music/", files: { "menu.mp3": 5000, "battle.mp3": 7000 } }],
    booklets: [
      { folder: "assets/assets/booklets/", files: { "rules.pdf": 9000 } },
      { folder: "pdfjs/cmaps/", files: { "x.bcmap": 30 } },
    ],
  },
};
const MENU = fileKey("assets/assets/music/menu.mp3");
const RULES = fileKey("assets/assets/booklets/rules.pdf");
const CAMPAIGNS = ["count-north", "count-south"];

const use = (list: OfflineList | null) => {
  session.files = buildFiles(packed, (id) => (typeof id === "number" ? null : id.uri), list, ORIGIN);
};
const read = (entries: readonly Entry[]) => decodeCounted(counted(CAMPAIGNS, entries));
const rowOf = (entries: readonly Entry[], id: string) => read(entries).rows.find((row) => row.id === id);

beforeEach(() => {
  resetHere();
  session.started = true;
  use(full);
});

// The file runs in a worker that other files share (isolate is off): the modules it loaded with its mocks must not be the ones the next file gets.
afterAll(() => {
  vi.doUnmock("./codes");
  vi.resetModules();
});

afterEach(() => {
  session.started = false;
  session.files = buildFiles({}, () => null, null, "");
  resetHere();
});

describe("what the Storage page counts", () => {
  it("counts the language pictures with the card pictures, in the shares and in the first page's line", () => {
    markHeld(["a"]);
    bindLanguages({ bytes: () => 5000, subscribe: () => () => undefined, remove: () => Promise.resolve() });
    expect(read([]).shares).toEqual({ pictures: 5100, music: 0, booklets: 0 });
    expect(heldBytes()).toBe(5100);
    bindLanguages(null);
    expect(read([]).shares.pictures).toBe(100);
  });

  it("counts every campaign whole, kept or not, with the bytes that are here", () => {
    markHeld(["a", "c"]);
    expect(read([]).rows.slice(0, 2)).toEqual([
      { id: "count-north", held: 2, total: 3, heldBytes: 500, totalBytes: 700, wanted: 0 },
      // c is here through the other campaign: the row counts it, since the file is on the device.
      { id: "count-south", held: 1, total: 2, heldBytes: 400, totalBytes: 1200, wanted: 0 },
    ]);
  });

  it("wants what the kept entry asked for and still lacks: the scenarios of a part, every picture of a whole", () => {
    markHeld(["a"]);
    expect(rowOf([{ id: "campaign:count-north", on: true, scenarios: ["first"] }], "count-north")).toMatchObject({ held: 1, total: 3, wanted: 1 });
    expect(rowOf([{ id: "campaign:count-north", on: true }], "count-north")).toMatchObject({ held: 1, total: 3, wanted: 2 });
    // A stopped entry still says what it lacks; the row's state reads `on` from the settings.
    expect(rowOf([{ id: "campaign:count-north", on: false, scenarios: ["second"] }], "count-north")).toMatchObject({ wanted: 1 });
    expect(rowOf([{ id: "campaign:count-north", on: true, scenarios: ["first"] }], "count-south")).toMatchObject({ wanted: 0 });
  });

  it("has a decks' row only while a deck is kept: the union of the decks' pictures, each once", () => {
    expect(rowOf([], "decks")).toBeUndefined();
    markHeld(["b"]);
    const decks: Entry[] = [
      { id: "deck:1", on: true, codes: ["a", "b"] },
      { id: "deck:2", on: false, codes: ["b", "d", "unknown"] },
    ];
    expect(rowOf(decks, "decks")).toEqual({ id: "decks", held: 1, total: 3, heldBytes: 200, totalBytes: 1100, wanted: 2 });
  });

  it("lists the music and the booklets only where the build's list names files of the kind", () => {
    markHeld([MENU]);
    expect(rowOf([], "music")).toEqual({ id: "music", held: 1, total: 2, heldBytes: 5000, totalBytes: 12000, wanted: 0 });
    expect(rowOf([{ id: "music", on: true }], "music")).toMatchObject({ wanted: 1 });
    expect(rowOf([], "booklets")).toEqual({ id: "booklets", held: 0, total: 2, heldBytes: 0, totalBytes: 9030, wanted: 0 });
    use({ version: 1, kinds: { pictures, music: [], booklets: [] } });
    expect(read([{ id: "music", on: true }]).rows.map((row) => row.id)).toEqual(CAMPAIGNS);
  });

  it("splits what the device holds by kind", () => {
    markHeld(["a", "d", MENU, RULES]);
    expect(read([]).shares).toEqual({ pictures: 900, music: 5000, booklets: 9000 });
    markDropped([MENU, RULES, "a", "d"]);
    expect(read([]).shares).toEqual({ pictures: 0, music: 0, booklets: 0 });
  });

  it("counts files and no bytes while the list of sizes is not loaded", () => {
    use(null);
    markHeld(["a"]);
    expect(rowOf([], "count-north")).toEqual({ id: "count-north", held: 1, total: 3, heldBytes: 0, totalBytes: 0, wanted: 0 });
    expect(read([]).shares).toEqual({ pictures: 0, music: 0, booklets: 0 });
  });
});

describe("the line under Storage on Settings' first page", () => {
  it("is the size on this device, worked out again when a file arrives or leaves or the list loads", () => {
    expect(heldBytes()).toBe(0);
    markHeld(["c", MENU]);
    flush();
    expect(heldBytes()).toBe(5400);
    markDropped(["c"]);
    flush();
    expect(heldBytes()).toBe(5000);
    use(null);
    expect(heldBytes()).toBe(0);
  });

  it("says the size, or that nothing is downloaded", () => {
    expect(storageLine(412 * 1024 * 1024)).toBe("412 MB on this device");
    expect(storageLine(1000)).toBe("Under 1 MB on this device");
    expect(storageLine(0)).toBe("Nothing downloaded");
  });
});
