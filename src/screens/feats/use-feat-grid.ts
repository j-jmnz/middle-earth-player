// The grid of a Feats list and the column it sits in (docs/design-system-feats.md, Wide screens): the list's column is `useListGutter`'s (no wider than `cap` outside compact; a phone's list is the
// screen), and the grid's columns and seat are fitted to what is left of the measured width (grid-fit.ts). The first frame takes `seed` (a pane's width) or the window less the page inset, a phone too, so
// a phone's first frame already has its seat size.
import type { LayoutChangeEvent } from "react-native";

import { PAGE_INSET, roomWidth, type ColumnCap } from "../../ui/size-class";
import { useSizeClass } from "../../ui/use-size-class";
import { useListGutter } from "../nav/list-gutter";
import { gridFit, type GridFit } from "./grid-fit";

export function useFeatGrid(cap?: ColumnCap, seed?: number): { fit: GridFit; onLayout: (event: LayoutChangeEvent) => void; contentContainerStyle: { paddingLeft: number; paddingRight: number } | undefined } {
  const { size, s, width: windowWidth, large } = useSizeClass();
  const list = useListGutter(cap ?? "readable", PAGE_INSET, seed ?? Math.max(0, roomWidth(windowWidth, large, s) - 2 * PAGE_INSET * s));
  return { fit: gridFit((list.width - 2 * list.inset) / s, size), onLayout: list.onLayout, contentContainerStyle: list.contentContainerStyle };
}
