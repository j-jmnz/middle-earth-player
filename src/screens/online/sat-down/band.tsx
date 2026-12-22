// The sat-down notice as a band (docs/design-system.md, Online play, The sat-down notice): the player's name and the scenario, Go to the waiting room and Not now. It takes room and covers nothing: on a screen it stands in
// the frame above the stack (frame.tsx) and pushes the screen down, as the update ribbon does, and on a table it is the band over the top bar that the table keeps room for (`SEAT_BAND_ROOM`), as the connection banner is.
import { useRouter } from "expo-router";
import { View } from "react-native";

import { Text } from "../../../ui/text";
import { useUiScale } from "../../../ui/ui-scale";
import { PrimaryButton, SecondaryButton, TextButton } from "../../kit/chrome";
import { dismissSeatNotice, type SeatNotice } from "./notice";
import { useSizeClass } from "../../../ui/use-size-class";
import { useWords } from "../../../ui/words";

/** The height of the band on a table, in points at Medium: the compact button (44) and 4 above and below. */
export const SEAT_BAND_ROOM = 52;

export function SeatNoticeBand({ notice, compact, top, left, right }: { notice: SeatNotice; compact: boolean; top: number; left: number; right: number }) {
  const w = useWords();
  const router = useRouter();
  const s = useUiScale();
  const share = useSizeClass().size === "compact";
  const go = () => {
    dismissSeatNotice(notice.id);
    router.push({ pathname: "/online/[code]", params: { code: notice.code } });
  };
  const buttons = (
    <>
      {compact ? (
        // On a table the bar's own buttons are the primaries: the band's answer is a secondary.
        <SecondaryButton testID="online-sat-go" label={w.onInGoToWaitingRoom} onPress={go} />
      ) : (
        <View className={share ? "flex-1" : undefined}>
          <PrimaryButton testID="online-sat-go" label={w.onInGoToWaitingRoom} compact onPress={go} />
        </View>
      )}
      <TextButton testID="online-sat-dismiss" label={w.onInSatNotNow} tone="accent" onPress={() => dismissSeatNotice(notice.id)} />
    </>
  );
  return (
    <View testID="online-sat-band" style={{ position: compact ? "absolute" : "relative", top: compact ? top : 0, left: 0, right: 0, paddingTop: compact ? 0 : top, paddingLeft: left + 12, paddingRight: right + 12, paddingBottom: compact ? 0 : 8, zIndex: 2 }}>
      <View
        testID="online-sat-notice"
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        className={compact ? "flex-row items-center gap-3 rounded-container bg-pressed px-4" : "rounded-container bg-pressed p-4"}
        style={compact ? { height: (SEAT_BAND_ROOM - 8) * s } : undefined}
      >
        {compact ? (
          <>
            <Text testID="online-sat-body" numberOfLines={1} className="min-w-0 flex-1 text-label text-bone">
              {notice.body}
            </Text>
            {buttons}
          </>
        ) : (
          <>
            <Text testID="online-sat-title" className="text-body font-semibold text-bone">
              {notice.title}
            </Text>
            <Text testID="online-sat-body" className="mt-1 text-label text-muted">
              {notice.body}
            </Text>
            <View className="mt-3 flex-row items-center gap-3">{buttons}</View>
          </>
        )}
      </View>
    </View>
  );
}
