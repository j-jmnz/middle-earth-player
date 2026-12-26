// The tabs (docs/design-system.md, Navigation): a dock at the foot of a phone and a tablet in portrait, a rail down the left edge of an
// expanded window. Five hubs: Campaigns, Scenarios, Decks, Cards, Rules. News, History, Feats, Profile and Settings
// are pushed screens, opened by the menu at the top right of each hub (hub-menu.tsx); beside the rail, News and Settings are at its foot. Re-exported by chrome.tsx.
import { type ComponentProps, type ReactElement, type ReactNode } from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter, type Tabs } from "expo-router";

import { GearMark } from "../kit/chrome-marks";
import { HubMenuButton } from "./hub-menu";
import { TabBadge } from "./tab-badge";
import { useTitleShadow } from "../kit/chrome-text";
import { usePalette } from "../kit/palette-hook";
import { NewsIcon } from "../news/news-icon";
import { useNewsLine } from "../news/store";
import { GameIcon } from "../../ui/game-icon";
import { playSound, withSound } from "../../ui/sound/sound";
import { iconAspect, type IconName } from "../../ui/icon-map";
import { raisedEdgeOf } from "../../ui/surfaces";
import { withAlphaHex } from "../../ui/tokens";
import { useTableTokens } from "../../ui/use-table-tokens";
import { RAIL } from "../../ui/size-class";
import { shrinkFloor, textSize, useUiScale } from "../../ui/ui-scale";
import { useSizeClass } from "../../ui/use-size-class";
import { Text } from "../../ui/text";
import { useWords } from "../../ui/words";

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>["tabBar"]>>[0];

// A dock icon is 24 pt tall (26 in the rail), and a wide one (the One Ring) may run to 32 pt across, so each carries about the same
// weight and the labels sit on one line.
const DOCK_ICON = 24;
const RAIL_ICON = 26;
const ICON_WIDE = 32;

// The dock's height above the home indicator, and the indicator's own room when the platform reports none (the handoff's 92 pt dock
// is 68 over a 24 pt inset).
const DOCK_HEIGHT = 68;
const DOCK_FOOT = 12;

/** The `tabBarIcon` of a tab: one of the game's printed icons, lit with a soft glow on the current tab and faint on the others. */
export function dockIcon(name: IconName) {
  return function DockIcon({ focused, size }: { focused: boolean; size?: number }) {
    const s = useUiScale();
    const palette = usePalette();
    const box = size ?? DOCK_ICON * s;
    const drawn = Math.round(Math.min(box, (ICON_WIDE * s) / iconAspect(name)));
    return (
      <View style={focused ? { filter: `drop-shadow(0 0 6px ${withAlphaHex(palette.glow, 0.7)})` } : undefined}>
        <GameIcon name={name} size={drawn} tint={focused ? "bone" : "faint"} />
      </View>
    );
  };
}

/**
 * What a tab's button shares in the dock and the rail: whether it is the current one, the word that names it, and the props that make
 * it a tab to a screen reader and press it (the tabPress event, then the tab's sound and the navigation unless it was prevented). The web's
 * rail (tab-bar.canvaskit.tsx) presses its tabs through it too.
 */
export function tabItem(props: TabBarProps, route: TabBarProps["state"]["routes"][number], index: number) {
  const { state, descriptors, emitter, navigateToTab } = props;
  const focused = state.index === index;
  const { options } = descriptors[route.key];
  return {
    focused,
    options,
    word: options.title ?? route.name,
    // The count the tab carries (the Scenarios tab's tables that wait), 0 for none.
    badge: typeof options.tabBarBadge === "number" && options.tabBarBadge > 0 ? options.tabBarBadge : 0,
    button: {
      testID: options.tabBarButtonTestID,
      collapsable: false,
      accessibilityRole: "tab" as const,
      accessibilityState: { selected: focused },
      accessibilityLabel: options.tabBarAccessibilityLabel,
      onPress: () => {
        const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
        if (focused || event.defaultPrevented) return;
        playSound("ui.tab");
        navigateToTab(route.key);
      },
    },
  };
}

/**
 * The tabs: a dock at the foot of the screen, or in an expanded window (a tablet in landscape) a rail down the left edge, and nothing
 * in a large one (docs/design-system.md, Navigation). The tabs/_layout.tsx puts the bar where this draws it. Same tabs, testIDs and `tablist` role.
 */
export function AppTabBar(props: TabBarProps) {
  const { rail, large } = useSizeClass();
  // A large window draws none: the sidebar beside the root stack holds the tabs (sidebar.tsx).
  if (large) return null;
  return rail ? <RailTabBar {...props} /> : <DockTabBar {...props} />;
}

