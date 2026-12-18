// The turn mark in the online table's top bar (docs/design-system.md, Online play): both players' names in one capsule beside the menu button, the name of the seat the engine asks lit, the player's own in the
// accent and the other player's in the spirit blue. The other player's name is a control of its own: a tap opens the name sheet, as every name does (`PlayerName`). The mark draws no game state: it takes the names and whose
// decision it is, and the bar leaves room for its width (`turnMarkWidth`).
import { useState } from "react";
import { Pressable, View } from "react-native";

import { CONTROL_RADIUS } from "../../../ui/radius";
import { Text } from "../../../ui/text";
import { touch, useUiScale } from "../../../ui/ui-scale";
import { useTableTokens } from "../../../ui/use-table-tokens";
import { PlayerSheet } from "../player-name";
import { playerNameHint } from "../words";
import { AWAY_TICK_MS, useNow } from "../connection/use-connection";
import { awayShort, awaySpan, turnOtherAwayLabel } from "../connection/words";
import { AWAY_DOT, segmentWidth } from "./turn-mark-width";
import { turnOtherLabel, turnYouLabel } from "./words";
import { useWords } from "../../../ui/words";

/** `lit`: whose decision the table waits for (`you`, `other`, or none while the game is over). `publicId`: the other player's, for Block and Report on their sheet. `away`: the other player's seat has no connection; `since` is when it closed, or null when no time is known (a dot before the name, and the state for a screen reader). */
export function TurnMark({ other, publicId, lit, away, since }: { other: string; publicId?: string; lit: "you" | "other" | null; away?: boolean; since?: number | null }) {
  const w = useWords();
  const t = useTableTokens();
  const s = useUiScale();
  const now = useNow(AWAY_TICK_MS);
  const state = away ? awayShort(awaySpan(since ?? null, now), now) : null;
  const [open, setOpen] = useState(false);
  const height = 28 * s;
  const segment = { height, borderRadius: CONTROL_RADIUS, alignItems: "center" as const, justifyContent: "center" as const, paddingHorizontal: 8 * s };
  return (
    <>
      <View testID="online-turn-mark" className="flex-row items-center" style={{ padding: 2 * s, borderRadius: CONTROL_RADIUS, backgroundColor: t.dusk }}>
        <View testID="online-turn-you" accessible accessibilityLabel={turnYouLabel(lit === "you", w)} style={{ ...segment, width: segmentWidth(w.onDeTurnYou) * s, backgroundColor: lit === "you" ? t.accent : "transparent" }}>
          <Text numberOfLines={1} className="text-label font-semibold" style={{ color: lit === "you" ? t.night : t.muted }}>
            {w.onDeTurnYou}
          </Text>
        </View>
        <Pressable
          testID="online-turn-other"
          accessibilityRole="button"
          accessibilityLabel={state === null ? turnOtherLabel(other, lit === "other", w) : turnOtherAwayLabel(other, lit === "other", state, w)}
          accessibilityState={{ selected: lit === "other" }}
          accessibilityHint={playerNameHint(other, w)}
          onPress={() => setOpen(true)}
          hitSlop={{ top: Math.max(0, (touch(s, 44) - height) / 2), bottom: Math.max(0, (touch(s, 44) - height) / 2) }}
          style={{ ...segment, flexDirection: "row", width: (segmentWidth(other) + (away ? AWAY_DOT : 0)) * s, backgroundColor: lit === "other" ? t.spiritInk : "transparent" }}
        >
          {away ? <View testID="online-turn-away" style={{ width: 6 * s, height: 6 * s, borderRadius: 3 * s, marginRight: 4 * s, backgroundColor: lit === "other" ? t.night : t.fellowship }} /> : null}
          <Text numberOfLines={1} className="shrink text-label font-semibold" style={{ color: lit === "other" ? t.night : t.muted }}>
            {other}
          </Text>
        </Pressable>
      </View>
      <PlayerSheet name={other} publicId={publicId} visible={open} onClose={() => setOpen(false)} testID="online-turn-other-sheet" />
    </>
  );
}
