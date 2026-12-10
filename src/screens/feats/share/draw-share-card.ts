// The share card as a picture, on every platform (docs/architecture.md, Earned feats): `drawShareCard(fields, look, size)` resolves to the PNG's bytes and its size.
// The phone has Skia built in; the web and the desktop run it on CanvasKit, which loads once and which Skia's modules need before they run, so the drawing (card-skia.ts) is imported
// only once CanvasKit is ready, and the call rejects with the load's error when it fails. Nothing is sent anywhere: the device draws the card.
import type { ShareFields } from "../../../campaign/feats/share/fields.ts";
import type { Look, SizeName } from "../../../campaign/feats/share/layout.ts";
import { canvasKitReady } from "../../../ui/skia/skia-web.ts";
import type { SharePicture } from "./card-skia.ts";

export type { SharePicture } from "./card-skia.ts";

export async function drawShareCard(fields: ShareFields, look: Look, size: SizeName): Promise<SharePicture> {
  await canvasKitReady();
  const { drawCard } = await import("./card-skia.ts");
  return drawCard(fields, look, size);
}
