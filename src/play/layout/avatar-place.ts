// Where an avatar row's groups stand (docs/plans/avatar-table-view.md, The layout): the groups of the staging row and the engagement area in the
// Avatars look, with the pieces side by side where the Cards look overlaps them (a guard over its objective, the characters fighting an enemy), since
// a frame's mist is never drawn over another. Called by row-place.ts beside the Cards rules, which it leaves alone.
import { isExhausted, type CardInstance } from "../../rules/core/state.ts";

import type { ZoneEntry } from "../store/selectors.ts";
import { chooseFor, measure, type AvatarFooting, type AvatarOf, type AvatarRow } from "./avatar-rows.ts";
import type { Metrics } from "./slots.ts";

/** What a row needs to be laid out as avatars: the footing of each card, the table's card and unit, the row's height and the UI scale. */
export type AvatarSpec = { of: AvatarOf; unit: number; card: { w: number; h: number }; rowH: number; s: number };

export type { AvatarFooting, AvatarOf };

// The room one card takes: its piece's, or a card's footprint (sideways when exhausted).
const roomOf = (row: AvatarRow, card: CardInstance): number => measure(row, card, isExhausted(card)).w;

/** The left edge of each member of a group from the group's own, a half gap apart. */
export function memberOffsets(group: readonly ZoneEntry[], row: AvatarRow, m: Metrics): number[] {
  const offsets: number[] = [];
  let at = 0;
  for (const entry of group) {
    offsets.push(at);
    at += roomOf(row, entry.card) + m.gap / 2;
  }
  return offsets;
}

/** The room a group of a row takes: its members side by side, and a gap more when there is more than one. */
export function avatarGroupWidth(group: readonly ZoneEntry[], row: AvatarRow, m: Metrics): number {
  const sum = group.reduce((total, entry) => total + roomOf(row, entry.card), 0);
  return sum + (group.length - 1) * (m.gap / 2) + (group.length > 1 ? m.gap : 0);
}

/** An engaged enemy's group: the enemy, its face-up shadow cards (cards, at `shadow` wide each) and the characters fighting it side by side with the mark's room before them. */
export function avatarEngagedWidth(entry: ZoneEntry, row: AvatarRow, shadow: number, m: Metrics): number {
  const shadowsUp = entry.attached.filter((card) => card.zone === "shadow" && card.face !== "down").length;
  const paired = entry.paired.length === 0 ? 0 : m.mark + entry.paired.reduce((total, card) => total + roomOf(row, card), 0) + (entry.paired.length - 1) * (m.gap / 2);
  return roomOf(row, entry.card) + shadowsUp * (shadow + m.gap / 2) + paired;
}

/** The row's choice: the first step of the plan whose groups fit `room` a gap apart (`widths` of the groups at that choice), else the floor, which the row then folds. */
export function avatarRowFor(spec: AvatarSpec, widths: (row: AvatarRow) => number[], room: number, gap: number): AvatarRow {
  const rowAt = (choice: AvatarRow["choice"]): AvatarRow => ({ of: spec.of, choice, card: spec.card, rowH: spec.rowH, s: spec.s });
  const natural = (choice: AvatarRow["choice"]): number => {
    const list = widths(rowAt(choice));
    return list.reduce((sum, w) => sum + w, 0) + gap * Math.max(0, list.length - 1);
  };
  return rowAt(chooseFor(spec.unit, spec.s, natural, room));
}
