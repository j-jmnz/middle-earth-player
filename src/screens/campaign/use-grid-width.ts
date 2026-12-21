// The measured width of a hub's grid outside compact (docs/design-system.md, Tablets): a grid takes its column count from the room it
// has and a target tile width (`columnsFor`), so a tile stops growing with the window. The first frame is seeded from the window.
import { useState } from "react";
import type { LayoutChangeEvent } from "react-native";

import { PAGE_INSET, RAIL, measuredWidth, roomWidth } from "../../ui/size-class";
import { useSizeClass } from "../../ui/use-size-class";

/** The widest a hub's content gets beside a rail or sidebar, in logical points: six catalogue tiles across. */
export const HUB_WIDE = 1680;
/** The target width of a campaign's tile, and of another run and a locked tile under it. */
export const CATALOG_TILE = 260;
/** The target width of a scenario's poster tile. */
export const SCENARIO_TILE = 150;

/** `width` is in screen points; `measure` is the grid's `onLayout`. `seed` false starts at 0, one column, for a grid in a side column. */
export function useGridWidth(seed = true): { width: number; measure: (event: LayoutChangeEvent) => void } {
  const { s, width: windowWidth, rail, large } = useSizeClass();
  const [width, setWidth] = useState(() => (seed ? Math.min(HUB_WIDE * s, Math.max(0, roomWidth(windowWidth, large, s) - (rail && !large ? RAIL * s : 0) - 2 * PAGE_INSET * s)) : 0));
  return {
    width,
    measure: (event) => {
      const next = event.nativeEvent.layout.width;
      setWidth((current) => measuredWidth(current, next));
    },
  };
}
