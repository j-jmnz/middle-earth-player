// The card's drawing code and assets load on the first draw (a post, or a card `/feats` shows): a dynamic import, which the bundler keeps in the one file but runs when first called, so an interaction that
// draws nothing does not pay for the bytes, and a test that imports the Worker loads neither the renderer nor the `.wasm` file.
import type { ShareFields } from "../src/campaign/feats/share/fields.ts";
import type { CardAssets } from "./card-render.ts";

export async function loadAssets(): Promise<CardAssets> {
  return (await import("./card-assets.ts")).assets;
}

/** The Dark post card for `fields`, as PNG bytes: the card `/feats` shows in its private One feat reply. A post to #feats draws the look the player chose (feat-post.ts). */
export async function drawDark(fields: ShareFields): Promise<Uint8Array> {
  const [{ renderCard }, assets] = await Promise.all([import("./card-render.ts"), loadAssets()]);
  return renderCard(fields, "dark", "post", assets);
}
