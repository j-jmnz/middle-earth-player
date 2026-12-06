// The scan map as the build packed it, handed over by `scan-map.canvaskit.ts`, which shows the screens only the pictures that are here (here.ts). The controller reads the whole map from this
// holder: a web file cannot import the phone's `scan-map.ts` itself, since Metro serves the variant in its place.
export type PackedAsset = { moduleId: number | { uri: string }; width: number; height: number };

let packed: Readonly<Record<string, PackedAsset>> = {};

export function setPacked(map: Readonly<Record<string, PackedAsset>>): void {
  packed = map;
}

export function getPacked(): Readonly<Record<string, PackedAsset>> {
  return packed;
}

// The fan-made pictures the build's list names (files.ts, `fanAssets`): no bundle holds them, so the scan map adds them once the list is read.
let fanMade: Readonly<Record<string, PackedAsset>> = {};

export function setFanMade(map: Readonly<Record<string, PackedAsset>>): void {
  fanMade = map;
}

export function getFanMade(): Readonly<Record<string, PackedAsset>> {
  return fanMade;
}
