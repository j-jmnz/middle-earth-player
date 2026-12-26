// Where each part of an avatar stands inside its frame box, in points (docs/design-system-table.md, Avatars). Pure, so a test holds the
// numbers and the Skia file (avatar-piece.native.tsx) only draws them. Every size is Medium's times `s`, the UI scale; the frame box comes
// from the layout and has the aspect of its master (`frameAspect`), so each part is a fraction of the box or a size in points.
import { AVATAR_FRAMES, type AvatarKind } from "../../../ui/art/avatar-frames.ts";
import { PORTRAIT_FOCUS, PORTRAIT_REGIONS, portraitSource, type Focus, type SourceRect } from "../../../ui/art/portrait.ts";
import type { Region } from "../../../ui/art/crop.ts";
import type { Rect } from "../../layout/layout.ts";

/** The stat strip's two sizes (docs/design-system-table.md, Avatars), in points at Medium. */
export type StripSize = "full" | "small";
export const STRIP = {
  full: { height: 14, number: 9.5, icon: 8.5, gap: 4, pad: 5, inner: 1.5 },
  small: { height: 14, number: 8.5, icon: 7.5, gap: 2, pad: 3, inner: 1 },
} as const;

/** The frame's width over the unit, which is the table's card width: a hero's is 1.41 times an ally's, so that its opening is about 1.15 times an ally's (0.664 of its box against 0.816), and an enemy's and a location's are an ally's. */
export const FRAME_SPAN: Readonly<Record<AvatarKind, number>> = { hero: 1.41, ally: 1, enemy: 1, location: 1 };

// The frame unit at which the marks (strip, badges, diamonds) start to grow with the frame, in points at Medium, and the most they grow: a phone's frames keep the 14 pt strip,
// and a desktop's larger frames take a strip in proportion (at most 1.6 times).
const MARK_UNIT = 84;
const MARK_GROW = 1.6;

/** The scale the marks of a frame of this unit (`box.w` over `FRAME_SPAN[kind]`) are drawn at: the UI scale, grown with the unit once it passes a phone's. Never under `s`. */
export function markScale(unit: number, s: number): number {
  return s * Math.min(MARK_GROW, Math.max(1, unit / (MARK_UNIT * s)));
}

/** The size of a badge pill and its parts. */
export const BADGE = { height: 14, number: 9, icon: 8, token: 11, inner: 1.5, padLeft: 2, padRight: 3, sphere: 14, sphereIcon: 9.5 } as const;

/** The portrait reaches this share of the opening's width under the frame, so that no seam shows: the ally's band is thin, so it takes less. */
export function bleedOf(kind: AvatarKind): number {
  return kind === "ally" ? 0.012 : 0.03;
}

/** The opening of a frame in a box, and the portrait box (the opening grown by the bleed). */
export function openingOf(kind: AvatarKind, box: Rect): Rect {
  const o = AVATAR_FRAMES[kind].opening;
  return { x: box.x + (o.cx - o.w / 2) * box.w, y: box.y + (o.cy - o.h / 2) * box.h, w: o.w * box.w, h: o.h * box.h };
}

export function artBoxOf(kind: AvatarKind, box: Rect): Rect {
  const o = openingOf(kind, box);
  const b = bleedOf(kind) * o.w;
  return { x: o.x - b, y: o.y - b, w: o.w + 2 * b, h: o.h + 2 * b };
}

/** Where the picture is drawn so that the portrait's crop fills `art`: the whole picture, at the crop's scale. */
export function portraitPlacement(art: Rect, picture: { width: number; height: number }, region: Region, focus: Focus): Rect {
  const source: SourceRect = portraitSource(picture, region, focus, art.w / art.h);
  const scale = art.w / source.width;
  return { x: art.x - source.x * scale, y: art.y - source.y * scale, w: picture.width * scale, h: picture.height * scale };
}

// The printed pictures are packed at this size (assets/scans), so the table decodes a portrait's picture from it.
const NOMINAL = { width: 853, height: 1200 };

