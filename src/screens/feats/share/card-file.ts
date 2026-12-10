// A card drawn to a file the sheet shows and the hand-off reads (draw-share-card.ts, picture-file.ts). Module-level so the sheet's hook holds no try/catch.
import type { ShareFields } from "../../../campaign/feats/share/fields.ts";
import type { Look, SizeName } from "../../../campaign/feats/share/layout.ts";
import { drawShareCard } from "./draw-share-card";
import { writePicture, type PictureFile } from "./picture-file";
import { pictureName } from "./share-words";

/** Draws the card and writes its PNG; the caller calls `remove` on the file when it is done with it. */
export async function drawToFile(fields: ShareFields, look: Look, size: SizeName): Promise<PictureFile> {
  const picture = await drawShareCard(fields, look, size);
  return writePicture(picture, pictureName(fields, look, size));
}

/** Releases a file a draw may still be writing. */
export function release(pending: Promise<PictureFile>): void {
  pending.then(
    (file) => file.remove(),
    () => undefined,
  );
}
