// The one lookup of a card's picture (docs/architecture.md, Images; the Italian pictures: Fan-made pictures on the phone and the desktop). Every screen and the table read a card's picture through it. A held
// Italian picture (published under `it:<key>`, images/language/session.ts) is drawn in place of the English one; a key with none gives what the reader read before: the bundled scan and the downloaded file,
// which `shownCardImage` (policy.ts) then orders with the card's remote picture and its text. A card's scene (`<code>.scene`) never takes the Italian picture. Removing the Italian pictures withdraws
// only the `it:` entries, so the English entry is still there and the next lookup reads it.
import type { CachedImage } from "./store";
import { cachedImage, useCachedImage } from "./store";
import { italianKey } from "./language/files";
import type { ScanAsset } from "./scan-map";
import { scanAssets, useScan } from "./scan-map";

/** What is held for a key, as `shownCardImage` takes it: the bundled scan and the downloaded file, or the Italian file alone. */
export type Held = { cached: CachedImage | null; bundled: ScanAsset | null };

// The key of a card's Italian picture, or "" for a key that has none (a scene, or no card).
function italianOf(key: string): string {
  return key === "" || key.endsWith(".scene") ? "" : italianKey(key);
}

/** The Italian picture held for a key, else null. */
export function italianPicture(key: string): CachedImage | null {
  const held = italianOf(key);
  return held === "" ? null : cachedImage(held);
}

/**
 * What the key's picture is now, outside a render. `english` skips the Italian picture: the table's fallback to side A for a side B that has
 * no picture of its own never draws side A's Italian picture on side B.
 */
export function pictureFor(key: string, english?: boolean): Held {
  const italian = english ? null : italianPicture(key);
  if (italian) return { cached: italian, bundled: null };
  return { cached: cachedImage(key), bundled: scanAssets[key] ?? null };
}

/** `pictureFor` in a render: the component renders again when the key's Italian or English file lands or goes. */
export function usePictureFor(key: string): Held {
  const italian = useCachedImage(italianOf(key));
  const cached = useCachedImage(key);
  const bundled = useScan(key);
  return italian ? { cached: italian, bundled: null } : { cached, bundled };
}

/** Whether a picture is on the device for this key without a download: the bundled scan or a held Italian file (a card's side B counts when it has one). */
export function hasPictureHere(key: string): boolean {
  return (scanAssets[key] ?? null) != null || italianPicture(key) != null;
}
