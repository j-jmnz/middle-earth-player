// A press on a sidebar item goes to its hub or screen and leaves no stack of pushed screens under it (docs/design-system.md, Navigation).
// A hub is dismissed to, as `leaveToTab` does. A pushed screen is put alone over the tabs in one step, so Back goes to the tabs and a
// screen that holds its removal back (the deck editor with unsaved changes) asks first and then finishes the same step.
import { useNavigationContainerRef, useRouter } from "expo-router";
import { useEffect, useRef } from "react";

import { draftIsDirty, getDeckDraft } from "../deck/draft";
import { playSound } from "../../ui/sound/sound";
import { hiddenEditor, type SidebarItem } from "./sidebar-items";
import { leaveToTab } from "./to-tab";

const TABS = "(tabs)";

type Container = ReturnType<typeof useNavigationContainerRef>;

// The root stack: the navigator that holds the tabs and every pushed screen. Expo Router wraps it in one route of its own.
function rootStack(container: Container) {
  const root = container.getRootState();
  return root?.routes[0]?.state ?? root;
}

export function useSidebarPress(): (item: SidebarItem, pathname: string, params?: { kind: string }) => void {
  const router = useRouter();
  const container = useNavigationContainerRef();
  const frame = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (frame.current != null) cancelAnimationFrame(frame.current);
    },
    [],
  );

  return (item, pathname, params) => {
    if (pathname === item.path) return;
    playSound(item.screen ? "ui.open" : "ui.tab");
    const go = () => {
      const stack = rootStack(container);
      if (!item.screen) {
        // On the tabs already, the hub is only picked; from a pushed screen the stack is dismissed down to it.
        if (stack?.routes.length === 1 && stack.routes[0]?.name === TABS) router.navigate(item.path);
        else leaveToTab(router, item.path);
        return;
      }
      const tabs = stack?.routes.find((route) => route.name === TABS) ?? { name: TABS };
      // The whole state with new routes: the router mints the new screen's key. The container's types do not name the routes Expo Router generates.
      container.dispatch({ type: "RESET", payload: { ...stack, index: 1, routes: [tabs, { name: item.screen, params }] }, target: stack?.key } as never);
    };
    const stack = rootStack(container);
    const names = stack?.routes.map((route) => route.name) ?? [];
    const editor = draftIsDirty(getDeckDraft()) ? hiddenEditor(names) : -1;
    if (editor < 0) {
      go();
      return;
    }
    // Shown first, so it holds its removal again; the step follows once it has drawn.
    container.dispatch({ type: "POP", payload: { count: names.length - 1 - editor }, target: stack?.key } as never);
    frame.current = requestAnimationFrame(() => {
      frame.current = requestAnimationFrame(go);
    });
  };
}
