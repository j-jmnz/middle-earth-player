// Draws one share card with Skia, off screen: loads the typefaces (once for the app) and the card's own pictures, lays the card out with the real font metrics, paints it
// into a surface and encodes the PNG. Everything made here but the typefaces (the fonts, the pictures, the surface) is released before the call returns. Run only after Skia is ready:
// draw-share-card.canvaskit.ts waits for CanvasKit on the web before it imports this file.
import { ImageFormat, loadData, Skia, type SkFont, type SkImage, type SkSurface, type SkTypeface } from "@shopify/react-native-skia";

import { CARD_SIZES, layoutCard, type FontRole, type Look, type Measure, type Op, type ShareCard, type SizeName } from "../../../campaign/feats/share/layout.ts";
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

/** The font of a role at a size, and the Measure that reads it: one font for each (role, size) a card asks for. `dispose` releases every font made. */
export function fontsOf(faces: Record<FontRole, SkTypeface>): { font: PaintKit["font"]; measure: Measure; dispose: () => void } {
  const made = new Map<string, SkFont>();
  const font: PaintKit["font"] = (role, size) => {
    const key = `${role}:${size}`;
    let held = made.get(key);
    if (!held) {
      held = Skia.Font(faces[role], size);
      // The advances are the font's own, unhinted and in whole points, so this measure matches the glyph-advance table the bot lays out with (discord/card-render.ts): Skia's default advances are hinted and differ by several pixels over a line.
      held.setSubpixel(true);
      held.setLinearMetrics(true);
      made.set(key, held);
    }
    return held;
  };
  const dispose = () => {
    for (const held of made.values()) held.dispose();
    made.clear();
  };
  return { font, measure: (text, role, size, spacing) => glyphRun(font(role, size), text, spacing).width, dispose };
}

/** Draws `card` as the card of a look and size. Rejects when a font or the surface cannot be made. */
export async function drawCard(card: ShareCard, look: Look, size: SizeName): Promise<SharePicture> {
  const faces = await typefacesOnce();
  const { font, measure, dispose: disposeFonts } = fontsOf(faces);
  let surface: SkSurface | null = null;
  let ground: SkImage | null = null;
  let badges = new Map<string, SkImage>();
  try {
    const ops = layoutCard(card, look, size, measure);
    const { width, height } = CARD_SIZES[size];
    // A picture that loaded is released even when another one did not.
    const [groundLoad, badgeLoad] = await Promise.allSettled([loadImage(GROUND_FILES[groundKey(look, size)]), loadBadges(ops)]);
    ground = groundLoad.status === "fulfilled" ? groundLoad.value : null;
    badges = badgeLoad.status === "fulfilled" ? badgeLoad.value : badges;
    const failed = [groundLoad, badgeLoad].find((one) => one.status === "rejected");
    if (failed) throw failed.reason;
    surface = Skia.Surface.Make(width, height);
    if (!surface) throw new Error("The share card's surface could not be made.");
    paintOps(surface.getCanvas(), ops, { font, ground: () => ground, badge: (source, key) => badges.get(badgeId(source, key)) ?? null });
    const image = surface.makeImageSnapshot();
    try {
      return { bytes: image.encodeToBytes(ImageFormat.PNG), width, height, look, size };
    } finally {
      image.dispose();
    }
  } finally {
    surface?.dispose();
    ground?.dispose();
    for (const picture of badges.values()) picture.dispose();
    disposeFonts();
  }
}

const badgeId = (source: string, key: string): string => `${source}|${key}`;

/** The pictures of the badges a draw list names, each loaded once; a badge with no file is left out, and the card leaves its place empty. A picture that loaded is released when another fails. */
async function loadBadges(ops: readonly Op[]): Promise<Map<string, SkImage>> {
  const wanted = new Map<string, number>();
  for (const op of ops) {
    if (op.op !== "badge") continue;
    const key = badgeFileKey(op.source, op.badge, FEAT_FILES);
    const file = key === null ? undefined : FEAT_FILES[key];
    if (file !== undefined) wanted.set(badgeId(op.source, op.badge), file);
  }
  const loaded = await Promise.allSettled([...wanted].map(async ([id, file]) => [id, await loadImage(file)] as const));
  const held = new Map<string, SkImage>();
  for (const one of loaded) if (one.status === "fulfilled" && one.value[1]) held.set(one.value[0], one.value[1]);
  const failed = loaded.find((one) => one.status === "rejected");
  if (failed) {
    for (const picture of held.values()) picture.dispose();
    throw failed.reason;
  }
  return held;
}
