// When two draws of one avatar are the same (docs/architecture.md, Performance), so a render of the canvas draws again only the avatars that changed. The avatar's
// numbers (`avatarStats`) are a new object for every game state, so they are compared by what they hold; every other field is a primitive or a reference that is
// stable while its content is (the images, the fonts, the tokens). Pure.
import type { AvatarPieceProps } from "./avatar-piece.native.tsx";

// Every field of the props: adding one is a type error here until it is listed, so the comparison cannot fall behind the drawing.
const FIELDS = Object.keys({ box: true, stats: true, image: true, name: true, frames: true, strip: true, tappable: true, picked: true, share: true, dimmed: true, beat: true, asked: true, was: true, bare: true, fonts: true, tokens: true, backs: true, t: true, s: true } satisfies Record<keyof AvatarPieceProps, true>) as (keyof AvatarPieceProps)[];

/** True when the two stat records hold the same numbers. */
export function sameStats(a: AvatarPieceProps["stats"], b: AvatarPieceProps["stats"]): boolean {
  return a === b || JSON.stringify(a) === JSON.stringify(b);
}

/** True when two avatars draw the same: the same box, the same numbers and state, the same pictures and tokens. */
export function sameAvatar(a: AvatarPieceProps, b: AvatarPieceProps): boolean {
  for (const field of FIELDS) {
    if (field === "box") {
      if (a.box.x !== b.box.x || a.box.y !== b.box.y || a.box.w !== b.box.w || a.box.h !== b.box.h) return false;
    } else if (field === "stats") {
      if (!sameStats(a.stats, b.stats)) return false;
    } else if (a[field] !== b[field]) return false;
  }
  return true;
}
