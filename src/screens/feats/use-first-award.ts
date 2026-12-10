// Tells the first award's one line (docs/design-system-feats.md, The toast) from a hub that draws the toast: when the earned feats of a launch wait for their line and the hub is in front. The Feats setting is read when
// the turn comes, after the first paint, so the stored setting is loaded: On tells it, Quiet and Off let it go (data/feat-store.ts, `settleFirstAward`). The mark is written then, not before.
import { useIsFocused } from "expo-router";
import { useEffect, useSyncExternalStore } from "react";

import { tableSettings } from "../../ui/table-settings";
import { useDatabases } from "../data/databases";
import { getFeatNews, subscribeFeatNews } from "../data/feat-news";
import { settleFirstAward } from "../data/feat-store";
import { afterPaint } from "../nav/after-paint";

const waiting = (): boolean => getFeatNews().firstAward;

export function useFirstAward(): void {
  const { user } = useDatabases();
  const pending = useSyncExternalStore(subscribeFeatNews, waiting, () => false);
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused || !pending) return undefined;
    return afterPaint(() => {
      settleFirstAward(user, tableSettings.getState().settings.feats);
    });
  }, [focused, pending, user]);
}
