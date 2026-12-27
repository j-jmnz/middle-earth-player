// The list's row a player opened a scenario from, put back where it stood once they return (docs/design-system.md, The music pages). A first pick adds the scenario to Your choices over the
// list, and a wide window mounts the list again, so the scroll's own offset would not do: the row is measured as it is opened and again on the way back.
import { useCallback, useRef, type ComponentRef, type RefObject } from "react";
import { Platform, type Pressable, type ScrollView } from "react-native";
import { useFocusEffect } from "expo-router";

import { useReaderMode } from "../../../ui/screen-reader";
import { focusNode, SETTLE_MS } from "../../../ui/use-reader-focus";

type RowNode = ComponentRef<typeof Pressable>;
type Scroll = RefObject<ComponentRef<typeof ScrollView> | null>;

/** The row, and how far under the scroll's top it stood. */
export type OpenedRow = { key: string; top: number };

function measureTop(row: RowNode, scroll: ComponentRef<typeof ScrollView>, then: (inContent: number) => void): void {
  const inner = scroll.getInnerViewRef();
  if (inner) row.measureLayout(inner, (_left: number, y: number, _width: number, height: number) => (height > 0 ? then(y) : undefined), () => undefined);
}

function focusRow(row: RowNode): void {
  // The web's focus takes options react-native does not type. The row is already in view, so the page must not move to show it.
  if (Platform.OS === "web") (row as unknown as { focus: (options: { preventScroll: boolean }) => void }).focus({ preventScroll: true });
}

/** `rowRef(key)` goes on each row, and `open(key, go)` in its press. `opened` is the caller's, so it outlives a list that a wide window swaps for the scenario. */
export function useOpenedRow(scrollRef: Scroll, openedRef: RefObject<OpenedRow | null>) {
  const rows = useRef(new Map<string, RowNode>());
  const reader = useReaderMode();
  const rowRef = (key: string) => (node: RowNode | null) => {
    if (node) rows.current.set(key, node);
    else rows.current.delete(key);
  };
  const open = (key: string, go: () => void) => {
    const row = rows.current.get(key);
    const frame = scrollRef.current?.getNativeScrollRef();
    if (!row || !frame) return go();
    // Read before the list goes: a wide window takes it out as the scenario opens.
    row.measureInWindow((_x: number, rowTop: number) =>
      frame.measureInWindow((_left: number, scrollTop: number) => {
        openedRef.current = { key, top: rowTop - scrollTop };
        go();
      }),
    );
  };
  useFocusEffect(
    useCallback(() => {
      const opened = openedRef.current;
      const row = opened ? rows.current.get(opened.key) : undefined;
      const scroll = scrollRef.current;
      openedRef.current = null;
      if (!opened || !row || !scroll) return;
      measureTop(row, scroll, (y) => scroll.scrollTo({ y: Math.max(0, y - opened.top), animated: false }));
      focusRow(row);
      if (!reader) return;
      const timer = setTimeout(() => focusNode(row), SETTLE_MS);
      return () => clearTimeout(timer);
    }, [openedRef, scrollRef, reader]),
  );
  return { rowRef, open };
}
