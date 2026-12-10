// Draws one share card with Skia, off screen: loads the typefaces (once for the app) and the card's own pictures, lays the card out with the real font metrics, paints it
// into a surface and encodes the PNG. Everything made here but the typefaces is released before the call returns. Run only after Skia is ready: draw-share-card.ts waits
// for CanvasKit on the web before it imports this file.
import { ImageFormat, loadData, Skia, type SkFont, type SkImage, type SkTypeface } from "@shopify/react-native-skia";

import type { ShareFields } from "../../../campaign/feats/share/fields.ts";
import { CARD_SIZES, layoutCard, type FontRole, type Look, type Measure, type SizeName } from "../../../campaign/feats/share/layout.ts";
import { FEAT_FILES } from "../files.generated.ts";
import { badgeFileKey, groundKey } from "./badge-key.ts";
import { FONT_FILES, GROUND_FILES } from "./card-assets.ts";
import { paintOps, type PaintKit } from "./card-paint.ts";
import { glyphRun } from "./card-text.ts";

/** A drawn card: the PNG's bytes and its size in pixels. */
export type SharePicture = { bytes: Uint8Array; width: number; height: number; look: Look; size: SizeName };

const ROLES: readonly FontRole[] = ["display", "body", "bodySemi", "bodyBold"];

// The four typefaces, loaded once for the app. A load that fails is tried again by the next card.
let typefaces: Promise<Record<FontRole, SkTypeface>> | null = null;

async function loadTypefaces(): Promise<Record<FontRole, SkTypeface>> {
  const faces = await Promise.all(
    ROLES.map(async (role) => {
      const face = await loadData(FONT_FILES[role], (data) => Skia.Typeface.MakeFreeTypeFaceFromData(data));
      if (!face) throw new Error(`The share card's ${role} font did not load.`);
      return [role, face] as const;
    }),
  );
  return Object.fromEntries(faces) as Record<FontRole, SkTypeface>;
}

function typefacesOnce(): Promise<Record<FontRole, SkTypeface>> {
  typefaces ??= loadTypefaces().catch((error: unknown) => {
    typefaces = null;
    throw error;
  });
  return typefaces;
}

async function loadImage(source: number): Promise<SkImage | null> {
  return loadData(source, (data) => Skia.Image.MakeImageFromEncoded(data));
}

/** The font of a role at a size, and the Measure that reads it: one font for each (role, size) a card asks for. */
function fontsOf(faces: Record<FontRole, SkTypeface>): { font: PaintKit["font"]; measure: Measure } {
  const made = new Map<string, SkFont>();
  const font: PaintKit["font"] = (role, size) => {
    const key = `${role}:${size}`;
    let held = made.get(key);
    if (!held) {
      held = Skia.Font(faces[role], size);
      made.set(key, held);
    }
    return held;
  };
  return { font, measure: (text, role, size, spacing) => glyphRun(font(role, size), text, spacing).width };
}

/** Draws `fields` as the card of a look and size. Rejects when a font or the surface cannot be made. */
export async function drawCard(fields: ShareFields, look: Look, size: SizeName): Promise<SharePicture> {
  const faces = await typefacesOnce();
  const { font, measure } = fontsOf(faces);
  const ops = layoutCard(fields, look, size, measure);
  const { width, height } = CARD_SIZES[size];
  const [ground, badge] = await Promise.all([loadImage(GROUND_FILES[groundKey(look, size)]), loadBadge(fields)]);
  const surface = Skia.Surface.Make(width, height);
  if (!surface) {
    ground?.dispose();
    badge?.dispose();
    throw new Error("The share card's surface could not be made.");
  }
  try {
    paintOps(surface.getCanvas(), ops, { font, ground: () => ground, badge: () => badge });
    const image = surface.makeImageSnapshot();
    try {
      return { bytes: image.encodeToBytes(ImageFormat.PNG), width, height, look, size };
    } finally {
      image.dispose();
    }
  } finally {
    surface.dispose();
    ground?.dispose();
    badge?.dispose();
  }
}

async function loadBadge(fields: ShareFields): Promise<SkImage | null> {
  const key = badgeFileKey(fields.kind, fields.badge, FEAT_FILES);
  const file = key === null ? undefined : FEAT_FILES[key];
  return file === undefined ? null : loadImage(file);
}
