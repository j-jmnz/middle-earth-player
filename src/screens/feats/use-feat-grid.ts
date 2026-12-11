// The grid of a Feats list and the column it sits in (docs/design-system-feats.md, Wide screens): the list's centred column is `useListGutter`'s (no wider than `cap` outside compact; a phone's list is the
// screen), and the grid's columns and seat are fitted to what is left of the measured width (grid-fit.ts). The first frame takes `seed` (a pane's width) or the window less the page inset, a phone too, so
// a phone's first frame already has its seat size.
import type { LayoutChangeEvent } from "react-native";

import type { ColumnCap } from "../../ui/size-class";
import { useSizeClass } from "../../ui/use-size-class";
import { useListGutter } from "../nav/list-gutter";
import { gridFit, type GridFit } from "./grid-fit";

/** The page inset of a Screen, each side. */
const PAGE_INSET = 24;

export function useFeatGrid(cap?: ColumnCap, seed?: number): { fit: GridFit; onLayout: (event: LayoutChangeEvent) => void; contentContainerStyle: { paddingHorizontal: number } | undefined } {
  const { size, s, width: windowWidth } = useSizeClass();
  const list = useListGutter(cap ?? "readable", PAGE_INSET, seed ?? Math.max(0, windowWidth - 2 * PAGE_INSET * s));
  return { fit: gridFit((list.width - 2 * list.inset) / s, size), onLayout: list.onLayout, contentContainerStyle: list.contentContainerStyle };
}
