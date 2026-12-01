import { describe, expect, it } from "vitest";

import { isHeld, keyOf, kindOf } from "./kinds.ts";

describe("which cache holds a file", () => {
  it("keeps what the app needs to open and play in the shell", () => {
    for (const path of ["index.html", "table/[saveId].html", "_expo/static/js/web/entry-1.js", "canvaskit.wasm", "pdfjs/pdf.worker.min.mjs", "assets/assets/catalog.1.db", "assets/node_modules/expo-sqlite/web/wa-sqlite/wa-sqlite.1.wasm", "assets/assets/fonts/Barlow.1.ttf", "assets/assets/sounds/tap.1.m4a", "manifest.webmanifest", "icon-192.png", "_expo/dynamic-routes.json"]) {
      expect(kindOf(path), path).toBe("shell");
    }
  });

  it("keeps pictures, music, booklets and what only a booklet reads in the large-file cache", () => {
    for (const path of ["assets/assets/scans/00001.1.jpg", "assets/assets/music/menu.1.m4a", "assets/assets/booklets/learn-to-play.1.pdf", "pdfjs/cmaps/Adobe-Japan1-1.bcmap", "pdfjs/standard_fonts/FoxitSans.pfb", "pdfjs/wasm/openjpeg.wasm", "pdfjs/iccs/CGATS001Compat-v2-micro.icc"]) {
      expect(kindOf(path), path).toBe("files");
    }
  });

  it("does not hold the worker or what Cloudflare reads", () => {
    expect(isHeld("sw.js", "sw.js")).toBe(false);
    expect(isHeld("_headers", "sw.js")).toBe(false);
    expect(isHeld(".assetsignore", "sw.js")).toBe(false);
    expect(isHeld("index.html", "sw.js")).toBe(true);
  });
});

describe("a path's key", () => {
  it("is one spelling for a bracket in a file and in a request", () => {
    expect(keyOf("/table/[saveId].html")).toBe("table/%5BsaveId%5D.html");
    expect(keyOf("/table/%5BsaveId%5D.html")).toBe("table/%5BsaveId%5D.html");
    expect(keyOf("/(tabs)/cards.html")).toBe("(tabs)/cards.html");
    expect(keyOf("/")).toBe("");
  });

  it("is null for a path that cannot be decoded", () => {
    expect(keyOf("/a/%E0%A4%A")).toBeNull();
  });
});
