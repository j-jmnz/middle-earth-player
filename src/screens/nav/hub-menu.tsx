// The hubs' menu in a window with a dock, or with the five tabs alone in the compact rail (docs/design-system.md, Navigation; user decision, 2026-12-22): one round button of three bars at the top right of
// every hub opens a popover with News, History, Feats, Profile and Settings. In a wider window the rail or the sidebar holds those, and no button is drawn.
// One layer over the tabs and their dock holds the popover (`HubMenuFrame`, routes/(tabs)/_layout.tsx), in a run's More menu (campaign/run-menu.tsx).
import { useFocusEffect, useNavigationContainerRef, useRouter } from "expo-router";
import { createContext, useCallback, useContext, useEffect, useRef, type ComponentRef, type ReactNode } from "react";
import { View, type Pressable } from "react-native";

import { GlassIconButton } from "../../ui/buttons";
import { NewDot } from "../../ui/popover-frame";
import { tableSettings } from "../../ui/table-settings";
import { useSizeClass } from "../../ui/use-size-class";
import { useWords, type Words } from "../../ui/words";
import { RunMenu, useRunMenu, type RunMenuItem, type RunMenuState } from "../campaign/run-menu";
import { GearMark, MenuMark } from "../kit/chrome-marks";
import { useNewsLine } from "../news/store";

const HubMenuContext = createContext<RunMenuState | null>(null);

/** The tabs with the menu's layer over them. The menu closes when the window changes size, since its button moves, and when another screen covers the tabs. */
export function HubMenuFrame({ children }: { children: ReactNode }) {
  const menu = useRunMenu();
  const { close } = menu;
  const { width, height } = useSizeClass();
  useEffect(() => close, [width, height, close]);
  useFocusEffect(useCallback(() => close, [close]));
  return (
    <HubMenuContext.Provider value={menu}>
      <View className="flex-1">
        {children}
        <RunMenu menu={menu} idPrefix="hub" />
      </View>
    </HubMenuContext.Provider>
  );
}

type Router = ReturnType<typeof useRouter>;

/** The menu's rows. `news` is the line that says what is new, or null; `kind` the kind of play History opens on. */
function hubMenuItems({ router, news, feats, kind, w }: { router: Router; news: string | null; feats: boolean; kind: "campaign" | "standalone"; w: Words }): RunMenuItem[] {
  return [
    { testID: "news-open", label: w.newsTitle, icon: "news", onPress: () => router.push("/news"), ...(news ? { detail: news, dot: true, accessibilityLabel: `${w.newsTitle}, ${news}` } : {}) },
    { testID: "history-open", label: w.hubHistory, icon: "clock", accessibilityLabel: kind === "standalone" ? w.hubHistoryGames : w.hubHistoryCampaigns, onPress: () => router.push({ pathname: "/history", params: { kind } }) },
    ...(feats ? [{ testID: "feats-open", label: w.hubFeats, icon: "trophy" as const, accessibilityLabel: w.hubFeatsLabel, onPress: () => router.push("/feats") }] : []),
    { testID: "profile-open", label: w.pfProfile, icon: "person", onPress: () => router.push("/profile") },
    { testID: "settings-open", label: w.settingsTitle, mark: (color) => <GearMark color={color} size={18} />, onPress: () => router.push("/settings") },
  ];
}

/** The round menu button of a hub's head, with a dot while there is news the player has not read. */
export function HubMenuButton() {
  const menu = useContext(HubMenuContext);
  const router = useRouter();
  const container = useNavigationContainerRef();
  const w = useWords();
  const { rail, s } = useSizeClass();
  const news = useNewsLine();
  const button = useRef<ComponentRef<typeof Pressable>>(null);
  if (rail || !menu) return null;
  const show = () => {
    // History opens on the kind of play of the hub it is opened from.
    const hub = container.getCurrentRoute() as { name: string } | undefined;
    const kind = hub?.name === "scenarios" ? "standalone" : "campaign";
    const items = hubMenuItems({ router, news, feats: tableSettings.getState().settings.feats !== "off", kind, w });
    button.current?.measureInWindow((x, y, width, height) => menu.show({ id: "hub", items, anchor: { x, y, width, height } }));
  };
  return (
    <View>
      <GlassIconButton label={news ? w.hubMenuNews({ news }) : w.hubMenu} testID="hub-menu-open" tone="accent" expanded={menu.open != null} slop={4 * s} pressRef={button} onPress={show} mark={(color) => <MenuMark color={color} />} />
      {news ? (
        // The dot's middle lies on the round button's edge.
        <View pointerEvents="none" style={{ position: "absolute", top: 3 * s, right: 3 * s }}>
          <NewDot />
        </View>
      ) : null}
    </View>
  );
}
