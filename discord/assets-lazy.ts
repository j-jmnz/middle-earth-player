// The card's assets load on the first draw (a post, or a card `/feats` shows): a dynamic import, which the bundler keeps in the one file but runs when first called, so an interaction that draws nothing does
// not pay for the bytes.
import type { CardAssets } from "./card-render.ts";

export async function loadAssets(): Promise<CardAssets> {
  return (await import("./card-assets.ts")).assets;
}
