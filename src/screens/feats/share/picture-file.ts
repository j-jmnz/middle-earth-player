// Where a drawn card goes for the share step: a file in the phone's cache whose URI the system share sheet takes, or an object URL on the web and the desktop, which a link
// download or an image copy reads. The caller calls `remove` once the share sheet or the save is done.
import { Platform } from "react-native";

import type { SharePicture } from "./card-skia.ts";

// `blob` is the web's copy of the bytes, which an image copy to the clipboard needs; the phone's file is read by its uri.
export type PictureFile = { uri: string; name: string; blob: Blob | null; remove: () => void };

export async function writePicture(picture: SharePicture, name: string): Promise<PictureFile> {
  if (Platform.OS === "web") {
    const blob = new Blob([picture.bytes as BlobPart], { type: "image/png" });
    const uri = URL.createObjectURL(blob);
    return { uri, name, blob, remove: () => URL.revokeObjectURL(uri) };
  }
  const { File, Paths } = await import("expo-file-system");
  const file = new File(Paths.cache, name);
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
