// The update ribbon (docs/design-system.md, Update ribbon; user request, 2026-11-17): a floating strip at the top of every screen but the table while a
// later release is offered (src/ui/update/offer.ts). It sits above the root stack, in the top safe-area inset, so the screen under it starts below it
// and no Back, gear or title is covered: the screens below hear a top inset of 0 and keep their own TOP_ROOM (src/screens/nav/top-inset.ts). Download
// opens the release page in the browser; the ✕ closes it until a later version. Settings, About and the table menu still say the offer.
import { usePathname } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { useWindowDimensions, View, type LayoutChangeEvent } from "react-native";
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context";
import { useStore } from "zustand";

import { announce } from "../../ui/announce";
import { CrossMark, GlassIconButton, TextButton } from "../../ui/buttons";
import { GameIcon } from "../../ui/game-icon";
import { RibbonRoom } from "../../ui/update/ribbon-room";
import { OfficialAsk } from "../images/official/ask-sheet";
import { StatsAsk } from "../stats/sheet-host";
import { floatingSurface } from "../../ui/surfaces";
import { Text } from "../../ui/text";
import { useUiScale } from "../../ui/ui-scale";
import { offerDetail, offerLinkHint, offerLinkLabel, offerTitle, ribbonShows, updateStore } from "../../ui/update/offer";
import { useTableTokens } from "../../ui/use-table-tokens";
import { useWords } from "../../ui/words";
import { topInsetOf } from "../nav/top-inset";
import { openReleasePage } from "../settings/links";
import { dismissUpdate } from "./check";
import { APP_VERSION, useUpdateOffer } from "./offer";
import { ribbonFits } from "./ribbon-place";

// The version a screen reader last heard announced, for the whole app run: the ribbon mounts again whenever the player leaves the table or turns the
// phone back, and it is said once per version, not on each return.
let announced: string | null = null;

function announceOnce(version: string): void {
  if (announced === version) return;
  announced = version;
  announce(offerTitle(version));
}

function UpdateRibbon({ version, top, left, right, onLayout }: { version: string; top: number; left: number; right: number; onLayout: (event: LayoutChangeEvent) => void }) {
  const t = useTableTokens();
  const s = useUiScale();
  const w = useWords();
  // A screen reader hears the offer when the ribbon first appears; the ribbon is then the first thing it reaches on every screen.
  useEffect(() => {
    announceOnce(version);
  }, [version]);
  return (
    <View testID="update-ribbon" onLayout={onLayout} style={{ zIndex: 1, paddingTop: top, paddingLeft: left + 12 * s, paddingRight: right + 12 * s }}>
      <View
        style={{
          alignSelf: "center",
          width: "100%",
          maxWidth: 640 * s,
          minHeight: 60 * s,
          borderRadius: 20 * s,
          flexDirection: "row",
          alignItems: "center",
          gap: 10 * s,
          paddingLeft: 14 * s,
          paddingRight: 6 * s,
          paddingVertical: 8 * s,
          ...floatingSurface(t),
        }}
      >
        <GameIcon name="oneRing" size={22 * s} tint="accent" />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text testID="update-ribbon-title" className="font-display text-body text-bone">
            {offerTitle(version, w)}
          </Text>
          <Text className="text-label text-muted">{offerDetail(APP_VERSION, w)}</Text>
        </View>
        <TextButton label={w.actionDownload} tone="accent" testID="update-ribbon-get" accessibilityLabel={offerLinkLabel(version, w)} accessibilityHint={offerLinkHint(w)} onPress={() => openReleasePage(version)} />
        <GlassIconButton label={w.updateCloseNext} testID="update-ribbon-close" mark={(color) => <CrossMark color={color} />} onPress={() => dismissUpdate(version)} />
      </View>
    </View>
  );
}

/**
 * The root stack's frame: the ribbon, when it shows, above the stack, taking the top safe-area inset, and the stack under it told its top inset is 0.
 * The tree keeps its shape either way (the ribbon's slot is empty, the providers always there), so the stack never remounts when the ribbon comes or goes.
 * The ribbon's measured height goes to RibbonRoom, for a piece that sizes itself from the window.
 */
export function UpdateFrame({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const s = useUiScale();
  const path = usePathname();
  const { width, height } = useWindowDimensions();
  const offer = useUpdateOffer();
  const dismissed = useStore(updateStore, (state) => state.stored.dismissed);
  const [ribbonHeight, setRibbonHeight] = useState(0);
  const shown = offer != null && ribbonShows(offer, dismissed) && ribbonFits(path, width, height) ? offer : null;
  const below = shown ? { ...insets, top: 0 } : insets;
  const room = shown ? ribbonHeight : 0;
  return (
    <View style={{ flex: 1 }}>
      {shown ? <UpdateRibbon version={shown} top={topInsetOf(insets.top, s)} left={insets.left} right={insets.right} onLayout={(event) => setRibbonHeight(event.nativeEvent.layout.height)} /> : null}
      {/* The one question of a build that downloads its official pictures (images/official/ask-sheet.tsx); nothing in a build that bundles them, and never in the web app, which has no such queue. */}
      <OfficialAsk />
      {/* The statistics sheet, for a signed-out player at the first open (stats/sheet-host.tsx): after the question above, never over it or the table; nothing while the stats server is not live. */}
      <StatsAsk />
      <SafeAreaInsetsContext.Provider value={below}>
        <RibbonRoom.Provider value={room}>
          <View style={{ flex: 1 }}>{children}</View>
        </RibbonRoom.Provider>
      </SafeAreaInsetsContext.Provider>
    </View>
  );
}
