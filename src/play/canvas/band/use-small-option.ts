// The layout's `small` option (layout/small-table.ts): null on any window but a small phone's, else the cards that wear a stat band. An avatar has its own strip, so in
// the Avatars look no card has a band.
import { useMemo } from "react";
import { useStore } from "zustand";

import type { ScenarioState } from "../../../rules/core/state.ts";
import { useSmallTable } from "../../../ui/use-size-class.ts";
import type { AvatarStats } from "../../cards/avatar/avatar-stats.ts";
import type { TableStore } from "../../store/store.ts";
import { useAvatarsOn } from "../avatars/use-avatar-of.ts";
import { bandedKey } from "./stat-band.ts";

export function useSmallOption(store: TableStore, stats: (game: ScenarioState, cardId: string) => AvatarStats | null): { banded: ReadonlySet<string> } | null {
  const small = useSmallTable();
  const avatars = useAvatarsOn();
  const banded = small && !avatars;
  const game = useStore(store, (state) => (banded ? state.game : null));
  const key = useMemo(() => (game ? bandedKey(game, stats) : ""), [game, stats]);
  return useMemo(() => (small ? { banded: new Set(key === "" ? [] : key.split(",")) } : null), [small, key]);
}
