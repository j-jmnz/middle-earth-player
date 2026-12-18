export type ScanAsset = {
  moduleId: number | { uri: string };
  width: number;
  height: number;
};

// Leave this object empty in git. scripts/build/pack-scans.ts replaces it on the release machine.
export const scanAssets: Record<string, ScanAsset> = {};

/** The bundled scan of a key in a render (images/lookup.ts); the web app's variant also renders again when the scan becomes available or not. */
export function useScan(key: string): ScanAsset | null {
  return scanAssets[key] ?? null;
}
