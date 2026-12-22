// The Avatars look's footprints (docs/design-system-table.md, Avatars; docs/design-system-table.md, Spacing and the play area's rows).
// In Avatars a card with an `AvatarStats` is an avatar: its footprint is its frame's box, the same ready and exhausted (an avatar never turns), and is never
// narrower than the stat strip it shows. A hero's frame is 1.41 times an ally's (its opening is about 1.15 times an ally's). A crowded row takes these steps in order, each only when the one before is
// not enough: wrap to a second row (the play area), take the small strip, shrink to the tap floor, fold (staging and the engagement area). Heroes keep the
// full strip. Pure geometry: the Cards look's rules stay in play-area.ts and row-place.ts, and nothing here runs for it.
import { isExhausted, type CardInstance } from "../../rules/core/state.ts";

import { frameAspect, type AvatarKind } from "../../ui/art/avatar-frames.ts";
import { FRAME_SPAN, markScale, STRIP, stripPlan, type StripSize } from "../canvas/avatars/avatar-geometry.ts";
import type { ZoneEntry } from "../store/selectors.ts";
import type { CardSlot, Rect, TableLayout } from "./layout.ts";
import { MIN_TARGET } from "./slots.ts";
import type { PortraitSizeOption } from "../../ui/table-settings.ts";
import { touch } from "../../ui/ui-scale.ts";

/** What the layout needs to know of a card to size its avatar: the frame it takes and how many stats its strip shows. */
export type AvatarFooting = { kind: AvatarKind; stats: number };

/** The footing of a card in play, or null for a card that stays a card (a cave, a region, a scenario's piece, a face-down card). */
export type AvatarOf = (card: CardInstance) => AvatarFooting | null;

// The widest a stat number is taken to be, in em, when the layout does not know the font: one digit and a little over. The number is drawn at the text floor where
// this is smaller (`markNumber`), and the strip then reaches a little into the gap beside its frame, so a small UI scale folds no more cards.
const DIGIT_EM = 0.6;

// The unit a frame is sized from is the table's card width, so an avatar starts from the room the Cards look gives its card (the table's card is never wider than
// 120 points at Medium, times the UI scale): the cap only stops a huge piece on a very large canvas, and the steps of a crowded row take it down from there.
export const UNIT_MAX = 120;

// What Portrait size (Settings) multiplies the starting unit by; the steps of a crowded row come after it and take the frames down to what the room allows (never under the tap floor).
export const PORTRAIT_FACTOR: Readonly<Record<PortraitSizeOption, number>> = { small: 0.85, medium: 1, large: 1.2 };

/** The unit the frames of a table with cards `cardW` wide are sized from, at a UI scale and a Portrait size factor (1 is Medium). Large may pass the card's width. */
export function unitOf(cardW: number, scale: number, factor = 1): number {
  return Math.round(Math.min(cardW, Math.round(UNIT_MAX * scale)) * factor);
}

// The gap kept after the last hero in the play area, in gaps, so the heroes read as a group.
export const HERO_GAP = 1;

/** What one row does for all its avatars: the strip every non-hero piece takes, and the unit the frames are sized from (the card width, shrunk). */
export type StripChoice = { strip: StripSize; unit: number };

/** What a row's avatars are laid out with. `card` is the table's card, for the cards a row still holds. */
export type AvatarRow = { of: AvatarOf; choice: StripChoice; card: { w: number; h: number }; rowH: number; s: number };

/** One avatar's size in a row: its frame's box, its strip and the room it takes (the box, or the strip when that is wider). */
export type Piece = { kind: AvatarKind; box: { w: number; h: number }; strip: StripSize; width: number };

/** The width of a stat strip with `stats` one-digit numbers, drawn at scale `s` (the marks' scale, `markScale`). */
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
  return { kind: footing.kind, box, strip, width: Math.max(box.w, Math.ceil(stripWidth(strip, footing.stats, markScale(choice.unit, s)))) };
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

// The most stats a strip shows (a character's, an enemy's), for the question of whether the full strip is wider than its frame.
const MOST_STATS = 3;

/** Whether the full strip is no wider than an ally's frame at `unit`: the small strip then saves no room, so a row does not take it. */
export function fullStripFits(unit: number, scale: number): boolean {
  return stripWidth("full", MOST_STATS, markScale(unit, scale)) <= unit;
}

/** What a row needs to be laid out as avatars: the footing of each card, the unit the frames are sized from, the table's card, the row's height and the UI scale. */
export type AvatarSpec = { of: AvatarOf; unit: number; card: { w: number; h: number }; rowH: number; s: number };

/** The row of `spec` at `choice`. */
export function rowAt(spec: AvatarSpec, choice: StripChoice): AvatarRow {
  return { of: spec.of, choice, card: spec.card, rowH: spec.rowH, s: spec.s };
}

/** `measure` of a card as it stands (an exhausted card that is no avatar takes its sideways footprint). */
export function measureOf(row: AvatarRow, card: CardInstance): { w: number; h: number; piece: Piece | null } {
  return measure(row, card, isExhausted(card));
}

/** The room a card takes in its row. */
export function roomOf(row: AvatarRow, card: CardInstance): number {
  return measureOf(row, card).w;
}

/**
 * The choices a crowded row tries, in the order the plan gives: the full strip, the small strip (only where the full strip is wider than the frame, so that it saves
 * room), then the frames shrunk a point at a time down to the floor, the 44 pt tap target (at the UI scale), each with the small strip where the full one is wider than the frame.
 */
export function choices(unit: number, scale: number): StripChoice[] {
  const floor = Math.min(unit, touch(scale, MIN_TARGET));
  const stripAt = (at: number): StripSize => (fullStripFits(at, scale) ? "full" : "small");
  const out: StripChoice[] = [{ strip: "full", unit }];
  if (stripAt(unit) === "small") out.push({ strip: "small", unit });
  for (let w = unit - 1; w >= floor; w -= 1) out.push({ strip: stripAt(w), unit: w });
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
  return { ...rest, exhausted: false, frame: piece.kind, stripSize: piece.strip, ...(unconscious === true ? { faded: "unconscious" as const } : slot.exhausted ? { faded: "exhausted" as const } : {}) };
}

// Portrait size keeps its order on every table: the frames with Large are never smaller than with Medium, and with Small never larger. A larger starting unit takes taller bands,
// which can leave the crowded rows less room, so the steps shrink the frames further; a table where that happens (or where a frame folds or appears) is laid out as Medium's.
export function keepsOrder(layout: TableLayout, medium: TableLayout, factor: number): boolean {
  const framed = (from: TableLayout) => new Map(from.slots.filter((slot) => slot.frame != null && slot.kind === "card").map((slot) => [`${slot.zone}:${slot.id}`, slot.w]));
  const have = framed(layout);
  const base = framed(medium);
  if (have.size !== base.size) return false;
  for (const [key, w] of base) {
    const got = have.get(key);
    if (got == null || (factor > 1 ? got < w : got > w)) return false;
  }
  return true;
}
