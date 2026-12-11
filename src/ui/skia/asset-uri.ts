// The address of a bundled asset module, read the way the web shims read it (skia/web-shims.ts): expo-asset knows it before CanvasKit has loaded and
// installed `Image.resolveAssetSource`, which react-native-web does not have, so a screen that draws a bundled picture with CSS calls this.
import { Asset } from "expo-asset";

/** The URI of an asset module (the number `require` gives), or null when it has none. */
export function assetUri(module: number): string | null {
  return Asset.fromModule(module).uri || null;
}
