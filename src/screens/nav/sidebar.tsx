// The sidebar of a large window (docs/design-system.md, Navigation): every place of the app in one column at the left, drawn once beside
// the root stack so it stays on pushed screens. In a narrower window the tabs' dock or rail and the hubs' capsules hold them
// (tab-bar.tsx). The items and the current one are sidebar-items.ts; a press is use-sidebar-press.ts.
import { useGlobalSearchParams, usePathname } from "expo-router";
import { useMemo, type ReactNode } from "react";
import { Platform, Pressable, ScrollView, View, type GestureResponderEvent } from "react-native";
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context";
import { useStore } from "zustand";

import { GearMark } from "../kit/chrome-marks";
import { usePalette } from "../kit/palette-hook";
import { NewsIcon } from "../news/news-icon";
import { useNewsLine } from "../news/store";
import { onlinePlayLive } from "../online/gate";
import { useWaitingCount } from "../online/front/use-tables";
import { tabLabel } from "../online/front/words";
import { GameIcon } from "../../ui/game-icon";
import { iconAspect } from "../../ui/icon-map";
import { SIDEBAR } from "../../ui/size-class";
import { tableSettings } from "../../ui/table-settings";
import { Text } from "../../ui/text";
import { withAlphaHex } from "../../ui/tokens";
import { useSizeClass } from "../../ui/use-size-class";
import { useTableTokens } from "../../ui/use-table-tokens";
import { useWords, type Words } from "../../ui/words";
import { SIDEBAR_GROUPS, showsSidebar, sidebarCurrent, type SidebarItem, type SidebarKey } from "./sidebar-items";
import { TabBadge } from "./tab-badge";
import { useSidebarPress } from "./use-sidebar-press";

// The box every item's icon sits in, so the words share one edge whatever an icon's width.
const ICON_BOX = 24;
const ICON = 20;

function wordOf(key: SidebarKey, w: Words): string {
  const words: Record<SidebarKey, string> = {
    campaigns: w.tabCampaigns,
    scenarios: w.tabScenarios,
    online: w.navOnlineTables,
    decks: w.tabDecks,
    cards: w.tabCards,
    collection: w.coTitle,
    rules: w.tabRules,
    news: w.newsTitle,
    history: w.hubHistory,
    feats: w.hubFeats,
    profile: w.pfProfile,
    settings: w.settingsTitle,
  };
  return words[key];
}

// On the web each item is an anchor, so a middle click or a modified click opens it in a new tab as any link does.
function takenByBrowser(event: GestureResponderEvent): boolean {
  if (Platform.OS !== "web") return false;
  const click = event as unknown as { metaKey?: boolean; ctrlKey?: boolean; shiftKey?: boolean };
  return click.metaKey === true || click.ctrlKey === true || click.shiftKey === true;
}

