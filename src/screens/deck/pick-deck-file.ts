// The deck file the player picks, on the web and the desktop: the browser's own chooser (src/ui/web/pick-file.ts), opened from the tap
// that asked for it. The phone's is pick-deck-file.native.ts. Nothing leaves the device.
import { pickFile } from "../../ui/web/pick-file";
import { DECK_FILE_ACCEPT, DECK_FILE_MAX_BYTES, type PickedDeckFile } from "./import-file";

/** The file the player picked, or null when they closed the chooser. */
export async function pickDeckFile(): Promise<PickedDeckFile | null> {
  const file = await pickFile(DECK_FILE_ACCEPT);
  if (!file) return null;
  return { name: file.name, bytes: file.size, text: file.size > DECK_FILE_MAX_BYTES ? "" : await file.text() };
}
