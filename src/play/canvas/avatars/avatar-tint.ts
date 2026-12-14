// What the avatar frames are tinted with (docs/design-system.md, Avatar tints; docs/plans/avatar-table-view.md, The frames and their tints):
// which master each tinted image is drawn from, its colour in the theme's tokens, and the two colour filters that make it. Pure, so a test
// can hold them; avatar-tints.native.ts draws the images.
import type { AvatarKind } from "../../../ui/art/avatar-frames.ts";
import type { TableTokens } from "../../../ui/tokens.ts";

/**
 * The tinted images a theme holds. Each kind's frame is drawn from its own master in its own tint. An objective has a tint of its own and
 * takes the ally master when it is a character, the hero master when it is an objective-hero, and the location master otherwise.
 */
export const AVATAR_TINTS = ["hero", "ally", "enemy", "location", "objectiveHero", "objectiveAlly", "objectiveLocation"] as const;
export type AvatarTint = (typeof AVATAR_TINTS)[number];

/** The master a tinted image is drawn from. */
export function masterOf(tint: AvatarTint): AvatarKind {
  switch (tint) {
    case "objectiveHero":
      return "hero";
    case "objectiveAlly":
      return "ally";
    case "objectiveLocation":
      return "location";
    default:
      return tint;
  }
}

/** The token a tinted image takes its colour from. */
export function tintColour(t: TableTokens, tint: AvatarTint): string {
  switch (tint) {
    case "hero":
      return t.avatarHero;
    case "ally":
      return t.avatarAlly;
    case "enemy":
      return t.avatarEnemy;
    case "location":
      return t.avatarLocation;
    default:
      return t.avatarObjective;
  }
}

/** Whether the brightest mist is lifted toward white: on the dark themes (Dark and Mordor), where mist is light; on Light it stays the ink of its tint. */
export function liftsMist(t: TableTokens): boolean {
  return t.depth === "dark";
}

/** The most the brightest mist is lifted toward white, as the share of white. */
export const LIFT_MAX = 0.6;
// Mist more opaque than this starts to lift; a mist at full opacity lifts by LIFT_MAX at most.
const LIFT_FROM = 0.75;
const LIFT_GAIN = 2.2;

/**
 * The colour matrix of the lift pass (Skia's 4 x 5, offsets in 0..1) over a white master: white, at the alpha that rises from none at
 * `LIFT_FROM` to `LIFT_GAIN` times the rest, drawn over the tinted image where it is already opaque (`SrcATop`), so the lifted share
 * of a pixel is `clamp((a - LIFT_FROM) * LIFT_GAIN, 0, LIFT_MAX)` of its own opacity.
 */
export function liftMatrix(): number[] {
  // [R, G, B, A, offset] for each output channel.
  return [0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, LIFT_GAIN, -LIFT_FROM * LIFT_GAIN];
}

/** The key of a theme's tinted images: the colours they are drawn in and whether they lift, so a change that moves none of them draws nothing again. */
export function tintKey(t: TableTokens): string {
  return `${liftsMist(t) ? "lift" : "ink"}|${AVATAR_TINTS.map((tint) => tintColour(t, tint)).join(",")}`;
}
