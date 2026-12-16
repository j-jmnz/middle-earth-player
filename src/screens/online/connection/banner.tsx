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
import { useSecond } from "./use-connection";
import { retrySeconds } from "./view";
import { TRY_NOW, bannerLine } from "./words";

/** The band's height in points at Medium: two lines of label text and the Try now button. */
export const BANNER_ROOM = 36;

const retryAtOf = (snapshot: { retryAt: number | null }) => snapshot.retryAt;

export function ConnectionBanner({ store, top }: { store: OnlineStore; top: number }) {
  const t = useTableTokens();
  const s = useUiScale();
  const retryAt = useStoreValue(store, retryAtOf);
  const now = useSecond();
  return (
    <View
      testID="online-connection-banner"
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      className="flex-row items-center"
      style={{ position: "absolute", top: 0, left: 0, right: 0, paddingTop: top, height: top + BANNER_ROOM * s, paddingHorizontal: 12, gap: 8, backgroundColor: withAlphaHex(t.danger, 0.2) }}
    >
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.danger }} />
      <Text testID="online-connection-line" numberOfLines={2} className="flex-1 text-label text-danger">
        {bannerLine(retrySeconds(retryAt, now))}
      </Text>
      <View style={{ minHeight: touch(s, 36) }} className="justify-center">
        <TextButton testID="online-try-now" label={TRY_NOW} tone="accent" small onPress={() => store.retryNow()} />
      </View>
    </View>
  );
}
