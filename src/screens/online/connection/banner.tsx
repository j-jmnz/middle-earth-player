// The banner above the top bar while the player's own connection is down (docs/design-system.md, Online play, The connection banner): a danger dot, the words, and Try now. It fills the band the table keeps for it
// (`BANNER_ROOM`); the table's layout moves down by that band, so nothing is covered. It reads the store's snapshot for the wait to the next try and sends nothing.
import { View } from "react-native";

import type { OnlineStore } from "../../../campaign/online";
import { TextButton } from "../../kit/chrome";
import { Text } from "../../../ui/text";
import { touch, useUiScale } from "../../../ui/ui-scale";
import { withAlphaHex } from "../../../ui/tokens";
import { useTableTokens } from "../../../ui/use-table-tokens";
import { useStoreValue } from "../use-store-value";
import { useNow } from "./use-connection";
import { retrySeconds } from "./view";
import { bannerLine } from "./words";
import { useWords } from "../../../ui/words";

/** The band's least height in points at Medium: the Try now button's 44 pt target and 4 above and below. */
export const BANNER_ROOM = 52;

/** The band's height in points at Medium for the phone's text size (`fontScale`): two lines of label text (17 pt each) and 12 around them, never less than `BANNER_ROOM`. The UI scale multiplies it where it is used. */
export const bannerRoomFor = (fontScale: number): number => Math.max(BANNER_ROOM, 34 * Math.max(1, fontScale) + 12);

const retryAtOf = (snapshot: { retryAt: number | null }) => snapshot.retryAt;

/** `room`: the band's height in points at Medium (`bannerRoomFor`). */
export function ConnectionBanner({ store, top, room }: { store: OnlineStore; top: number; room: number }) {
  const w = useWords();
  const t = useTableTokens();
  const s = useUiScale();
  const retryAt = useStoreValue(store, retryAtOf);
  const now = useNow(1_000);
  return (
    <View
      testID="online-connection-banner"
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      className="flex-row items-center"
      style={{ position: "absolute", top: 0, left: 0, right: 0, paddingTop: top, height: top + room * s, paddingHorizontal: 12, gap: 8, backgroundColor: withAlphaHex(t.danger, 0.2) }}
    >
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.danger }} />
      <Text testID="online-connection-line" numberOfLines={2} className="flex-1 text-label text-danger">
        {bannerLine(retrySeconds(retryAt, now), w)}
      </Text>
      <View style={{ minHeight: touch(s, 44) }} className="justify-center">
        <TextButton testID="online-try-now" label={w.onCoTryNow} tone="accent" onPress={() => store.retryNow()} />
      </View>
    </View>
  );
}
