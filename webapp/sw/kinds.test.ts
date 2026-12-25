import { describe, expect, it } from "vitest";

import { FAN_MADE_FOLDER, isFanMadeKey, isHeld, isLanguageKey, keyOf, kindOf, LANGUAGE_FOLDERS } from "./kinds.ts";

describe("which cache holds a file", () => {
  it("keeps what the app needs to open and play in the shell", () => {
    for (const path of ["index.html", "table/[saveId].html", "_expo/static/js/web/entry-1.js", "canvaskit.wasm", "pdfjs/pdf.worker.min.mjs", "assets/assets/catalog.1.db", "assets/node_modules/expo-sqlite/web/wa-sqlite/wa-sqlite.1.wasm", "assets/assets/fonts/Barlow.1.ttf", "assets/assets/sounds/tap.1.m4a", "assets/assets/playmats/hobbit-dark.1.webp", "manifest.webmanifest", "icon-192.png", "_expo/dynamic-routes.json"]) {
      expect(kindOf(path), path).toBe("shell");
    }
  });

  it("keeps pictures, music, booklets and what only a booklet reads in the large-file cache", () => {
    for (const path of ["assets/assets/scans/00001.1.jpg", "assets/assets/music/menu.1.m4a", "assets/assets/booklets/learn-to-play.1.pdf", "pdfjs/cmaps/Adobe-Japan1-1.bcmap", "pdfjs/standard_fonts/FoxitSans.pfb", "pdfjs/wasm/openjpeg.wasm", "pdfjs/iccs/CGATS001Compat-v2-micro.icc"]) {
      expect(kindOf(path), path).toBe("files");
    }
  });

  it("keeps a fan-made picture in the large-file cache, by its SHA-256 alone", () => {
    const key = `${FAN_MADE_FOLDER}${"0123456789abcdef".repeat(4)}`;
    expect(kindOf(key)).toBe("files");
    expect(isFanMadeKey(key)).toBe(true);
    for (const other of [FAN_MADE_FOLDER, `${FAN_MADE_FOLDER}ABC`, `${key}/x`, `x/${key}`, `${key}.png`]) expect(isFanMadeKey(other), other).toBe(false);
  });

  it("keeps an Italian, Spanish or German picture in the large-file cache, by its SHA-256 alone", () => {
    expect(LANGUAGE_FOLDERS).toEqual(["pictures-it/", "pictures-es/", "pictures-de/"]);
    for (const folder of LANGUAGE_FOLDERS) {
      const key = `${folder}${"0123456789abcdef".repeat(4)}`;
      expect(kindOf(key)).toBe("files");
      expect(isLanguageKey(key)).toBe(true);
      expect(isFanMadeKey(key)).toBe(false);
      for (const other of [folder, `${folder}ABC`, `${key}/x`, `x/${key}`, `${key}.jpg`]) expect(isLanguageKey(other), other).toBe(false);
    }
    expect(isLanguageKey(`pictures-fr/${"a".repeat(64)}`)).toBe(false);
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
