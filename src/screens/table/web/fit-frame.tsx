// The table's wide-window frame on the web and the desktop (docs/design-system-table.md, Wide window; table-fit.ts has the numbers). The table below it reads the UI scale from
// the context, the safe-area insets from their context and NativeWind's rem from the page's root font size, so a larger scale, a side margin as an inset and a root size set
// here draw the same table larger and centred, with nothing in it changed. The Backdrop's fog is the screen's and stays full width.
import { useEffect, useLayoutEffect, type ReactNode } from "react";
import { useWindowDimensions } from "react-native";
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context";
import { rem } from "nativewind";
import { useStore } from "zustand";

import { tableSettings } from "../../../ui/table-settings";
import { keyPrefs } from "../../../ui/web/key-prefs";
import { tableFit } from "../../../ui/web/table-fit";
import { REM_BASE, UiScaleContext, uiFactor, useUiScale } from "../../../ui/ui-scale";

// Sets the root size while the table is shown and gives it back to the Text size when it hides (React Activity runs the cleanup). A passive effect follows the root layout's own
// (its layout effect runs after this one's in the same commit), so the table's size wins there.
function useRootSize(size: number): void {
  useLayoutEffect(() => {
    rem.set(size);
  }, [size]);
  useEffect(() => {
    rem.set(size);
    return restoreRootSize;
  }, [size]);
}

function restoreRootSize(): void {
  rem.set(REM_BASE * uiFactor(tableSettings.getState().settings.uiScale));
}

export function FitFrame({ children }: { children: ReactNode }) {
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const s = useUiScale();
  const on = useStore(keyPrefs, (state) => state.prefs.fit);
  const fit = tableFit(window.width, window.height, on);
  const fitted = s * fit.factor;
  useRootSize(REM_BASE * fitted);
  // The providers stay in the tree whatever the fit, so a resize across the 1280 x 720 line never remounts the table; with the fit off or a small window they hand down what they were given.
  const inset = { ...insets, left: insets.left + fit.side, right: insets.right + fit.side };
  return (
    <UiScaleContext.Provider value={fitted}>
      <SafeAreaInsetsContext.Provider value={inset}>{children}</SafeAreaInsetsContext.Provider>
    </UiScaleContext.Provider>
  );
}
