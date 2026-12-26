import type { LayoutOptions, LayoutViews } from "./layout.ts";

// The views with a picked, unconfirmed fight drawn as if it were declared: the characters leave the play area and stand
// beside the enemy.
export function withPreview(views: LayoutViews, preview: NonNullable<LayoutOptions["preview"]>): LayoutViews {
  const moving = new Set(preview.ids);
  const fighters = views.play.entries.filter((entry) => moving.has(entry.card.id)).map((entry) => entry.card);
  if (fighters.length === 0) return views;
  const engaged = views.engaged.entries.map((entry) => (entry.card.id === preview.enemyId && entry.paired.length === 0 ? { ...entry, paired: fighters, fight: preview.kind } : entry));
  return { ...views, play: { ...views.play, entries: views.play.entries.filter((entry) => !moving.has(entry.card.id)) }, engaged: { ...views.engaged, entries: engaged } };
}
