// A drawn card leaves the web build and the desktop build (the phone's is send-picture.native.ts): copied to the clipboard as an image where the browser allows it, otherwise saved as a PNG download. Nothing is
// sent anywhere; the picture goes only where the player pastes or keeps it (PRIVACY.md). `handOff` is called once the browser has taken the picture, so the one haptic follows the accepted tap.
import type { Outcome } from "./share-words";
import type { PictureFile } from "./picture-file";

type ImageClipboard = { write?: (items: unknown[]) => Promise<void> };

async function copyImage(blob: Blob): Promise<boolean> {
  const clipboard = (globalThis as { navigator?: { clipboard?: ImageClipboard } }).navigator?.clipboard;
  const Item = (globalThis as { ClipboardItem?: new (items: Record<string, Blob>) => unknown }).ClipboardItem;
  if (typeof clipboard?.write !== "function" || Item === undefined) return false;
  try {
    await clipboard.write([new Item({ "image/png": blob })]);
    return true;
  } catch {
    return false;
  }
}

function download(file: PictureFile): boolean {
  if (typeof document === "undefined") return false;
  const link = document.createElement("a");
  link.href = file.uri;
  link.download = file.name;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  return true;
}

export async function sendPicture(file: PictureFile, handOff: () => void): Promise<Outcome> {
  if (file.blob && (await copyImage(file.blob))) {
    handOff();
    return "copied";
  }
  if (download(file)) {
    handOff();
    return "saved";
  }
  return "failed";
}
