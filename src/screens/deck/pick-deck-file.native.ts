// The deck file the player picks, on a phone or tablet: the system's document chooser, copied into the cache, read and deleted. Any type: a
// provider (Files, Drive, a USB folder) gives an .o8d no type the chooser could filter on. Nothing leaves the device.
import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";

import { DECK_FILE_MAX_BYTES, type PickedDeckFile } from "./import-file";

/** The file the player picked, or null when they closed the chooser. */
export async function pickDeckFile(): Promise<PickedDeckFile | null> {
  const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, multiple: false });
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return null;
  const copy = new File(asset.uri);
  try {
    const bytes = asset.size ?? copy.size;
    return { name: asset.name, bytes, text: bytes > DECK_FILE_MAX_BYTES ? "" : await copy.text() };
  } finally {
    if (copy.exists) copy.delete();
  }
}
