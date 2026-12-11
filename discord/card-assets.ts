// The card's assets as the Worker holds them: the bundler imports each file as bytes (wrangler.toml, `rules`), so the Worker fetches none. Loaded on the first post (rpc.ts), not at start, so a
// Discord interaction does not pay for the bytes. Only the Dark post's ground is bundled: the bot posts that card and no other.
import wasm from "@resvg/resvg-wasm/index_bg.wasm";

import barlow from "../assets/fonts/BarlowSemiCondensed-Regular.ttf";
import barlowBold from "../assets/fonts/BarlowSemiCondensed-Bold.ttf";
import barlowSemi from "../assets/fonts/BarlowSemiCondensed-SemiBold.ttf";
import marcellus from "../assets/fonts/MarcellusSC-Regular.ttf";
import darkPost from "../assets/images/share/dark-post.jpg";
import { BADGE_FILES } from "./card-badges.generated.ts";
import type { CardAssets } from "./card-render.ts";

const files = new Map<string, Uint8Array>();
const bytes = (buffer: ArrayBuffer): Uint8Array => new Uint8Array(buffer);

export const assets: CardAssets = {
  wasm,
  fonts: [bytes(marcellus), bytes(barlow), bytes(barlowSemi), bytes(barlowBold)],
  ground: (look, size) => (look === "dark" && size === "post" ? bytes(darkPost) : null),
  badge: (key) => {
    const buffer = BADGE_FILES[key];
    if (!buffer) return null;
    let held = files.get(key);
    if (!held) {
      held = bytes(buffer);
      files.set(key, held);
    }
    return held;
  },
};
