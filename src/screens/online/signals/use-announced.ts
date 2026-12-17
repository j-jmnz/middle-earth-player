// What a screen reader is told when a signal arrives (docs/design-system-table.md, Live signals): a Point, a card the other player reads and a prepared answer that was dropped. A plain look chip is never said, since the other player's pointer moves
// over the cards all the time. `accessibilityLiveRegion` works on Android only, so each line goes out through `AccessibilityInfo`, once for its key.
import { useEffect, useEffectEvent, useRef } from "react";
import { AccessibilityInfo } from "react-native";

export type Announcement = { key: string; text: string };

export function useAnnounced(lines: readonly Announcement[]): void {
  const said = useRef(new Set<string>());
  const signature = lines.map((line) => line.key).join("|");
  const say = useEffectEvent(() => {
    // A line that has gone may be said again when it returns, and the set stays as small as the marks on the table.
    const now = new Set(lines.map((line) => line.key));
    for (const key of said.current) if (!now.has(key)) said.current.delete(key);
    for (const line of lines) {
      if (said.current.has(line.key)) continue;
      said.current.add(line.key);
      AccessibilityInfo.announceForAccessibility(line.text);
    }
  });
  useEffect(() => say(), [signature]);
}
