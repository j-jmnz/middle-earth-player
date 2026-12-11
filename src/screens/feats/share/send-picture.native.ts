// A drawn card leaves the phone through the system share sheet (expo-sharing: the PNG file in the cache, which the share sheet reads as an image). The app sends nothing: the picture goes only to the app the player
// picks in that sheet (PRIVACY.md). `handOff` is called as the sheet opens, so the one haptic follows the accepted tap and not the sheet's close, which Android does not report.
import * as Sharing from "expo-sharing";

import type { PictureFile } from "./picture-file";
import type { Outcome } from "./share-words";

export async function sendPicture(file: PictureFile, handOff: () => void): Promise<Outcome> {
  try {
    if (!(await Sharing.isAvailableAsync())) return "failed";
    handOff();
    await Sharing.shareAsync(file.uri, { mimeType: "image/png", UTI: "public.png", dialogTitle: file.name });
    return "shared";
  } catch {
    return "failed";
  }
}