/**
 * The dock: five equal tabs, each a printed icon over its word in Marcellus SC, on a dark band that rises out of the page. The current
 * tab is lit: a short accent bar glowing across the top of its slot, a soft wash under it, its icon and word in bone.
 */
function DockTabBar(props: TabBarProps) {
  const { state } = props;
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const s = useUiScale();
  // The words stay at Medium's size at Large and Extra large, so five fit across a narrow phone.
  const labelScale = Math.min(s, 1);
  const { fontScale } = useWindowDimensions();
  const t = useTableTokens();
  const light = t.depth === "light";
  return (
    <View
      accessibilityRole="tablist"
      className="flex-row"
      style={{
        minHeight: DOCK_HEIGHT * s + Math.max(insets.bottom, DOCK_FOOT),
        paddingBottom: Math.max(insets.bottom, DOCK_FOOT),
        paddingHorizontal: 6,
        backgroundColor: palette.night,
        backgroundImage: `linear-gradient(180deg, ${withAlphaHex(light ? palette.raisedTop : palette.raised, 0.94)}, ${light ? palette.raised : palette.night})`,
        boxShadow: light ? `${raisedEdgeOf(t)}, 0 -12px 30px ${withAlphaHex(t.shade, 0.18)}` : `inset 0 1px 0 ${withAlphaHex(palette.accentHigh, 0.12)}, 0 -18px 40px ${withAlphaHex(t.shade, 0.9)}`,
      }}
    >
      {state.routes.map((route, index) => {
        const { focused, options, word, button, badge } = tabItem(props, route, index);
        return (
          <Pressable key={route.key} {...button} className="flex-1 items-center justify-center" style={{ minHeight: DOCK_HEIGHT * s, gap: 5 * s }}>
            {({ pressed }) => (
              <>
                {focused ? (
                  <>
                    <View pointerEvents="none" style={{ position: "absolute", top: 2, left: "8%", right: "8%", bottom: 4, backgroundImage: `radial-gradient(60% 70% at 50% 0%, ${withAlphaHex(palette.glow, 0.16)}, ${withAlphaHex(palette.glow, 0)})` }} />
                    <View pointerEvents="none" style={{ position: "absolute", top: 0, left: "22%", right: "22%", height: 2, backgroundColor: palette.accentHigh, boxShadow: `0 0 12px 2px ${withAlphaHex(palette.glow, 0.85)}` }} />
                  </>
                ) : null}
                {pressed ? <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: withAlphaHex(palette.pressed, 0.5) }} /> : null}
                {/* The icon in a fixed box, so each label sits on the same line; the label says the tab, the icon is not read. */}
                <View className="items-center justify-center" style={{ height: DOCK_ICON * s }} importantForAccessibility="no-hide-descendants">
                  {options.tabBarIcon?.({ focused, color: focused ? palette.bone : palette.faint, size: DOCK_ICON * s })}
                  {badge > 0 ? <TabBadge count={badge} /> : null}
                </View>
                <Text
                  className="font-display"
                  style={{ fontSize: textSize(labelScale, 12), lineHeight: 15 * labelScale, letterSpacing: 0.4 * labelScale, color: focused ? palette.bone : palette.faint }}
                  numberOfLines={1}
                  // Kept: five equal slots across a narrow phone, so a word the phone's larger text would widen shrinks to its slot; the bar grows in height only.
                  adjustsFontSizeToFit
                  minimumFontScale={shrinkFloor(textSize(labelScale, 12), fontScale, 0.8)}
                >
                  {word}
                </Text>
              </>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * The rail: 88 pt wide plus the left safe inset, a dark band falling off to its right. Each item is 72 pt tall, its icon over its 12 pt
 * word; News and Settings sit at the foot and push their screens. The items scroll when the window is too short for them. The current
 * item has a 2 pt accent bar along its leading edge and a wash fading to the right.
 */
function RailTabBar(props: TabBarProps) {
  const { state } = props;
  const palette = usePalette();
  const router = useRouter();
  const w = useWords();
  const s = useUiScale();
  const news = useRailNews();
  const insets = useSafeAreaInsets();
  const labelScale = Math.min(s, 1);
  const { fontScale } = useWindowDimensions();
  const label = (focused: boolean) => ({ fontSize: textSize(labelScale, 12), lineHeight: 15 * labelScale, letterSpacing: 0.4 * labelScale, color: focused ? palette.bone : palette.faint });
  const t = useTableTokens();
  const light = t.depth === "light";
  const item = (key: string, focused: boolean, icon: ReactElement | undefined, word: string, button: object, badge = 0) => (
    <Pressable key={key} {...button} className="items-center justify-center" style={{ minHeight: 72 * s, gap: 6 * s }}>
      {({ pressed }) => (
        <>
          {focused ? (
            <>
              <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundImage: `linear-gradient(90deg, ${withAlphaHex(palette.glow, 0.12)}, ${withAlphaHex(palette.glow, 0)})` }} />
              <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 2, backgroundColor: palette.accentHigh, boxShadow: `0 0 12px 2px ${withAlphaHex(palette.glow, 0.6)}` }} />
            </>
          ) : null}
          {pressed ? <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: withAlphaHex(palette.pressed, 0.5) }} /> : null}
          <View className="items-center justify-center" style={{ height: RAIL_ICON * s }} importantForAccessibility="no-hide-descendants">
            {icon}
            {badge > 0 ? <TabBadge count={badge} /> : null}
          </View>
          {/* Kept: the rail's tab is a fixed-width slot, as the dock's tabs are. */}
          <Text className="font-display" style={label(focused)} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={shrinkFloor(textSize(labelScale, 12), fontScale, 0.85)}>
            {word}
          </Text>
        </>
      )}
    </Pressable>
  );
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
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: Math.max(insets.top, 36 * s), paddingBottom: Math.max(insets.bottom, 24 * s) }} showsVerticalScrollIndicator={false}>
        {state.routes.map((route, index) => {
          const { focused, options, word, button, badge } = tabItem(props, route, index);
          return item(route.key, focused, options.tabBarIcon?.({ focused, color: focused ? palette.bone : palette.faint, size: RAIL_ICON * s }) as ReactElement | undefined, word, button, badge);
        })}
        <View className="mt-auto">
          {item("news", false, <NewsIcon size={RAIL_ICON * s} tint="faint" />, w.newsTitle, news)}
          {item("settings", false, <GearMark color={palette.faint} size={RAIL_ICON * s} />, w.settingsTitle, {
            testID: "settings-open",
            collapsable: false,
            accessibilityRole: "button",
            accessibilityLabel: w.settingsTitle,
            onPress: pressSettings(router),
          })}
        </View>
      </ScrollView>
    </View>
  );
}

