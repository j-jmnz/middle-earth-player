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

  it("names only folders the worker keeps as large files", () => {
    expect(unkeptFolders()).toEqual([]);
  });
});
