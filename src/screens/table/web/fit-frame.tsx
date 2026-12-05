// The table's wide-window frame on the web and the desktop (docs/design-system-table.md, Wide window; table-fit.ts has the numbers). The table below it reads the UI scale from
// the context, the safe-area insets from their context and NativeWind's rem from the page's root font size, so a larger scale, a side margin as an inset and a root size set
// here draw the same table larger and centred, with nothing in it changed. The Backdrop's fog is the screen's and stays full width.
// A page has one root font size, so the fitted one is the page's only while the table is the focused route: a screen pushed over it (Settings, a card's details) gets the Text size's
// at the commit that pushes it, and the table's popovers and sheets, which render at the page's root, are drawn at the fitted size. The same lifecycle holds the block's side margin
// for the page stylesheet (ui/web/page-styles.ts, the fade into the margin).
import type { ReactNode } from "react";
import { useWindowDimensions } from "react-native";
import { useIsFocused } from "expo-router";
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context";
import { useStore } from "zustand";

import { FitFactorContext } from "../../../ui/web/fit-factor";
import { keyPrefs } from "../../../ui/web/key-prefs";
import { fitInsets, tableFit } from "../../../ui/web/table-fit";
import { usePageSize } from "./page-size";
import { REM_BASE, UiScaleContext, useUiScale } from "../../../ui/ui-scale";

export function FitFrame({ children }: { children: ReactNode }) {
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const s = useUiScale();
  const on = useStore(keyPrefs, (state) => state.prefs.fit);
  const fit = tableFit(window.width, window.height, on);
  const fitted = s * fit.factor;
  const focused = useIsFocused();
  usePageSize(REM_BASE * fitted, fit.side, focused);
  // The providers stay in the tree whatever the fit, so a resize across the 1280 x 720 line never remounts the table; with the fit off or a small window they hand down what they were given.
  return (
    <FitFactorContext.Provider value={fit.factor}>
      <UiScaleContext.Provider value={fitted}>
        <SafeAreaInsetsContext.Provider value={fitInsets(insets, fit)}>{children}</SafeAreaInsetsContext.Provider>
      </UiScaleContext.Provider>
    </FitFactorContext.Provider>
  );
}
