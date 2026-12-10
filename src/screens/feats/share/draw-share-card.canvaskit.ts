// The share card's drawer on the web and the desktop (draw-share-card.ts is the phone's, unchanged; metro.config.js serves this file in its place on the web platform only).
// Skia's modules need CanvasKit loaded before they run, so the phone's file, which holds the drawing, is imported only once CanvasKit is ready, and the call rejects with
// the load's error when it fails.
import type { ShareFields } from "../../../campaign/feats/share/fields.ts";
import type { Look, SizeName } from "../../../campaign/feats/share/layout.ts";
import { canvasKitReady } from "../../../ui/skia/skia-web.ts";
import type { SharePicture } from "./draw-share-card.ts";

export type { SharePicture } from "./draw-share-card.ts";

export async function drawShareCard(fields: ShareFields, look: Look, size: SizeName): Promise<SharePicture> {
  await canvasKitReady();
  const phone = await import("./draw-share-card.ts");
  return phone.drawShareCard(fields, look, size);
}
