// The page's root font size and the block's side margin while the table is shown (fit-frame.tsx, which has the reasons). A page has one root font size, so the table's is the page's only
// while the table is the focused route.
import { useEffect, useLayoutEffect } from "react";
import { rem } from "nativewind";

import { tableSettings } from "../../../ui/table-settings";
import { REM_BASE, uiFactor } from "../../../ui/ui-scale";
import { SIDE_VAR } from "../../../ui/web/page-styles";

function holdPage(size: number, side: number): void {
  rem.set(size);
  document.documentElement.style.setProperty(SIDE_VAR, `${side}px`);
}

function releasePage(): void {
  rem.set(REM_BASE * uiFactor(tableSettings.getState().settings.uiScale));
  document.documentElement.style.removeProperty(SIDE_VAR);
}

/**
 * Takes the page's root size (`size`, in points) and the margin's width (`side`) while the table is the focused route, and gives the root size back to the Text size's when a screen is
 * pushed over the table, when the table hides (React Activity) and when it unmounts: the layout effect and its cleanup run before paint, in the commit that pushes the screen, so no
 * frame draws a screen at the other's size. A passive effect sets it once more, after the root layout's layout effect (which sets the Text size's when that changes, and runs
 * after this one's in the same commit), so the table's size wins there.
 */
export function usePageSize(size: number, side: number, focused: boolean): void {
  useLayoutEffect(() => {
    if (!focused) return;
    holdPage(size, side);
    return releasePage;
  }, [focused, size, side]);
  useEffect(() => {
    if (focused) holdPage(size, side);
  }, [focused, size, side]);
}
