// The share card as a picture (docs/architecture.md, Earned feats): `drawShareCard(fields, look, size)` resolves to the PNG's bytes and its size. The phone has Skia built in, so this file
// draws at once. The web and the desktop run Skia on CanvasKit, which loads first: draw-share-card.canvaskit.ts serves in this file's place there. Nothing is sent anywhere: the device draws the card.
import type { ShareFields } from "../../../campaign/feats/share/fields.ts";
import type { Look, SizeName } from "../../../campaign/feats/share/layout.ts";
import { drawCard, type SharePicture } from "./card-skia.ts";

export type { SharePicture } from "./card-skia.ts";

export async function drawShareCard(fields: ShareFields, look: Look, size: SizeName): Promise<SharePicture> {
  return drawCard(fields, look, size);
}
