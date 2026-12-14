// The Avatars look's footprints (docs/plans/avatar-table-view.md, Decisions and The layout; docs/design-system-table.md, Spacing and the play area's rows).
// In Avatars a card with an `AvatarStats` is an avatar: its footprint is its frame's box, the same ready and exhausted (an avatar never turns), and is never
// narrower than the stat strip it shows. A hero's frame is 1.15 times an ally's. A crowded row takes these steps in order, each only when the one before is
// not enough: wrap to a second row (the play area), take the small strip, shrink to the tap floor, fold (staging and the engagement area). Heroes keep the
// full strip. Pure geometry: the Cards look's rules stay in play-area.ts and row-place.ts, and nothing here runs for it.
import type { CardInstance } from "../../rules/core/state.ts";

import { frameAspect, type AvatarKind } from "../../ui/art/avatar-frames.ts";
import { STRIP, stripPlan, type StripSize } from "../canvas/avatars/avatar-geometry.ts";
import type { ZoneEntry } from "../store/selectors.ts";
import type { CardSlot, Rect } from "./layout.ts";
import { MIN_TARGET } from "./slots.ts";
import { touch } from "../../ui/ui-scale.ts";

/** What the layout needs to know of a card to size its avatar: the frame it takes and how many stats its strip shows. */
export type AvatarFooting = { kind: AvatarKind; stats: number };

/** The footing of a card in play, or null for a card that stays a card (a cave, a region, a scenario's piece, a face-down card). */
export type AvatarOf = (card: CardInstance) => AvatarFooting | null;

/** The frame's width over the unit, which is the table's card width: a hero's is 1.15 times an ally's, and an enemy's and a location's are an ally's. */
export const FRAME_SPAN: Readonly<Record<AvatarKind, number>> = { hero: 1.15, ally: 1, enemy: 1, location: 1 };

// The widest a stat number is taken to be, in em, when the layout does not know the font: one digit and a little over.
const DIGIT_EM = 0.6;

// The unit a frame is sized from is the table's card width up to this many points (Medium's, times the UI scale): the strip's numbers and badges are drawn at fixed sizes,
// so a larger frame only enlarges the portrait, and on a tablet the crowded rows would shrink and fold the pieces to make room for it.
export const UNIT_MAX = 50;

/** The unit the frames of a table with cards `cardW` wide are sized from, at a UI scale. */
export function unitOf(cardW: number, scale: number): number {
  return Math.min(cardW, Math.round(UNIT_MAX * scale));
}

// A row's avatars shrink to this share of the unit at the least (as the play area's cards do), and never under a tap target.
const SHRINK_FLOOR = 0.7;

// The gap kept after the last hero in the play area, in gaps, so the heroes read as a group.
export const HERO_GAP = 1;

/** What one row does for all its avatars: the strip every non-hero piece takes, and the unit the frames are sized from (the card width, shrunk). */
export type StripChoice = { strip: StripSize; unit: number };

/** What a row's avatars are laid out with. `card` is the table's card, for the cards a row still holds. */
export type AvatarRow = { of: AvatarOf; choice: StripChoice; card: { w: number; h: number }; rowH: number; s: number };

/** One avatar's size in a row: its frame's box, its strip and the room it takes (the box, or the strip when that is wider). */
export type Piece = { kind: AvatarKind; box: { w: number; h: number }; strip: StripSize; width: number };

/** The width of a stat strip with `stats` one-digit numbers. */
export function stripWidth(size: StripSize, stats: number, s: number): number {
  if (stats <= 0) return 0;
  return stripPlan(size, Array.from({ length: stats }, () => DIGIT_EM * STRIP[size].number * s), s).width;
}

/** The frame's box of `kind` at `unit`: a rounded width and the height of its master's shape. */
export function frameBox(kind: AvatarKind, unit: number): { w: number; h: number } {
  const w = Math.round(unit * FRAME_SPAN[kind]);
  return { w, h: Math.round(w / frameAspect(kind)) };
}

/** One avatar at a choice: a hero always has the full strip, and no piece is narrower than its strip. */
export function pieceOf(footing: AvatarFooting, choice: StripChoice, s: number): Piece {
  const box = frameBox(footing.kind, choice.unit);
  const strip: StripSize = footing.kind === "hero" ? "full" : choice.strip;
  return { kind: footing.kind, box, strip, width: Math.max(box.w, Math.ceil(stripWidth(strip, footing.stats, s))) };
}

/** The piece a card of a row is drawn as, or null when the card stays a card. */
export function pieceIn(row: AvatarRow, card: CardInstance): Piece | null {
  const footing = row.of(card);
  return footing ? pieceOf(footing, row.choice, row.s) : null;
}

/** The room a card takes in its row and how tall it stands: its piece's, or its card's (a card still takes its sideways footprint when exhausted). */
export function measure(row: AvatarRow, card: CardInstance, turned: boolean): { w: number; h: number; piece: Piece | null } {
  const piece = pieceIn(row, card);
  if (piece) return { w: piece.width, h: piece.box.h, piece };
  return { w: turned ? row.card.h : row.card.w, h: row.card.h, piece: null };
}

/**
 * The choices a crowded row tries, in the order the plan gives: the full strip, the small strip, then the small strip with the frames shrunk a point at a time
 * down to the floor (a share of the card, and never under a 44 pt target).
 */
export function choices(unit: number, scale: number): StripChoice[] {
  const floor = Math.max(Math.round(unit * SHRINK_FLOOR), touch(scale, MIN_TARGET));
  const out: StripChoice[] = [{ strip: "full", unit }, { strip: "small", unit }];
  for (let w = unit - 1; w >= floor; w -= 1) out.push({ strip: "small", unit: w });
  return out;
}

/** The first choice whose `natural` width fits `room`, else the last (the floor), which the row then folds. */
export function chooseFor(unit: number, scale: number, natural: (choice: StripChoice) => number, room: number): StripChoice {
  const all = choices(unit, scale);
  return all.find((choice) => natural(choice) <= room + 1e-9) ?? (all[all.length - 1] as StripChoice);
}

/** The height of the tallest standard piece of each row, so that a row keeps its height whichever avatars stand in it. */
export function bandHeights(unit: number, card: { h: number }, floors: { staging: number; engaged: number; play: number }): { staging: number; engaged: number; play: number } {
  const h = (kind: AvatarKind) => frameBox(kind, unit).h;
  return {
    staging: Math.max(h("enemy"), h("location"), floors.staging),
    engaged: Math.max(h("enemy"), h("hero"), floors.engaged),
    play: Math.max(h("hero"), h("ally"), floors.play),
  };
}

/** Whether a card of these entries stays a card (it has no avatar), so its row is as tall as a card. */
export function holdsCard(entries: readonly ZoneEntry[], of: AvatarOf): boolean {
  return entries.some((entry) => of(entry.card) == null || entry.paired.some((card) => of(card) == null));
}

/** The box an avatar stands in: centred in its footprint across, in its row down. */
export function pieceRect(piece: Piece, left: number, top: number, rowH: number): Rect {
  return { x: left + (piece.width - piece.box.w) / 2, y: top + (rowH - piece.box.h) / 2, w: piece.box.w, h: piece.box.h };
}

/** An avatar's slot: the card's slot with its frame and strip, and no turn (an exhausted or unconscious avatar is drawn grey, never sideways). */
export function avatarSlot(slot: CardSlot, piece: Piece): CardSlot {
  const { unconscious, ...rest } = slot;
  return { ...rest, exhausted: false, frame: piece.kind, stripSize: piece.strip, ...(slot.exhausted || unconscious === true ? { faded: true as const } : {}) };
}
