import { describe, expect, it } from "vitest";

import { offlineList, unkeptFolders } from "./offline-list.ts";

describe("offlineList", () => {
  const files = [
    { path: "assets/assets/scans/00002.bb.jpg", size: 20 },
    { path: "assets/assets/scans/00001.aa.jpg", size: 10 },
    { path: "assets/assets/booklets/dream-chaser.cc.pdf", size: 5000 },
    { path: "pdfjs/wasm/openjpeg.wasm", size: 300 },
    { path: "index.html", size: 1 },
  ];

  it("lists each large file under its kind and folder, with its size, and leaves the shell out", () => {
    const list = offlineList(files);
    expect(list.kinds.pictures).toEqual([{ folder: "assets/assets/scans/", files: { "00001.aa.jpg": 10, "00002.bb.jpg": 20 } }]);
    expect(list.kinds.booklets.map((entry) => entry.folder)).toEqual(["assets/assets/booklets/", "pdfjs/wasm/"]);
    expect(list.kinds.music).toEqual([]);
    expect(JSON.stringify(list)).not.toContain("index.html");
  });

  it("is the same list when nothing is fan-made, with no folder, no origin and no campaigns", () => {
    expect(offlineList(files, { pictures: [], shared: [], campaigns: {} })).toEqual(offlineList(files));
    expect(Object.keys(offlineList(files, { pictures: [], shared: [], campaigns: {} }))).toEqual(["version", "kinds"]);
  });

  it("adds a folder of fan-made pictures for each publisher, each file by its hash and size, and the fan-made campaigns", () => {
    const picture = (key: string, sha: string, size: number) => ({ key, publisher: "alep", sha256: sha, size, width: 420, height: 600, type: "image/png", file: `${key}.png` });
    const list = offlineList(files, { pictures: [picture("800001", "b".repeat(64), 30), picture("800001.B", "a".repeat(64), 20)], shared: [], campaigns: { "alep-one": "alep" } });
    expect(list.kinds.pictures.at(-1)).toEqual({
      folder: "fan-made/",
      origin: "alep",
      files: { ["a".repeat(64)]: 20, ["b".repeat(64)]: 30 },
      pictures: { "800001": ["b".repeat(64), 420, 600], "800001.B": ["a".repeat(64), 420, 600] },
    });
    expect(list.kinds.pictures[0]?.origin).toBeUndefined();
    expect(list.campaigns).toEqual({ "alep-one": "alep" });
  });

  it("names only folders the worker keeps as large files", () => {
    expect(unkeptFolders()).toEqual([]);
  });
});
