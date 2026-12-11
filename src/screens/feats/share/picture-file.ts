// Where a drawn card goes for the share step: a file in the phone's cache whose URI the system share sheet takes, or an object URL on the web and the desktop, which a link
// download or an image copy reads. The caller calls `remove` once the share sheet or the save is done. `name` is the name the player sees (the share sheet's title, the download's
// name); each phone file has a name of its own (a counter after a fixed prefix), so two draws of one feat never share a file and a late removal never deletes another draw's.
// Files a launch left behind (the app was closed with a preview open) are removed before the first one of the next launch is written.
import { Platform } from "react-native";

import type { SharePicture } from "./card-skia.ts";

// `blob` is the web's copy of the bytes, which an image copy to the clipboard needs; the phone's file is read by its uri.
export type PictureFile = { uri: string; name: string; blob: Blob | null; remove: () => void };

const PREFIX = "share-card-";
let counter = 0;
let swept = false;

/** The name of the next cache file. */
export const cacheName = (): string => `${PREFIX}${++counter}.png`;

/** Whether a cache file is one this feature wrote. */
export const isShareFile = (name: string): boolean => name.startsWith(PREFIX) && name.endsWith(".png");

// A file this feature wrote in an earlier launch goes; a folder that cannot be read leaves them for the system to clear.
function sweep(list: () => readonly object[], File: typeof import("expo-file-system").File): void {
  try {
    for (const entry of list()) if (entry instanceof File && isShareFile(entry.name)) entry.delete();
  } catch {
    // Nothing to do: the system clears its cache when the device runs low.
  }
}

export async function writePicture(picture: SharePicture, name: string): Promise<PictureFile> {
  if (Platform.OS === "web") {
    const blob = new Blob([picture.bytes as BlobPart], { type: "image/png" });
    const uri = URL.createObjectURL(blob);
    return { uri, name, blob, remove: () => URL.revokeObjectURL(uri) };
  }
  const { File, Paths } = await import("expo-file-system");
  if (!swept) {
    swept = true;
    sweep(() => Paths.cache.list(), File);
  }
  const file = new File(Paths.cache, cacheName());
  file.create({ overwrite: true });
  await file.write(picture.bytes);
  return {
    uri: file.uri,
    name,
    blob: null,
    remove: () => {
      if (file.exists) file.delete();
    },
  };
}
