// Where an avatar row's groups stand (docs/plans/avatar-table-view.md, The layout): the groups of the staging row and the engagement area in the
// Avatars look, with the pieces side by side where the Cards look overlaps them (a guard over its objective, the characters fighting an enemy), since
// a frame's mist is never drawn over another. Called by row-place.ts beside the Cards rules, which it leaves alone.
import type { ZoneEntry } from "../store/selectors.ts";
import { chooseFor, rowAt, roomOf, type AvatarFooting, type AvatarOf, type AvatarRow, type AvatarSpec } from "./avatar-rows.ts";
import { faceUpShadowRoom, type Metrics } from "./slots.ts";

export type { AvatarFooting, AvatarOf, AvatarSpec };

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
  const paired = entry.paired.length === 0 ? 0 : m.mark + entry.paired.reduce((total, card) => total + roomOf(row, card), 0) + (entry.paired.length - 1) * (m.gap / 2);
  return roomOf(row, entry.card) + faceUpShadowRoom(entry, shadow, m) + paired;
}

/** The row's choice: the first step of the plan whose groups fit `room` a gap apart (`widths` of the groups at that choice), else the floor, which the row then folds. */
export function avatarRowFor(spec: AvatarSpec, widths: (row: AvatarRow) => number[], room: number, gap: number): AvatarRow {
  const natural = (choice: AvatarRow["choice"]): number => {
    const list = widths(rowAt(spec, choice));
    return list.reduce((sum, w) => sum + w, 0) + gap * Math.max(0, list.length - 1);
  };
  return rowAt(spec, chooseFor(spec.unit, spec.s, natural, room));
}
