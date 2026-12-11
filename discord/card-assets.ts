// The card's assets as the Worker holds them: the bundler imports each file as bytes (wrangler.toml, `rules`), so the Worker fetches none. Loaded on the first post (rpc.ts), not at start, so a
// Discord interaction does not pay for the bytes. Only the two post grounds (Dark and Light) are bundled: the bot posts the post size and no other.
import wasm from "@resvg/resvg-wasm/index_bg.wasm";

import barlow from "../assets/fonts/BarlowSemiCondensed-Regular.ttf";
import barlowBold from "../assets/fonts/BarlowSemiCondensed-Bold.ttf";
import barlowSemi from "../assets/fonts/BarlowSemiCondensed-SemiBold.ttf";
import marcellus from "../assets/fonts/MarcellusSC-Regular.ttf";
import darkPost from "../assets/images/share/dark-post.jpg";
import lightPost from "../assets/images/share/light-post.jpg";
import { BADGE_FILES } from "./card-badges.generated.ts";
import type { CardAssets } from "./card-render.ts";

const files = new Map<string, Uint8Array>();
const bytes = (buffer: ArrayBuffer): Uint8Array => new Uint8Array(buffer);

export const assets: CardAssets = {
  wasm,
  fonts: [bytes(marcellus), bytes(barlow), bytes(barlowSemi), bytes(barlowBold)],
  ground: (look, size) => (size !== "post" ? null : look === "dark" ? bytes(darkPost) : bytes(lightPost)),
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
