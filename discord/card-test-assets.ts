// The card's assets read from the repository's files, for the bot's tests (the Worker imports them as bytes: card-assets.ts). Not part of the Worker.
import { readFileSync } from "node:fs";
import path from "node:path";

import type { CardAssets } from "./card-render.ts";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (...parts: string[]): Uint8Array => new Uint8Array(readFileSync(path.join(ROOT, ...parts)));

export const FONT_FILES = ["MarcellusSC-Regular.ttf", "BarlowSemiCondensed-Regular.ttf", "BarlowSemiCondensed-SemiBold.ttf", "BarlowSemiCondensed-Bold.ttf"];

/** The assets of the card from the files in assets/: the dark post ground, every badge by key, the four typefaces and resvg's module. */
export function fileAssets(): CardAssets {
  return {
    wasm: read("node_modules", "@resvg", "resvg-wasm", "index_bg.wasm"),
    fonts: FONT_FILES.map((file) => read("assets", "fonts", file)),
    ground: (look, size) => (look === "dark" && size === "post" ? read("assets", "images", "share", "dark-post.jpg") : null),
    badge: (key) => {
      try {
        return read("assets", "images", "feats", `${key}.png`);
      } catch {
        return null;
      }
    },
  };
}
