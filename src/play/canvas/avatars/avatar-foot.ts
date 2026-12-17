// The foot badge of an avatar (docs/design-system-table.md, Avatars): the one number under the portrait's left edge, and what it shows while a
// payment takes resources from the hero. Pure, so a test can hold it; avatar-marks.native.tsx draws it.
import type { AvatarStats } from "../../cards/avatar/avatar-stats.ts";
import type { TableHighlight } from "../table-canvas-types.ts";

/** The share a pick gives a card: resources paid from it, or archery damage put on it. */
export type PickShare = TableHighlight["share"];

/**
 * The foot badge: a hero's resources, else an enemy's engagement cost, else a location's progress. `was` is the pool before a payment
 * the open moment has picked this hero for: the badge then shows what is left (`text`), with `was` struck through before it.
 */
export type Foot = { token: "resource" | "engagementCost" | "progress"; text: string; was: string | null };

export function footOf(stats: AvatarStats, picked: number, share: PickShare): Foot | null {
  if (stats.resources !== null) {
    const paying = share === "pay" && picked > 0;
    return { token: "resource", text: String(paying ? Math.max(0, stats.resources - picked) : stats.resources), was: paying ? String(stats.resources) : null };
  }
  if (stats.engagementCost) return { token: "engagementCost", text: String(stats.engagementCost.current), was: null };
  if (stats.progress !== null) return { token: "progress", text: stats.questPointsTotal != null ? `${stats.progress}/${stats.questPointsTotal}` : String(stats.progress), was: null };
  return null;
}
