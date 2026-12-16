// Where the sat-down notice stands on a screen that is not a table (docs/design-system.md, Online play, The sat-down notice): a band above the root stack, in the top safe-area inset, so the screen under it starts below it
// and no Back, title or control is covered, as the update ribbon does (src/screens/update/ribbon.tsx; the frame sits inside the ribbon's, so the stack already hears a top inset of 0 when the ribbon shows). A table
// keeps the whole screen and shows the notice in a band of its own (band.tsx, `SEAT_BAND_ROOM`). The tree keeps its shape with or without the band, so the stack never remounts.
import { usePathname } from "expo-router";
import { useState, type ReactNode } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context";

import { RibbonRoom, useRibbonRoom } from "../../../ui/update/ribbon-room";
import { onlinePlayLive } from "../../account/host";
import { SeatNoticeBand } from "./band";
import { useSeatNotice } from "./notice";
import { holdsOwnBand } from "./route";

export function SatDownFrame({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const outer = useRibbonRoom();
  const notice = useSeatNotice();
  const [height, setHeight] = useState(0);
  const shown = onlinePlayLive() && notice !== null && !holdsOwnBand(path) ? notice : null;
  const below = shown ? { ...insets, top: 0 } : insets;
  return (
    <View style={{ flex: 1 }}>
      {shown ? (
        <View onLayout={(event: LayoutChangeEvent) => setHeight(event.nativeEvent.layout.height)}>
          <SeatNoticeBand notice={shown} compact={false} top={insets.top + 8} left={insets.left} right={insets.right} />
        </View>
      ) : null}
      <SafeAreaInsetsContext.Provider value={below}>
        <RibbonRoom.Provider value={outer + (shown ? height : 0)}>
          <View style={{ flex: 1 }}>{children}</View>
        </RibbonRoom.Provider>
      </SafeAreaInsetsContext.Provider>
    </View>
  );
}
