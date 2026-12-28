// The measured width of a hub's grid outside compact (docs/design-system.md, Tablets): a grid takes its column count from the room it
// has and a target tile width (`columnsFor`), so a tile stops growing with the window. The first frame is seeded from the window.
import { useState } from "react";
import type { LayoutChangeEvent } from "react-native";

import { HUB_WIDE, PAGE_INSET, RAIL, measuredWidth, roomWidth } from "../../ui/size-class";
import { useSizeClass } from "../../ui/use-size-class";

/** The target width of a campaign's tile, and of a locked tile under it. */
export const CATALOG_TILE = 260;
/** A campaign tile's poster height beside a rail or sidebar. */
export const CATALOG_POSTER = 176;
/** The target width of a scenario's poster tile. */
export const SCENARIO_TILE = 150;

/** `width` is in screen points; `measure` is the grid's `onLayout`. */
export function useGridWidth(): { width: number; measure: (event: LayoutChangeEvent) => void } {
  const { s, width: windowWidth, sideTabs, large } = useSizeClass();
  const [width, setWidth] = useState(() => Math.min(HUB_WIDE * s, Math.max(0, roomWidth(windowWidth, large, s) - (sideTabs && !large ? RAIL * s : 0) - 2 * PAGE_INSET * s)));
  return {
    width,
    measure: (event) => {
      const next = event.nativeEvent.layout.width;
      setWidth((current) => measuredWidth(current, next));
    },
  };
}
