// A FlashList on a wide screen: its rows sit in a capped column (docs/design-system.md, Tablets), at the page inset beside a rail or
// sidebar and centred in a medium window. The list measures its own width and pads its content by `pads`, so a header or footer inside
// it keeps the column and the scrollbar stays at the list's edge. Compact returns no style at all, so a phone's list is the tree it
// was. Outside compact the width starts at the room beside the sidebar less the page inset (`pageInset`, PAGE_INSET for a Screen, 0 for
// one that is not inset), or `seed` when the list's room is known to be other (a pane), so the first frame is already in the column.
// `width` is the measured width, for a list that fits its rows to it (the Feats grid, use-feat-grid.ts).
import { useState } from "react";
import type { LayoutChangeEvent } from "react-native";

import { PAGE_INSET, gutter, measuredWidth, roomWidth, rowPads, sidePads, type ColumnCap } from "../../ui/size-class";
import { useSizeClass } from "../../ui/use-size-class";
import { seedWidth } from "./split-columns";

export function useListGutter(max: ColumnCap = "readable", pageInset = PAGE_INSET, seed?: number): {
  onLayout: (event: LayoutChangeEvent) => void;
  /** The list's width in screen points: measured, or the first frame's guess. */
  width: number;
  contentContainerStyle: { paddingLeft: number; paddingRight: number } | undefined;
  /** The room to spare on each side of a centred column, 0 in compact: the column is `width - 2 * inset` wide. */
  inset: number;
  /** The padding each side of the column: for a list whose full-width bands pad their own text (a sticky header). */
  pads: { left: number; right: number };
  /** For a list that is not inset (`pageInset` 0): the padding each of its rows takes. Undefined for an inset one. */
  rowPad: ReturnType<typeof rowPads>;
} {
  const { size, s, width: windowWidth, rail, large } = useSizeClass();
  const [width, setWidth] = useState(() => seed ?? seedWidth(size, roomWidth(windowWidth, large, s), s, pageInset));
  const inset = gutter(width, size, max, s);
  const pads = sidePads(inset, rail);
  return {
    inset,
    pads,
    rowPad: pageInset === 0 ? rowPads(inset, rail, PAGE_INSET * s) : undefined,
    width,
    onLayout: (event) => {
      const next = event.nativeEvent.layout.width;
      setWidth((current) => measuredWidth(current, next));
    },
    contentContainerStyle: inset > 0 ? { paddingLeft: pads.left, paddingRight: pads.right } : undefined,
  };
}
