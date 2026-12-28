// What the dock (tab-bar.tsx), its rail and the compact rail (compact-rail.tsx) share: a tab's word, state and press, and the presses of the News and
// Settings that stand at a rail's foot.
import type { ComponentProps } from "react";
import { useRouter, type Tabs } from "expo-router";

import { useNewsLine } from "../news/store";
import { playSound, withSound } from "../../ui/sound/sound";
import { useWords } from "../../ui/words";

export type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>["tabBar"]>>[0];

/**
 * What a tab's button shares in the dock and the rails: whether it is the current one, the word that names it, and the props that make
 * it a tab to a screen reader and press it (the tabPress event, then the tab's sound and the navigation unless it was prevented).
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
