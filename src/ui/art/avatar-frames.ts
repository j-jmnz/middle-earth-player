// The four avatar frames' geometry (docs/plans/avatar-table-view.md, The frames and their tints): each master in assets/images/avatars is a
// white mist-and-band picture that a theme tint colours (src/play/canvas/avatars/avatar-tints.native.ts). Every number is a fraction of the packed master
// (its width for x and w, its height for y and h), measured from the file by `pnpm assets avatars` (scripts/build/pack-avatars.ts), which
// writes the table at the end of this file; avatar-frames.test.ts fails when a master changes and its record does not.

export const AVATAR_KINDS = ["hero", "ally", "enemy", "location"] as const;
export type AvatarKind = (typeof AVATAR_KINDS)[number];

/** The portrait's opening: its centre and size, round (a circle's box) or an arch (a round top over a flat base). */
export type FrameOpening = { shape: "round" | "arch"; cx: number; cy: number; w: number; h: number };

/** One master: its packed size in pixels, a hash of its pixels, the opening and the point the name strip hangs from (the band's lower edge). */
export type AvatarFrame = { w: number; h: number; hash: string; opening: FrameOpening; strip: { x: number; y: number } };

/** The frame of a card the master draws: its width over its height. */
export function frameAspect(kind: AvatarKind): number {
  const frame = AVATAR_FRAMES[kind];
  return frame.w / frame.h;
}

export const AVATAR_FRAMES: Readonly<Record<AvatarKind, AvatarFrame>> = {
  hero: { w: 256, h: 254, hash: "152df7110cb3e0db", opening: { shape: "round", cx: 0.508, cy: 0.516, w: 0.664, h: 0.661 }, strip: { x: 0.508, y: 0.941 } },
  ally: { w: 256, h: 231, hash: "b46c3da87110abce", opening: { shape: "round", cx: 0.514, cy: 0.513, w: 0.816, h: 0.922 }, strip: { x: 0.514, y: 0.996 } },
  enemy: { w: 256, h: 249, hash: "1cd0bc0e1a053ccd", opening: { shape: "round", cx: 0.484, cy: 0.466, w: 0.641, h: 0.659 }, strip: { x: 0.484, y: 0.795 } },
  location: { w: 256, h: 231, hash: "eb1bb30879eb59e7", opening: { shape: "arch", cx: 0.49, cy: 0.45, w: 0.613, h: 0.84 }, strip: { x: 0.49, y: 0.926 } },
};