/** The box a portrait's picture is decoded in (`pictureBoxes`) for a frame box `frame` wide: the whole picture at the crop's scale. */
export function avatarPictureBox(kind: AvatarKind, frame: { w: number; h: number }, region: Region, focus: Focus): { w: number; h: number } {
  const art = artBoxOf(kind, { x: 0, y: 0, w: frame.w, h: frame.h });
  const placed = portraitPlacement(art, NOMINAL, region, focus);
  return { w: placed.w, h: placed.h };
}

/** The region of an attachment's picture its disc shows, and where its focus is: the art band an objective's layout has. */
export const DISC_REGION: Region = PORTRAIT_REGIONS.objective;
export const DISC_FOCUS: Focus = PORTRAIT_FOCUS.objective;

/** The box an attachment's picture is decoded in for a disc `d` wide: the whole picture at the crop's scale. */
export function discPictureBox(d: number): { w: number; h: number } {
  const placed = portraitPlacement({ x: 0, y: 0, w: d, h: d }, NOMINAL, DISC_REGION, DISC_FOCUS);
  return { w: placed.w, h: placed.h };
}

/** The point the strip is centred on: the master's strip anchor. */
export function stripCentre(kind: AvatarKind, box: Rect): { x: number; y: number } {
  const a = AVATAR_FRAMES[kind].strip;
  return { x: box.x + a.x * box.w, y: box.y + a.y * box.h };
}

/** One cell of the strip: its icon's left edge and its number's left edge, from the pill's left edge. */
export type StripCell = { icon: number; text: number };
export type StripPlan = { width: number; height: number; cells: StripCell[] };

/** The strip's cells from the widths of its numbers, left to right, in points at scale `s`. */
export function stripPlan(size: StripSize, widths: readonly number[], s: number): StripPlan {
  const m = STRIP[size];
  const cells: StripCell[] = [];
  let x = m.pad * s;
  widths.forEach((w, i) => {
    if (i > 0) x += m.gap * s;
    const icon = x;
    const text = x + (m.icon + m.inner) * s;
    cells.push({ icon, text });
    x = text + w;
  });
  return { width: x + m.pad * s, height: m.height * s, cells };
}

/** The width of a badge pill holding an icon of `iconSize` and a number `textWidth` wide. */
export function badgeWidth(iconSize: number, textWidth: number, s: number): number {
  return (BADGE.padLeft + iconSize + BADGE.inner) * s + textWidth + BADGE.padRight * s;
}

/**
 * Where the badges stand, from the portrait box (docs/design-system-table.md, Avatars): each is anchored to a point of the opening's circle, so that it touches the
 * frame's band, not the box's empty corner. The sphere is at the circle's upper left, the hit points at its upper right and the foot badge at its left, a little under the middle (clear of the strip). An arch's
 * top is a half circle on its width; its foot badge keeps the box's lower left corner. Each value is a pill's top left corner.
 */
export function badgeSpots(art: Rect, s: number, shape: "round" | "arch" = "round", strip?: Rect) {
  const at = (degrees: number) => circlePoint(art, shape, degrees);
  const sphere = at(135);
  const hitPoints = at(45);
  // The foot badge starts a little under the circle's middle and climbs until it is clear of the strip (an enemy's strip hangs higher than the others').
  const footAt = (degrees: number) => {
    const point = at(degrees);
    return { x: point.x - 12 * s, y: point.y - (BADGE.height / 2) * s };
  };
  const clearOfStrip = (spot: { x: number; y: number }) => !strip || spot.y + BADGE.height * s <= strip.y + 0.01 || spot.x + 26 * s <= strip.x || spot.x >= strip.x + strip.w;
  let degrees = 200;
  while (degrees > 150 && !clearOfStrip(footAt(degrees))) degrees -= 2;
  const foot = shape === "arch" ? { x: art.x + 3 * s - 12 * s, y: art.y + art.h - 17 * s - (BADGE.height / 2) * s } : footAt(degrees);
  return {
    sphere: { x: sphere.x - (BADGE.sphere / 2) * s, y: sphere.y - (BADGE.sphere / 2) * s },
    hitPoints: { x: hitPoints.x - 9 * s, y: hitPoints.y - (BADGE.height / 2) * s },
    foot,
  };
}

