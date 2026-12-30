import type { ZoneEntry } from "../store/selectors.ts";
import type { LayoutOptions, LayoutViews } from "./layout.ts";

type Preview = NonNullable<LayoutOptions["preview"]>;

const fightersOf = (views: LayoutViews, moving: ReadonlySet<string>) => views.play.entries.filter((entry) => moving.has(entry.card.id)).map((entry) => entry.card);

// The enemy of the fight with `fighters` beside it, unless it stands in a declared fight already.
const joined = (entries: readonly ZoneEntry[], preview: Preview, fighters: ZoneEntry["paired"]): readonly ZoneEntry[] =>
  entries.map((entry) => (entry.card.id === preview.enemyId && entry.paired.length === 0 ? { ...entry, paired: fighters, fight: preview.kind } : entry));

// The views with a picked, unconfirmed fight drawn as if it were declared: the characters leave the play area and stand
// beside the enemy.
export function withPreview(views: LayoutViews, preview: Preview): LayoutViews {
  const moving = new Set(preview.ids);
  const fighters = fightersOf(views, moving);
  if (fighters.length === 0) return views;
  return { ...views, play: { ...views.play, entries: views.play.entries.filter((entry) => !moving.has(entry.card.id)) }, engaged: { ...views.engaged, entries: joined(views.engaged.entries, preview, fighters) } };
}

/** The same at the table that shows both players (halves.ts): the characters come from either half and stand beside the enemy in the half it is engaged in. */
export function withPreviewIn<T extends { views: LayoutViews }>(halves: readonly T[], preview: Preview): readonly T[] {
  const moving = new Set(preview.ids);
  const fighters = halves.flatMap((half) => fightersOf(half.views, moving));
  if (fighters.length === 0) return halves;
  return halves.map((half) => ({ ...half, views: { ...half.views, engaged: { ...half.views.engaged, entries: joined(half.views.engaged.entries, preview, fighters) } } }));
}
