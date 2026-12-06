import { describe, expect, it } from "vitest";

import { keyOf } from "../../../../webapp/sw/kinds";
import type { OfflineList } from "../../../ui/web/offline-cache";
import { buildFiles, fileKey, normalizePath, parseOfflineList } from "./files";

const ORIGIN = "https://app.test";
const packed = {
  "01001": { moduleId: 1, width: 10, height: 10 },
  "01001.B": { moduleId: { uri: "/assets/assets/scans/00002.bb.jpg" }, width: 10, height: 10 },
  "bad": { moduleId: 9, width: 1, height: 1 },
};
const resolve = (id: number | { uri: string }) => (typeof id === "number" ? (id === 1 ? "/assets/assets/scans/00001.aa.jpg" : null) : id.uri);
const list: OfflineList = {
  version: 1,
  kinds: {
    pictures: [{ folder: "assets/assets/scans/", files: { "00001.aa.jpg": 100, "00002.bb.jpg": 200 } }],
    music: [{ folder: "assets/assets/music/", files: { "loop.cc.mp3": 5000 } }],
    booklets: [{ folder: "assets/assets/booklets/", files: { "book.dd.pdf": 9000 } }],
  },
};

describe("buildFiles", () => {
  const files = buildFiles(packed, resolve, list, ORIGIN);

  it("takes a picture's URL from the app's own map and its size from the list", () => {
    expect(files.pictureKeys).toEqual(["01001", "01001.B"]);
    expect(files.urlOf("01001")).toBe(`${ORIGIN}/assets/assets/scans/00001.aa.jpg`);
    expect(files.sizeOf("01001.B")).toBe(200);
    expect(files.has("bad")).toBe(false);
    expect(files.urlOf("bad")).toBeNull();
  });

  it("lists the music and the booklets as files with their sizes, and not the pictures", () => {
    expect(files.extra.map((file) => [file.key, file.kind, file.size])).toEqual([
      [fileKey("assets/assets/music/loop.cc.mp3"), "music", 5000],
      [fileKey("assets/assets/booklets/book.dd.pdf"), "booklets", 9000],
    ]);
  });

  it("finds the key of a cached request or an image by its URL", () => {
    expect(files.keyOfUrl(`${ORIGIN}/assets/assets/scans/00001.aa.jpg`)).toBe("01001");
    expect(files.keyOfUrl("/assets/assets/scans/00002.bb.jpg")).toBe("01001.B");
    expect(files.keyOfUrl(`${ORIGIN}/assets/assets/music/loop.cc.mp3`)).toBe(fileKey("assets/assets/music/loop.cc.mp3"));
    expect(files.keyOfUrl(`${ORIGIN}/other.png`)).toBeNull();
  });

  it("works without the list: the pictures have no size and there are no extra files", () => {
    const bare = buildFiles(packed, resolve, null, ORIGIN);
    expect(bare.sizeOf("01001")).toBeNull();
    expect(bare.extra).toEqual([]);
    expect(bare.pictureKeys).toHaveLength(2);
  });
});

describe("normalizePath", () => {
  it("spells a path as the worker's cache does", () => {
    expect(normalizePath("/a/%5Bid%5D.html")).toBe("a/%5Bid%5D.html");
    expect(normalizePath("/a/[id].html")).toBe("a/%5Bid%5D.html");
    expect(normalizePath("/a/%E0%A4%A")).toBeNull();
  });
});

describe("parseOfflineList", () => {
  it("accepts this version's list and refuses the rest", () => {
    expect(parseOfflineList(list)?.kinds.music).toHaveLength(1);
    expect(parseOfflineList({ version: 2, kinds: {} })).toBeNull();
    expect(parseOfflineList(null)).toBeNull();
    expect(parseOfflineList({ version: 1, kinds: {} })?.kinds.pictures).toEqual([]);
  });
});

// The page spells a path as the worker's cache keys it, so a picture the queue asks for is the file the worker stores. webapp/ imports nothing from src/ and the worker bundle
// nothing of the page's, so the two functions are two copies, pinned to each other here.
describe("normalizePath and the worker's keyOf", () => {
  it.each(["/assets/assets/scans/00001.aa.jpg", "/table/[saveId].html", "/table/%5BsaveId%5D.html", "//a//b/", "/+not-found.html", "/%2Bnot-found.html", "/caf%C3%A9 au lait/x", "/", "", "/bad%E0%A4%A", "/%"])("spells %j one way", (path) => {
    expect(normalizePath(path)).toBe(keyOf(path));
  });
});

