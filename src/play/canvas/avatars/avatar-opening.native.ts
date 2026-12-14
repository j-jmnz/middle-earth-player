// The shape a portrait is clipped to: the frame's opening, round or an arch (a round top over a flat base with small feet). One path per
// shape and size, built once at the origin and drawn under a translate; the cache is cleared when it grows past a few dozen sizes.
import { Skia, type SkPath } from "@shopify/react-native-skia";

import type { FrameOpening } from "../../../ui/art/avatar-frames.ts";

const OPENINGS = new Map<string, SkPath>();
const CAP = 64;
// How much of an arch's height its round top takes, and the radius of its base corners as a share of its width.
const ARCH_TOP = 0.46;
const ARCH_FOOT = 0.04;

function built(shape: FrameOpening["shape"], w: number, h: number): SkPath {
  const builder = Skia.PathBuilder.Make();
  if (shape === "round") return builder.addOval(Skia.XYWHRect(0, 0, w, h)).build();
  const top = h * ARCH_TOP;
  const foot = w * ARCH_FOOT;
  return builder
    .arcToOval(Skia.XYWHRect(0, 0, w, 2 * top), 180, 180, true)
    .lineTo(w, h - foot)
    .quadTo(w, h, w - foot, h)
    .lineTo(foot, h)
    .quadTo(0, h, 0, h - foot)
    .close()
    .build();
}

/** The opening's path for a box `w` by `h` points, with its corner at the origin. */
export function openingPath(shape: FrameOpening["shape"], w: number, h: number): SkPath {
  const key = `${shape}|${Math.round(w * 10)}|${Math.round(h * 10)}`;
  const held = OPENINGS.get(key);
  if (held) return held;
  if (OPENINGS.size >= CAP) OPENINGS.clear();
  const made = built(shape, w, h);
  OPENINGS.set(key, made);
  return made;
}