/**
 * Where a portrait's small word badges stand ("1 held", "Engaged"): centred at the top of the portrait, above the line of the hit points badge, one under the other. Lower down they would cover the foot badge,
 * the attachment diamonds or their "+n". `widths` are the pills' widths; each value is a pill's top left corner.
 */
export function wordSpots(art: Rect, widths: readonly number[], s: number, shape: "round" | "arch"): { x: number; y: number }[] {
  const step = (BADGE.height + 1) * s;
  const under = badgeSpots(art, s, shape).hitPoints.y;
  return widths.map((width, index) => ({ x: art.x + (art.w - width) / 2, y: under - (widths.length - index) * step }));
}

// The point of the opening's circle at an angle (degrees from the right, counter-clockwise): the whole box's ellipse for a round opening, the half circle on an arch's width for its top.
function circlePoint(art: Rect, shape: "round" | "arch", degrees: number): { x: number; y: number } {
  const rx = art.w / 2;
  const ry = shape === "arch" ? art.w / 2 : art.h / 2;
  const cx = art.x + rx;
  const cy = art.y + ry;
  const a = (degrees * Math.PI) / 180;
  return { x: cx + rx * Math.cos(a), y: cy - ry * Math.sin(a) };
}

/** The most attachment diamonds an avatar shows before "+n". */
export const DIAMONDS_SHOWN = 3;
// A diamond is a square of 12 turned 45 degrees, drawn at 0.86 (avatar-marks.native.tsx): its reach from its centre, and the clear gap kept from a badge or the strip.
const DIAMOND_REACH = 12 * 0.86 * Math.SQRT1_2;
const DIAMOND_GAP = 0.5;
// Neighbouring diamonds stand this far apart along the frame's arc (their corners nest a little).
const DIAMOND_PITCH = 12;

/** The room the hit points badge takes where `badgeSpots` puts it, for a number `textWidth` wide. */
export function hitPointsRoom(art: Rect, textWidth: number, s: number, shape: "round" | "arch" = "round"): Rect {
  const spot = badgeSpots(art, s, shape);
  return { x: spot.hitPoints.x, y: spot.hitPoints.y, w: badgeWidth(BADGE.icon, textWidth, s), h: BADGE.height * s };
}

/** The room the stat strip takes, centred on `at`, for numbers `widths` wide. */
export function stripRoom(at: { x: number; y: number }, size: StripSize, widths: readonly number[], s: number): Rect {
  const plan = stripPlan(size, widths, s);
  return { x: at.x - plan.width / 2, y: at.y - plan.height / 2, w: plan.width, h: plan.height };
}

// Whether a diamond centred on (x, y) reaches `room`, or comes within the gap of it.
function reaches(x: number, y: number, room: Rect, s: number): boolean {
  const reach = (DIAMOND_REACH + DIAMOND_GAP) * s;
  const nearX = Math.max(room.x, Math.min(x, room.x + room.w));
  const nearY = Math.max(room.y, Math.min(y, room.y + room.h));
  return (x - nearX) ** 2 + (y - nearY) ** 2 < reach * reach;
}

/** Where the attachment diamonds stand and how many are not shown. */
export type DiamondPlan = { spots: { x: number; y: number }[]; more: number; moreAt: { x: number; y: number } };

/**
 * The attachment diamonds, from the lower right of the portrait box going up its arc: the first one just clear of `avoid` (the strip), each next one a pitch further
 * up, and no more than three or than stand clear of every room in `avoid` (the hit points badge, the strip). What does not fit is counted in `more`, whose "+n" stands past the last diamond.
 */
