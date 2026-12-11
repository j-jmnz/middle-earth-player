// The grid of a Feats list and the column it sits in (docs/design-system-feats.md, Wide screens): the list measures its own width, centres its content in a column no wider than `cap` outside compact (a
// phone's list is the screen), and the grid's columns and seat are fitted to that column (grid-fit.ts). The first frame takes the window less the page inset, so it is already close.
import { useState } from "react";
import type { LayoutChangeEvent } from "react-native";

import { measuredWidth, READABLE } from "../../ui/size-class";
import { useSizeClass } from "../../ui/use-size-class";
import { gridFit, type GridFit } from "./grid-fit";

export function useFeatGrid(cap: number = READABLE, pageInset = 24): { fit: GridFit; onLayout: (event: LayoutChangeEvent) => void; contentContainerStyle: { paddingHorizontal: number } | undefined } {
  const { size, s, width: windowWidth } = useSizeClass();
  const [width, setWidth] = useState(() => Math.max(0, windowWidth - 2 * pageInset * s));
  const inset = size === "compact" ? 0 : Math.max(0, Math.floor((width - cap * s) / 2));
  return {
    fit: gridFit((width - 2 * inset) / s, size),
    onLayout: (event) => {
      const next = event.nativeEvent.layout.width;
      setWidth((current) => measuredWidth(current, next));
    },
    contentContainerStyle: inset > 0 ? { paddingHorizontal: inset } : undefined,
  };
}