/** Settings' press from the rail: its open sound, then the Settings page. */
export function pressSettings(router: ReturnType<typeof useRouter>): () => void {
  return withSound(() => router.push("/settings"), "ui.open");
}

/** The News button of a rail: what it says to a screen reader, with what is new, and its press. */
export function useRailNews(): object {
  const router = useRouter();
  const w = useWords();
  const news = useNewsLine();
  return { testID: "news-open", collapsable: false, accessibilityRole: "button", accessibilityLabel: news ? `${w.newsTitle}, ${news}` : w.newsTitle, onPress: withSound(() => router.push("/news"), "ui.open") };
}

/**
 * The head of a hub: its title in Marcellus SC (24 pt on a phone, 30 on a tablet) on the left, the hub's own controls and the menu on
 * the right. `beside` is a control that stands right after the title (the Cards tab's switch outside compact). No line under the title
 * (user request, 2026-11-08: no filler subtitles).
 */
export function HubHeader({ title, beside, children }: { title: string; beside?: ReactNode; children?: ReactNode }) {
  const { size, s } = useSizeClass();
  const shadow = useTitleShadow();
  const big = size === "compact" ? 24 : 30;
  return (
    <View className="pb-3 pt-2">
      <View className="flex-row flex-wrap items-center justify-between gap-2" style={{ minHeight: 48 * s }}>
        <Text accessibilityRole="header" numberOfLines={1} className="shrink-0 font-display text-bone" style={{ fontSize: big * s, lineHeight: big * 1.25 * s, letterSpacing: 0.5 * s, ...shadow }}>
          {title}
        </Text>
        {beside == null ? null : <View style={{ marginLeft: 16 * s }}>{beside}</View>}
        {/* The hub's controls wrap among themselves; the menu stays beside them, never alone on a row of its own. */}
        <View className="ml-auto max-w-full shrink flex-row items-center justify-end" style={{ gap: 8 * s }}>
          {children == null ? null : (
            <View className="shrink flex-row flex-wrap items-center justify-end" style={{ gap: 8 * s, rowGap: 8 * s }}>
              {children}
            </View>
          )}
          <HubMenuButton />
        </View>
      </View>
    </View>
  );
}
