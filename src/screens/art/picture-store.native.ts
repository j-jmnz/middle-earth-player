// The decoded pictures of Mordor's backdrops on a phone (docs/design-system.md, Backdrops): each file is read and decoded once, on the first
// screen that draws it, and kept for every screen after, so the screens React Activity holds do not each decode a copy. At most seven files
// exist (backdrop-pictures.ts), so the cache is bounded by them; a screen reads null until its picture is ready and draws the ground alone.
import { Skia, type SkImage } from "@shopify/react-native-skia";
import { Image } from "react-native";
import { useSyncExternalStore } from "react";

const images = new Map<number, SkImage | null>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

async function load(file: number): Promise<void> {
  try {
    const uri = Image.resolveAssetSource(file)?.uri;
    images.set(file, uri ? Skia.Image.MakeImageFromEncoded(await Skia.Data.fromURI(uri)) : null);
  } catch {
    images.set(file, null);
  }
  for (const listener of [...listeners]) listener();
}

/** The picture of an asset module, or null while it loads (the first read starts the load) or when it cannot be read. */
export function usePicture(file: number | null): SkImage | null {
  return useSyncExternalStore(
    subscribe,
    () => {
      if (file === null) return null;
      if (!images.has(file)) {
        images.set(file, null);
        void load(file);
      }
      return images.get(file) ?? null;
    },
    () => null,
  );
}
