// Keeps one row of a scroll where it was on the screen across a change that reflows the whole scroll (docs/design-system-table.md, Reading panels: the table settings' Text and button
// size, which resizes every row above it). The caller calls `hold` as the change is made; each layout event that follows (the row's, its group's, the content's) scrolls so the row's top
// is where it was on the screen (the scroll's own window moves when the panel's frame and the title above it grow), and the first scroll the player makes lets go. The layout events drive it: there is no timer to cancel.
import { useRef, type ComponentRef } from "react";
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, ScrollView, View } from "react-native";

type Held = {
  // Where the scroll is, where its window starts on the screen (the panel's top in the window, measured at each of its layouts, plus the scroll's top in the panel) and how tall it is, how tall its content is, and where the row is in the content: its group's top plus its own top in the group.
  scrollY: number;
  panelY: number;
  viewY: number;
  viewHeight: number;
  contentHeight: number;
  groupY: number;
  rowY: number;
  // The row's top on the screen to keep, or null while nothing is held; `target` is the scroll the last layout event asked for.
  keep: number | null;
  target: number;
};

/** The scroll position that puts the row's top at `keep` on the screen, within what the content allows and never above the scroll's window. */
export function keptScroll(at: Pick<Held, "panelY" | "viewY" | "viewHeight" | "contentHeight" | "groupY" | "rowY">, keep: number): number {
  const most = Math.max(0, at.contentHeight - at.viewHeight);
  const below = Math.max(0, keep - at.panelY - at.viewY);
  return Math.min(most, Math.max(0, at.groupY + at.rowY - below));
}

export function useKeepRow() {
  const panel = useRef<ComponentRef<typeof View>>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const held = useRef<Held>({ scrollY: 0, panelY: 0, viewY: 0, viewHeight: 0, contentHeight: 0, groupY: 0, rowY: 0, keep: null, target: 0 });
  const restore = () => {
    const at = held.current;
    if (at.keep === null) return;
    at.target = keptScroll(at, at.keep);
    scroll.current?.scrollTo({ y: at.target, animated: false });
  };
  return {
    panel,
    scroll,
    /** Call as the change is made: the row's place in the window now is the place to keep. */
    hold: () => {
      const at = held.current;
      at.keep = at.panelY + at.viewY + at.groupY + at.rowY - at.scrollY;
      at.target = at.scrollY;
    },
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const at = held.current;
      at.scrollY = event.nativeEvent.contentOffset.y;
      // A scroll to anywhere but where the last layout put it is the player's: the row is let go.
      if (at.keep !== null && Math.abs(at.scrollY - at.target) > 1) at.keep = null;
    },
    // The panel's frame moves with the text size, and a layout event says only where the panel is in the frame: its place in the window is measured. The answer comes after the event,
    // and after the panel is gone it finds no scroll to move.
    onPanelLayout: () => {
      panel.current?.measureInWindow((_x, y) => {
        held.current.panelY = y;
        restore();
      });
    },
    onViewLayout: (event: LayoutChangeEvent) => {
      held.current.viewY = event.nativeEvent.layout.y;
      held.current.viewHeight = event.nativeEvent.layout.height;
      restore();
    },
    onContentSize: (_width: number, height: number) => {
      held.current.contentHeight = height;
      restore();
    },
    onGroupLayout: (event: LayoutChangeEvent) => {
      held.current.groupY = event.nativeEvent.layout.y;
      restore();
    },
    onRowLayout: (event: LayoutChangeEvent) => {
      held.current.rowY = event.nativeEvent.layout.y;
      restore();
    },
  };
}
