// The Avatars look as the layout takes it (docs/design-system-table.md, Avatars): undefined in the Cards look, else the footing of each card that is an
// avatar. Read from the table's settings and, only in Avatars, the game: the Cards look subscribes to nothing it did not before.
import { useMemo } from "react";
import { useStore } from "zustand";

import { PORTRAIT_FACTOR, type AvatarOf } from "../../layout/avatar-rows.ts";
import type { TableStore } from "../../store/store.ts";
import { tableSettings } from "../../../ui/table-settings.ts";
import type { AvatarStats } from "../../cards/avatar/avatar-stats.ts";
import type { ScenarioState } from "../../../rules/core/state.ts";
import { masterOf } from "./avatar-tint.ts";

/** The footing of a card from its stats: the master its frame is drawn from and how many numbers its strip shows. */
export function footingOf(stats: AvatarStats | null): ReturnType<AvatarOf> {
  return stats ? { kind: masterOf(stats.master), stats: stats.stats.length } : null;
}

/** Whether the table is drawn as avatars. */
export function useAvatarsOn(): boolean {
  return useStore(tableSettings, (state) => state.settings.tableLook === "avatars");
}

/** The factor of the Portrait size (avatar-rows.ts, PORTRAIT_FACTOR) for the layout's `portraitFactor`; 1 outside Portraits, where the setting is not read. */
export function usePortraitFactor(): number {
  const size = useStore(tableSettings, (state) => (state.settings.tableLook === "avatars" ? state.settings.portraitSize : "medium"));
  return PORTRAIT_FACTOR[size];
}

/** The layout's `avatars` option: absent in the Cards look. `stats` reads a card's numbers from the state it is handed. */
export function useAvatarOf(store: TableStore, stats: (game: ScenarioState, cardId: string) => AvatarStats | null): AvatarOf | undefined {
  const on = useAvatarsOn();
  const game = useStore(store, (state) => (on ? state.game : null));
  return useMemo(() => (on && game ? (card) => footingOf(stats(game, card.id)) : undefined), [on, game, stats]);
}
