// The rail in a short window (docs/design-system.md, Tablets): a phone on its side, or a desktop or browser window dragged low. Its items share the height the
// window has (rail-fit.ts), where the full rail (tab-bar.tsx) would scroll and a dock would take a fifth of the page.
import { type ReactElement } from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";

import { TabBadge } from "./tab-badge";
import { pressSettings, tabItem, useRailNews, type TabBarProps } from "./tab-item";
import { compactItemHeight, COMPACT_PAD } from "./rail-fit";
import { GearMark } from "../kit/chrome-marks";
import { usePalette } from "../kit/palette-hook";
import { NewsIcon } from "../news/news-icon";
import { RAIL } from "../../ui/size-class";
import { shrinkFloor } from "../../ui/ui-scale";
import { Text } from "../../ui/text";
import { useWords } from "../../ui/words";
import { useSizeClass } from "../../ui/use-size-class";
import { useTableTokens } from "../../ui/use-table-tokens";
import { withAlphaHex } from "../../ui/tokens";

// One item: its icon over its word, the current one with the rail's accent bar and wash. It is as tall as the window allows, and grows with the phone's text size.
function RailItem({ height, focused, icon, word, button, badge = 0 }: { height: number; focused: boolean; icon: ReactElement | undefined; word: string; button: object; badge?: number }) {
  const palette = usePalette();
  const { fontScale } = useWindowDimensions();
  return (
    <Pressable {...button} className="items-center justify-center" style={{ minHeight: height, gap: 2 }}>
      {({ pressed }) => (
        <>
          {focused ? (
            <>
              <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundImage: `linear-gradient(90deg, ${withAlphaHex(palette.glow, 0.12)}, ${withAlphaHex(palette.glow, 0)})` }} />
              <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 2, backgroundColor: palette.accentHigh, boxShadow: `0 0 12px 2px ${withAlphaHex(palette.glow, 0.6)}` }} />
            </>
          ) : null}
          {pressed ? <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: withAlphaHex(palette.pressed, 0.5) }} /> : null}
          <View className="items-center justify-center" style={{ height: 22 }} importantForAccessibility="no-hide-descendants">
            {icon}
            {badge > 0 ? <TabBadge count={badge} /> : null}
          </View>
          {/* Kept: a fixed-width slot, as the full rail's tabs are. */}
          <Text className="font-display" style={{ fontSize: 12, lineHeight: 14, letterSpacing: 0.4, color: focused ? palette.bone : palette.faint }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={shrinkFloor(12, fontScale, 0.85)}>
            {word}
          </Text>
        </>
      )}
    </Pressable>
  );
}

/**
 * The compact rail's tabs, each as tall as the window allows, so every one is on screen with no scroll; the smallest window scrolls. Beside an expanded
 * window's page News and Settings stand at its foot; in a medium window the menu in the hub's head holds them (hub-menu.tsx).
 */
export function CompactRail(props: TabBarProps) {
  const { state } = props;
  const palette = usePalette();
  const router = useRouter();
  const w = useWords();
  const news = useRailNews();
  const insets = useSafeAreaInsets();
  const { height, s, rail } = useSizeClass();
  const t = useTableTokens();
  const light = t.depth === "light";
  const each = compactItemHeight(height - insets.top - insets.bottom, s, state.routes.length + (rail ? 2 : 0));
  return (
    <View
      accessibilityRole="tablist"
      style={{
        width: RAIL * s + insets.left,
        paddingLeft: insets.left,
        backgroundColor: palette.night,
        backgroundImage: `linear-gradient(90deg, ${withAlphaHex(light ? palette.raised : palette.night, 0.96)}, ${withAlphaHex(light ? palette.raisedTop : palette.dusk, 0.88)})`,
        boxShadow: `18px 0 40px ${withAlphaHex(t.shade, light ? 0.18 : 0.8)}`,
        zIndex: 1,
      }}
    >
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + COMPACT_PAD, paddingBottom: insets.bottom + COMPACT_PAD }} showsVerticalScrollIndicator={false}>
        {state.routes.map((route, index) => {
          const { focused, options, word, button, badge } = tabItem(props, route, index);
          return <RailItem key={route.key} badge={badge} height={each} focused={focused} icon={options.tabBarIcon?.({ focused, color: focused ? palette.bone : palette.faint, size: 22 }) as ReactElement | undefined} word={word} button={button} />;
        })}
        {rail ? (
          <View style={{ marginTop: "auto" }}>
            <RailItem height={each} focused={false} icon={<NewsIcon size={22} tint="faint" />} word={w.newsTitle} button={news} />
            <RailItem
              height={each}
              focused={false}
              icon={<GearMark color={palette.faint} size={22} />}
              word={w.settingsTitle}
              button={{ testID: "settings-open", collapsable: false, accessibilityRole: "button", accessibilityLabel: w.settingsTitle, onPress: pressSettings(router) }}
            />
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}
