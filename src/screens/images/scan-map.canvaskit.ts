// The scan map on the web and the desktop (scan-map.ts is the phone's, filled by the packs; metro.config.js serves this file in its place on the web platform only, and it imports the phone's
// by its own name). The desktop's export and the browser dev build get the map as packed. The web app's build gets the same map seen through `isHere` (web/here.ts): a picture that is not on the
// device and cannot be fetched (offline, or its last load failed) is not in the map, so every screen and the table draw that card as its text, as they draw a card with no picture. Each lookup of
// a missing key is remembered, so the table is told when the picture arrives (web/here.ts, `noteAbsent`). The whole map goes to the picture queue through web/packed.ts, and the fan-made pictures the list names (no bundle holds them) join it from there.
import { webAppBuild } from "../nav/webapp";
import { isHere, noteAbsent } from "./web/here";
import { getFanMade, setPacked } from "./web/packed";
import { scanAssets as packed, useScan as phoneUseScan, type ScanAsset } from "./scan-map.ts";
import { useHere } from "./web/here-hooks";

export type { ScanAsset };

const seen: Record<string, ScanAsset> = new Proxy(packed, {
  get(target, key, receiver) {
    if (typeof key !== "string") return Reflect.get(target, key, receiver) as unknown;
    // A fan-made picture has no bundle entry: the list's own (web/files.ts) stands in for it, shown or drawn as text like any other.
    const asset = target[key] ?? getFanMade()[key];
    if (!asset || isHere(key)) return asset;
    noteAbsent(key);
    return undefined;
  },
});

if (webAppBuild()) setPacked(packed);

export const scanAssets: Record<string, ScanAsset> = webAppBuild() ? seen : packed;

function useScanHere(key: string): ScanAsset | null {
  useHere(key);
  return scanAssets[key] ?? null;
}

export const useScan: typeof phoneUseScan = webAppBuild() ? useScanHere : phoneUseScan;