export function diamondPlan(art: Rect, count: number, avoid: readonly Rect[], s: number): DiamondPlan {
  const cx = art.x + art.w / 2;
  const cy = art.y + art.h / 2;
  const radius = art.w / 2 + 1 * s;
  const at = (angle: number) => ({ x: cx + radius * Math.cos(angle), y: cy - radius * Math.sin(angle) });
  const clear = (angle: number) => {
    const spot = at(angle);
    return avoid.every((room) => !reaches(spot.x, spot.y, room, s));
  };
  // The first diamond sits as low as the strip allows; the pitch is a chord of the arc.
  let first = (-35 * Math.PI) / 180;
  while (first < 0 && !clear(first)) first += (2 * Math.PI) / 180;
  const step = 2 * Math.asin(Math.min(1, (DIAMOND_PITCH * s) / (2 * radius)));
  const spots: { x: number; y: number }[] = [];
  for (let i = 0; i < Math.min(count, DIAMONDS_SHOWN); i += 1) {
    const angle = first + i * step;
    if (!clear(angle)) break;
    spots.push(at(angle));
  }
  const last = spots[spots.length - 1] ?? at(first);
  return { spots, more: count - spots.length, moreAt: { x: last.x + (spots.length > 0 ? 9 : 0) * s, y: last.y } };
}

/** Where the shadow cards' disc stands: on the opening's circle at its left, above the foot badge `foot` (its top left corner) when there is one (an enemy in staging). Its centre and radius. */
export function shadowDisc(art: Rect, foot: { x: number; y: number } | null, s: number, shape: "round" | "arch" = "round"): { x: number; y: number; r: number } {
  const r = 7 * s;
  if (foot) return { x: foot.x + 9 * s, y: foot.y - r - 1 * s, r };
  const at = circlePoint(art, shape, 200);
  return { x: at.x, y: at.y, r };
}

/** The glow's ellipse: the frame's box grown to stand clear of the mist, and of the portrait box. */
export function glowOf(box: Rect, art: Rect, s: number): { cx: number; cy: number; rx: number; ry: number } {
  const left = Math.min(art.x - 9 * s, box.x - 5 * s);
  const top = Math.min(art.y - 9 * s, box.y - 5 * s);
  const right = Math.max(art.x + art.w + 9 * s, box.x + box.w + 5 * s);
  const bottom = Math.max(art.y + art.h + 9 * s, box.y + box.h + 5 * s);
  return { cx: (left + right) / 2, cy: (top + bottom) / 2, rx: (right - left) / 2, ry: (bottom - top) / 2 };
}

/** The colour matrix (Skia's 4 x 5) that keeps `keep` of a colour's saturation, times `brightness`, times `alpha` on the alpha channel. */
export function greyMatrix(keep: number, brightness: number, alpha: number): number[] {
  const [lr, lg, lb] = [0.2126, 0.7152, 0.0722];
  const row = (own: 0 | 1 | 2) => {
    const r = [lr * (1 - keep), lg * (1 - keep), lb * (1 - keep)];
    r[own] = (r[own] ?? 0) + keep;
    return [...r.map((v) => v * brightness), 0, 0];
  };
  return [...row(0), ...row(1), ...row(2), 0, 0, 0, alpha, 0];
}

/** How the portrait and the frame look in a faded state (exhausted or unconscious): the portrait greyscale and dim, the frame nearly colourless. */
export const PORTRAIT_FADED = greyMatrix(0, 0.62, 1);
export const FRAME_FADED = greyMatrix(0.25, 0.72, 0.85);
/** What the strip, badges and diamonds do in a faded state. */
export const MARKS_FADED = 0.7;

/** The opacity of the strip, badges and diamonds: a step down in a faded state, the same step a card's marks take under the veil of a pick. */
export function marksOpacity(faded: boolean, dimmed: boolean): number {
  if (dimmed) return 0.55;
  return faded ? MARKS_FADED : 1;
}

/** How an avatar is drawn: upright and in colour, grey (exhausted), or grey and upside down (unconscious). */
export type AvatarLook = "ready" | "exhausted" | "unconscious";

/** The look the numbers of an avatar give. */
export function lookOf(stats: { exhausted: boolean; unconscious: boolean }): AvatarLook {
  return stats.unconscious ? "unconscious" : stats.exhausted ? "exhausted" : "ready";
}

/** The look at a turn of a card's motion: a half turn is unconscious, a quarter turn exhausted, anything else (a hand card's slight fan) ready. */
export function lookAtTurn(rot: number): AvatarLook {
  return Math.abs(rot - Math.PI) < 0.2 ? "unconscious" : Math.abs(rot - Math.PI / 2) < 0.2 ? "exhausted" : "ready";
}