describe("where the pictures come from", () => {
  const fanList: OfflineList = {
    version: 1,
    kinds: {
      pictures: [
        { folder: "assets/assets/scans/", files: { "00001.aa.jpg": 100 } },
        { folder: "assets/assets/scans/", files: { "00002.bb.jpg": 300 }, origin: "alep" },
      ],
      music: [],
      booklets: [],
    },
    campaigns: { "alep-one": "alep" },
  };

  it("is official everywhere while the list names no origin", () => {
    const files = buildFiles(packed, resolve, list, ORIGIN);
    expect(files.originOf("01001")).toBeNull();
    expect(files.publishers).toEqual([]);
    expect(files.fanMadeCampaigns).toEqual([]);
    expect(files.campaignOrigin("anything")).toBeNull();
  });

  it("reads a picture's publisher from its folder and a campaign's from the list, and sums each publisher's bytes", () => {
    const files = buildFiles(packed, resolve, fanList, ORIGIN);
    expect(files.originOf("01001")).toBeNull();
    expect(files.originOf("01001.B")).toBe("alep");
    expect(files.publishers).toEqual(["alep"]);
    expect(files.publisherBytes("alep")).toBe(300);
    expect(files.campaignOrigin("alep-one")).toBe("alep");
    expect(files.fanMadeCampaigns).toEqual(["alep-one"]);
  });

  it("ignores an origin that no publisher declares", () => {
    const files = buildFiles(packed, resolve, { ...fanList, kinds: { ...fanList.kinds, pictures: [{ folder: "assets/assets/scans/", files: { "00002.bb.jpg": 5 }, origin: "nobody" }] } }, ORIGIN);
    expect(files.publishers).toEqual([]);
  });

  it("parses the list's campaigns and keeps only declared publishers", () => {
    expect(parseOfflineList({ version: 1, kinds: {}, campaigns: { a: "alep", b: "nobody", c: 3 } })?.campaigns).toEqual({ a: "alep" });
    expect(parseOfflineList({ version: 1, kinds: {} })?.campaigns).toBeUndefined();
  });
});

describe("the fan-made pictures no bundle holds", () => {
  const sha = "ab".repeat(32);
  const other = "cd".repeat(32);
  const fanList: OfflineList = {
    version: 1,
    kinds: {
      pictures: [
        { folder: "assets/assets/scans/", files: { "00001.aa.jpg": 100 } },
        { folder: "fan-made/", origin: "alep", files: { [sha]: 300, [other]: 400 }, pictures: { "800001": [sha, 420, 600], "800001.B": [other, 600, 420] } },
      ],
      music: [],
      booklets: [],
    },
    campaigns: { "alep-one": "alep" },
  };
  const files = buildFiles(packed, resolve, fanList, ORIGIN);

  it("lists each as a picture key with a scan map entry at its own path, the size the list gives", () => {
    expect(files.pictureKeys).toEqual(["01001", "01001.B", "800001", "800001.B"]);
    expect(files.fanAssets["800001"]).toEqual({ moduleId: { uri: `/fan-made/${sha}` }, width: 420, height: 600 });
    expect(files.urlOf("800001.B")).toBe(`${ORIGIN}/fan-made/${other}`);
    expect(files.sizeOf("800001")).toBe(300);
    expect(files.has("800001")).toBe(true);
    expect(files.has("800002")).toBe(false);
  });

  it("knows the publisher, the bytes and the key of a cached request by the path alone", () => {
    expect(files.originOf("800001.B")).toBe("alep");
    expect(files.publishers).toEqual(["alep"]);
    expect(files.publisherBytes("alep")).toBe(700);
    expect(files.keyOfUrl(`${ORIGIN}/fan-made/${sha}`)).toBe("800001");
    expect(files.extra).toEqual([]);
  });

  it("has no fan-made entry for an official list, a folder with no declared publisher or a picture the folder lacks", () => {
    expect(buildFiles(packed, resolve, list, ORIGIN).fanAssets).toEqual({});
    const bad = { ...fanList, kinds: { ...fanList.kinds, pictures: [{ folder: "fan-made/", origin: "nobody", files: { [sha]: 1 }, pictures: { "800001": [sha, 1, 1] as [string, number, number] } }] } };
    expect(buildFiles(packed, resolve, bad, ORIGIN).fanAssets).toEqual({});
    const lacking = { ...fanList, kinds: { ...fanList.kinds, pictures: [{ folder: "fan-made/", origin: "alep", files: {}, pictures: { "800001": [sha, 1, 1] as [string, number, number] } }] } };
    expect(buildFiles(packed, resolve, lacking, ORIGIN).fanAssets).toEqual({});
  });
});
