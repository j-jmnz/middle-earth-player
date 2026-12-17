// The avatar frames in the theme's tints, drawn once and kept (docs/design-system.md, Avatar tints). Each master (assets/images/avatars) is
// white mist with its opacity from the picture; here it is drawn into a small surface in its token's colour, and on the dark themes a second
// pass lifts the brightest mist toward white (avatar-tint.ts). The images are made when the masters have loaded and again only when the
// theme's tints change, never in a frame, and shared with the web canvas, where the same Skia calls run on CanvasKit. An image that a
// change replaced is disposed only after the state without it has been committed, so the canvas never draws a released image
// (.claude/rules/code-standards.md, Rendering the table and screens).
import { BlendMode, Skia, type SkImage } from "@shopify/react-native-skia";
import { useEffect, useEffectEvent, useState } from "react";

import { AVATAR_FILES } from "../../../ui/art/avatar-files.ts";
import type { AvatarKind } from "../../../ui/art/avatar-frames.ts";
import type { TableTokens } from "../../../ui/tokens.ts";
import { AVATAR_TINTS, liftMatrix, liftsMist, masterOf, tintColour, tintKey, type AvatarTint } from "./avatar-tint.ts";
import { useSharedImage } from "../table-assets.native.ts";

/** A theme's tinted frames, by what they are drawn for (avatar-tint.ts, `AVATAR_TINTS`). */
export type AvatarImages = { readonly [Tint in AvatarTint]: SkImage };

/** One master drawn white-on-alpha into a surface the size of the file, in `colour` (and lifted toward white where it is brightest, if `lift`). */
function tinted(master: SkImage, colour: string, lift: boolean): SkImage | null {
  const [w, h] = [master.width(), master.height()];
  const surface = Skia.Surface.MakeOffscreen(w, h) ?? Skia.Surface.Make(w, h);
  if (!surface) return null;
  const canvas = surface.getCanvas();
  const base = Skia.Paint();
  base.setColorFilter(Skia.ColorFilter.MakeBlend(Skia.Color(colour), BlendMode.SrcIn));
  canvas.drawImage(master, 0, 0, base);
  if (lift) {
    const pass = Skia.Paint();
    pass.setColorFilter(Skia.ColorFilter.MakeMatrix(liftMatrix()));
    pass.setBlendMode(BlendMode.SrcATop);
    canvas.drawImage(master, 0, 0, pass);
  }
  surface.flush();
  // The canvas draws on another thread than the one that made the surface: the image is read back, then the surface is released.
  const image = surface.makeImageSnapshot().makeNonTextureImage();
  surface.dispose();
  return image;
}

/** The seven tinted images of `colours` from `masters`, or null when any could not be made (none is kept then). */
function tintedSet(masters: Readonly<Record<AvatarKind, SkImage>>, t: TableTokens): AvatarImages | null {
  const made: Partial<Record<AvatarTint, SkImage>> = {};
  const lift = liftsMist(t);
  for (const tint of AVATAR_TINTS) {
    const image = tinted(masters[masterOf(tint)], tintColour(t, tint), lift);
    if (!image) {
      for (const done of Object.values(made)) done.dispose();
      return null;
    }
    made[tint] = image;
  }
  return made as AvatarImages;
}

// How long a hidden table keeps its frames before it releases them (an Activity-hidden screen shows again without a blank commit; a screen that is gone frees them).
const HIDDEN_MS = 60_000;

/**
 * The tinted set a hook holds and the images waiting to be released. Plain state outside React, like the table's `Pictures`: `make` draws a
 * set and announces it, the images it replaces wait in `retired` until `disposeRetired` runs after the new set is committed.
 */
class Tinter {
  private held: { key: string; images: AvatarImages } | null = null;
  private retired: SkImage[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly announce: (images: AvatarImages | null) => void;

  constructor(announce: (images: AvatarImages | null) => void) {
    this.announce = announce;
  }

  /** Draws the set for `t` unless the one held is already in its tints. */
  make(masters: Readonly<Record<AvatarKind, SkImage>>, t: TableTokens): void {
    const key = tintKey(t);
    if (this.held?.key === key) return;
    const images = tintedSet(masters, t);
    if (!images) return;
    if (this.held) this.retired.push(...Object.values(this.held.images));
    this.held = { key, images };
    this.announce(images);
  }

  /** Disposes the images the canvas has stopped drawing: called once the state without them is committed. */
  disposeRetired(): void {
    const done = this.retired;
    this.retired = [];
    for (const image of done) image.dispose();
  }

  /** The screen is hidden or gone: the set stays for `HIDDEN_MS`, so a screen shown again draws its avatars in its first frame; after that it is released as `close` does. */
  hide(): void {
    this.show();
    this.timer = setTimeout(() => {
      this.timer = null;
      this.close();
    }, HIDDEN_MS);
  }

  /** The screen is shown: a set waiting to be released is kept. */
  show(): void {
    if (this.timer != null) clearTimeout(this.timer);
    this.timer = null;
  }

  /** Announces no set, then releases everything: a state set from the announcements never holds a disposed image. */
  close(): void {
    this.announce(null);
    if (this.held) this.retired.push(...Object.values(this.held.images));
    this.held = null;
    this.disposeRetired();
  }
}

/**
 * The avatar frames tinted for the theme of `t`, or null until the four masters have loaded and been drawn. The set changes only when the
 * theme's tints do (`tintKey`); the canvas draws `images.hero` and the rest as it draws any image, with no filter, and so costs a frame nothing.
 */
export function useAvatarImages(t: TableTokens): AvatarImages | null {
  const hero = useSharedImage(AVATAR_FILES.hero);
  const ally = useSharedImage(AVATAR_FILES.ally);
  const enemy = useSharedImage(AVATAR_FILES.enemy);
  const location = useSharedImage(AVATAR_FILES.location);
  const [images, setImages] = useState<AvatarImages | null>(null);
  const [tinter] = useState(() => new Tinter((next) => setImages(next)));
  const key = tintKey(t);
  const ready = hero !== null && ally !== null && enemy !== null && location !== null;

  // Disposes what the last set replaced once the canvas has the new one.
  useEffect(() => {
    tinter.disposeRetired();
  }, [images, tinter]);

  // Draws the set when the masters are in and the tints change; it reads the latest tokens and masters.
  const draw = useEffectEvent(() => {
    if (hero && ally && enemy && location) tinter.make({ hero, ally, enemy, location }, t);
  });
  useEffect(() => {
    if (ready) draw();
  }, [ready, key]);

  // A screen hidden by Activity runs the cleanup too, and runs the effect again on show: the set is kept meanwhile (so the first frame after a show draws every avatar)
  // and released a minute after the last hide, announcing no set before it disposes the images.
  useEffect(() => {
    tinter.show();
    return () => tinter.hide();
  }, [tinter]);

  return images;
}