function Item({ item, word, current, badge, label, onPress }: { item: SidebarItem; word: string; current: boolean; badge: number; label: string; onPress: () => void }) {
  const palette = usePalette();
  const s = useSizeClass().s;
  const tint = current ? palette.bone : palette.faint;
  // `href` and `aria-current` are react-native-web's: the Pressable is then an <a>, the current one marked. The phone ignores both.
  const anchor = { href: item.path, "aria-current": current ? "page" : undefined } as object;
  return (
    <Pressable
      {...anchor}
      testID={item.testID}
      collapsable={false}
      accessibilityRole="link"
      accessibilityState={{ selected: current }}
      accessibilityLabel={label}
      onPress={(event) => {
        if (takenByBrowser(event)) return;
        event.preventDefault();
        onPress();
      }}
    >
      {({ pressed }) => (
        <View className="flex-row items-center" style={{ minHeight: 44 * s, gap: 12 * s, paddingLeft: 16 * s, paddingRight: 8 * s }}>
          {current ? (
            <>
              <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundImage: `linear-gradient(90deg, ${withAlphaHex(palette.glow, 0.14)}, ${withAlphaHex(palette.glow, 0)})` }} />
              <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 2, backgroundColor: palette.accentHigh, boxShadow: `0 0 12px 2px ${withAlphaHex(palette.glow, 0.6)}` }} />
            </>
          ) : null}
          {pressed ? <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: withAlphaHex(palette.pressed, 0.5) }} /> : null}
          <View className="items-center justify-center" style={{ width: ICON_BOX * s, height: ICON_BOX * s }} importantForAccessibility="no-hide-descendants">
            {item.icon === "news" ? <NewsIcon size={ICON * s} tint={current ? "bone" : "faint"} /> : item.icon ? <GameIcon name={item.icon} size={Math.round(Math.min(ICON * s, (ICON_BOX * s) / iconAspect(item.icon)))} tint={current ? "bone" : "faint"} /> : null}
            {item.key === "settings" ? <GearMark color={tint} size={ICON * s} /> : null}
            {badge > 0 ? <TabBadge count={badge} /> : null}
          </View>
          <Text className="shrink font-display text-body" style={{ color: tint }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
            {word}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

function Sidebar({ pathname }: { pathname: string }) {
  const palette = usePalette();
  const insets = useSafeAreaInsets();
  const { s } = useSizeClass();
  const w = useWords();
  const t = useTableTokens();
  const press = useSidebarPress();
  const { progression } = useGlobalSearchParams<{ progression?: string }>();
  const current = sidebarCurrent(pathname, Boolean(progression));
  const live = onlinePlayLive();
  const stored = useWaitingCount();
  const waiting = live ? stored : 0;
  const feats = useStore(tableSettings, (state) => state.settings.feats !== "off");
  const news = useNewsLine();
  const light = t.depth === "light";
  // History opens on the kind of the side the player is on, as the hubs' own History does.
  const kind = current === "scenarios" || current === "online" ? "standalone" : "campaign";
  const draw = (item: SidebarItem) => {
    if ((item.key === "online" && !live) || (item.key === "feats" && !feats)) return null;
    const word = wordOf(item.key, w);
    const badge = item.key === "scenarios" ? waiting : 0;
    const label = badge > 0 ? tabLabel(badge, w) : item.key === "news" && news ? `${word}, ${news}` : word;
    return <Item key={item.key} item={item} word={word} label={label} current={current === item.key} badge={badge} onPress={() => press(item, pathname, item.key === "history" ? { kind } : undefined)} />;
  };
  return (
    <View
      testID="sidebar"
      style={{
        width: SIDEBAR * s + insets.left,
        paddingLeft: insets.left,
        backgroundColor: palette.night,
        backgroundImage: `linear-gradient(90deg, ${withAlphaHex(light ? palette.raised : palette.night, 0.96)}, ${withAlphaHex(light ? palette.raisedTop : palette.dusk, 0.88)})`,
        boxShadow: `18px 0 40px ${withAlphaHex(t.shade, light ? 0.18 : 0.8)}`,
        zIndex: 1,
      }}
    >
      <ScrollView contentContainerStyle={{ flexGrow: 1, gap: 16 * s, paddingTop: Math.max(insets.top, 24 * s), paddingBottom: Math.max(insets.bottom, 16 * s) }} showsVerticalScrollIndicator={false}>
        {SIDEBAR_GROUPS.map((items, at) => {
          const foot = at === SIDEBAR_GROUPS.length - 1;
          return (
            <View key={items[0]?.key} className={foot ? "mt-auto" : undefined}>
              {/* The line that parts the foot from the places above it, as far from its items as the groups are from each other. */}
              {foot ? <View testID="sidebar-divider" pointerEvents="none" style={{ height: 1, marginHorizontal: 16 * s, marginBottom: 16 * s, backgroundColor: palette.hairline }} /> : null}
              {items.map(draw)}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

/**
 * The root stack's frame in a large window: the sidebar at its left, and the stack told its left inset is 0, the sidebar holding it.
 * The tree keeps one shape at every size (the sidebar's slot is empty, the providers always there), so the stack and the tabs never
 * remount when the window crosses 1200 or a table takes the whole window.
 */
export function SidebarFrame({ children }: { children: ReactNode }) {
  const { large } = useSizeClass();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const beside = useMemo(() => ({ ...insets, left: 0 }), [insets]);
  const shown = large && showsSidebar(pathname);
  return (
    <View className="flex-1 flex-row">
      {shown ? <Sidebar pathname={pathname} /> : null}
      <SafeAreaInsetsContext.Provider value={shown ? beside : insets}>
        <View className="min-w-0 flex-1">{children}</View>
      </SafeAreaInsetsContext.Provider>
    </View>
  );
}
