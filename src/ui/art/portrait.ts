// Where a card's portrait is cut from its picture, for the Avatars look (docs/plans/avatar-table-view.md, The crop). A portrait is a
// region of the printed layout (the same on every card of a type), scaled until it covers the avatar's opening and centred on a
// focus point inside the region. Pure, so a test reads it and `pnpm assets portraits` draws the same rectangle the table does.
import type { Region } from "./crop.ts";
import { PORTRAIT_OVERRIDES, type PortraitOverride } from "./portrait-focus.ts";

/** The printed layouts an avatar draws. */
export type PortraitLayout = "hero" | "ally" | "enemy" | "location" | "objective" | "ship-enemy" | "ship-objective";

/** A point of a region, as fractions of its width and height. */
export type Focus = { x: number; y: number };

/**
 * The art of each printed layout, measured on the packed pictures (bleed already cut), clear of the stat column, the title banners,
 * the text box and the gold border.
 */
export const PORTRAIT_REGIONS: Readonly<Record<PortraitLayout, Region>> = {
  // Right of the stat scroll and its roller, above the sphere badge, the name banner and the BOON tab of a boon ally.
  hero: { x: 0.3, y: 0.03, w: 0.68, h: 0.45 },
  ally: { x: 0.3, y: 0.03, w: 0.68, h: 0.45 },
  // Above the encounter-set badge that overlaps the art's lower right corner.
  enemy: { x: 0.26, y: 0.02, w: 0.72, h: 0.43 },
  location: { x: 0.21, y: 0.14, w: 0.74, h: 0.31 },
  // Under the two title banners and above the badge; no stat column, so nearly the card's width.
  objective: { x: 0.06, y: 0.2, w: 0.88, h: 0.3 },
  "ship-enemy": { x: 0.26, y: 0.02, w: 0.72, h: 0.43 },
  "ship-objective": { x: 0.22, y: 0.2, w: 0.73, h: 0.26 },
};

/** Where a face mostly is: a little above the middle of a character's region, the middle of anything else's. */
export const PORTRAIT_FOCUS: Readonly<Record<PortraitLayout, Focus>> = {
  hero: { x: 0.5, y: 0.42 },
  ally: { x: 0.5, y: 0.42 },
  enemy: { x: 0.5, y: 0.45 },
  location: { x: 0.5, y: 0.5 },
  objective: { x: 0.5, y: 0.5 },
  "ship-enemy": { x: 0.5, y: 0.5 },
  "ship-objective": { x: 0.5, y: 0.5 },
};

/** The layout of a card type (data/cards `type`), or null for a type no avatar draws. */
export function portraitLayout(type: string): PortraitLayout | null {
  return type in PORTRAIT_REGIONS ? (type as PortraitLayout) : null;
}

export type Portrait = { layout: PortraitLayout; region: Region; focus: Focus };

/** A card's region and focus: its layout's, unless `PORTRAIT_OVERRIDES` names the card. Null for a type no avatar draws. */
export function portraitOf(code: string, type: string, overrides: Readonly<Record<string, PortraitOverride>> = PORTRAIT_OVERRIDES): Portrait | null {
  const layout = portraitLayout(type);
  if (layout === null) return null;
  const override = overrides[code];
  return { layout, region: override?.region ?? PORTRAIT_REGIONS[layout], focus: override?.focus ?? PORTRAIT_FOCUS[layout] };
}

/** A rectangle of a picture, in its pixels. */
export type SourceRect = { x: number; y: number; width: number; height: number };

/**
 * The part of a `picture` (pixels) to draw in an opening of `aspect` (width over height: 1 for a square, under 1 for an arch): the
 * largest rectangle of that shape inside `region`, centred on `focus` and kept inside the region.
 */
export function portraitSource(picture: { width: number; height: number }, region: Region, focus: Focus, aspect: number): SourceRect {
  const regionWidth = region.w * picture.width;
  const regionHeight = region.h * picture.height;
  const height = Math.min(regionHeight, regionWidth / aspect);
  const width = height * aspect;
  const left = region.x * picture.width;
  const top = region.y * picture.height;
  const x = clamp(left + focus.x * regionWidth - width / 2, left, left + regionWidth - width);
  const y = clamp(top + focus.y * regionHeight - height / 2, top, top + regionHeight - height);
  return { x, y, width, height };
}

function clamp(value: number, least: number, most: number): number {
  return Math.min(most, Math.max(least, value));
}
