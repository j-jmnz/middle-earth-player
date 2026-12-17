// The one lookup of a card's picture (docs/architecture.md, Images; the language pictures: Language pictures on every platform). Every screen and the table read a card's picture through it. A held
// picture of a language (published under `it:<key>`, `es:<key>` or `de:<key>`, images/language/session.ts) is drawn in place of the English one; a key with none gives what the reader read before: the bundled scan and
// the downloaded file, which `shownCardImage` (policy.ts) then orders with the card's remote picture and its text. A player who holds more than one language sees the first held of Italian, Spanish, German (the order
// of the Storage page): the menu language does not choose. A card's scene (`<code>.scene`) never takes a language picture. Removing a language's pictures withdraws only its entries, so the English entry is still
// there and the next lookup reads it.
import type { CachedImage } from "./store";
import { cachedImage, useCachedImage } from "./store";
import { languageKey, LANGUAGE_CODES } from "./language/files";
import type { ScanAsset } from "./scan-map";
import { scanAssets, useScan } from "./scan-map";

/** What is held for a key, as `shownCardImage` takes it: the bundled scan and the downloaded file, or a language's file alone. */
export type Held = { cached: CachedImage | null; bundled: ScanAsset | null };

// The store keys of a card's pictures in each language, or "" for a key that has none (a scene, or no card).
function languageKeysOf(key: string): [string, string, string] {
  const none = key === "" || key.endsWith(".scene");
  const [it, es, de] = LANGUAGE_CODES.map((code) => (none ? "" : languageKey(code, key)));
  return [it ?? "", es ?? "", de ?? ""];
}

/** The language picture held for a key (Italian before Spanish before German), else null. */
export function languagePicture(key: string): CachedImage | null {
  for (const held of languageKeysOf(key)) {
    const found = held === "" ? null : cachedImage(held);
    if (found) return found;
  }
  return null;
}

/**
 * What the key's picture is now, outside a render. `english` skips the language pictures: the table's fallback to side A for a side B that has
 * no picture of its own never draws side A's language picture on side B.
 */
export function pictureFor(key: string, english?: boolean): Held {
  const language = english ? null : languagePicture(key);
  if (language) return { cached: language, bundled: null };
  return { cached: cachedImage(key), bundled: scanAssets[key] ?? null };
}

/** `pictureFor` in a render: the component renders again when the key's language or English file lands or goes. */
export function usePictureFor(key: string): Held {
  const [it, es, de] = languageKeysOf(key);
  const italian = useCachedImage(it);
  const spanish = useCachedImage(es);
  const german = useCachedImage(de);
  const cached = useCachedImage(key);
  const bundled = useScan(key);
  const language = italian ?? spanish ?? german;
  return language ? { cached: language, bundled: null } : { cached, bundled };
}

/** Whether a bundled scan holds this key (a card's side B counts when it has one). It reads the scan map only: a held download is a module cache, which a render does not read. */
export function hasPictureHere(key: string): boolean {
  return (scanAssets[key] ?? null) != null;
}
