// The frame the table route shows while its session opens after the first paint: the table's own scene and insets with the bar's
// height kept, and Back where the bar puts its menu button (at the right), so the table replaces it without a layout jump.
// The ring loader pulses in the middle while the table opens (docs/design-system.md, Loading).
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BAR_PAD, BAR_TOP, TOP_BAR } from "../../play/chrome/top-bar-layout";
import { useUiScale } from "../../ui/ui-scale";
import { useWords } from "../../ui/words";
import { IconButton, Screen } from "../kit/chrome";
import { RingLoader } from "../kit/ring-loader";

/** `testID` is "table-loading" so a flow waiting for the table waits for the real one; Back keeps "table-back". */
export function TableLoading({ onBack, backLabel }: { onBack: () => void; backLabel: string }) {
  const insets = useSafeAreaInsets();
  const s = useUiScale();
  const w = useWords();
  return (
    <Screen testID="table-loading" scene="table" inset={false}>
      <View className="flex-1" style={{ paddingTop: Math.max(insets.top, BAR_TOP * s), paddingLeft: insets.left, paddingRight: insets.right }}>
        <View className="flex-row items-center justify-end" style={{ height: TOP_BAR * s, paddingHorizontal: BAR_PAD }}>
          <IconButton chevron testID="table-back" label={w.a11yBackTo({ name: backLabel })} onPress={onBack} />
        </View>
        <View className="flex-1 items-center justify-center">
          <RingLoader testID="table-loading-ring" label={w.tblOpening} />
        </View>
      </View>
    </Screen>
  );
}
