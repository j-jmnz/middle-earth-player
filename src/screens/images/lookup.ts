// The one lookup of a card's picture (docs/architecture.md, Images; the language pictures: Language pictures on every platform). Every screen and the table read a card's picture through it. The Card picture language
// setting (`pictureLanguage`, src/ui/table-settings.ts) names the language: its held picture (published under `it:<key>`, `es:<key>` or `de:<key>`, images/language/session.ts) is drawn in place of the English one, and
// no other language's is. While the player has chosen none, the first held of Italian, Spanish, German is drawn. A key with no such picture gives the bundled scan and the downloaded file, which `shownCardImage`
// (policy.ts) then orders with the card's remote picture and its text. The menu language does not choose. A card's scene (`<code>.scene`) never takes a language picture. Removing a language's pictures withdraws only
// its entries, so the English entry is still there and the next lookup reads it.
import { useStore } from "zustand";

import { tableSettings, type TableSettings } from "../../ui/table-settings";
import type { CachedImage } from "./store";
import { cachedImage, useCachedImage } from "./store";
import { languageKey, LANGUAGE_CODES } from "./language/files";
import type { ScanAsset } from "./scan-map";
import { scanAssets, useScan } from "./scan-map";

/** What is held for a key, as `shownCardImage` takes it: the bundled scan and the downloaded file, or a language's file alone. */
export type Held = { cached: CachedImage | null; bundled: ScanAsset | null };

type Chosen = TableSettings["pictureLanguage"];

// The store keys of a card's pictures in each language the player's choice draws, or "" for one it does not draw and for a key that has none (a scene, or no card).
function languageKeysOf(key: string, chosen: Chosen): [string, string, string] {
  const none = key === "" || key.endsWith(".scene");
  const [it, es, de] = LANGUAGE_CODES.map((code) => (none || (chosen !== null && chosen !== code) ? "" : languageKey(code, key)));
  return [it ?? "", es ?? "", de ?? ""];
}

/** The held picture of a key in the language the player chose (with no choice made, Italian before Spanish before German), else null. */
export function languagePicture(key: string): CachedImage | null {
  for (const held of languageKeysOf(key, tableSettings.getState().settings.pictureLanguage)) {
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

/** `pictureFor` in a render: the component renders again when the key's language or English file lands or goes, or the player chooses another picture language. */
export function usePictureFor(key: string): Held {
  const chosen = useStore(tableSettings, (state) => state.settings.pictureLanguage);
  const [it, es, de] = languageKeysOf(key, chosen);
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
