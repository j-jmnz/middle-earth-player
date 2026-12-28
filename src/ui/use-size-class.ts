// The size class of the window, live (docs/design-system.md, Standard 8 and Tablets). The math is size-class.ts; this reads the window
// and the UI scale. Read it once per screen and branch on `size`, never on the device.
// Also where a control stands (docs/design-system.md, Tablets): outside compact a button or a filling Segmented is as wide as its words,
// unless a parent that sets its width (an action bar, a primary plate, the briefing's bar, the table) says to fill it.
import { createContext, createElement, useContext, useEffect, useState, type ReactNode } from "react";
import { Dimensions, useWindowDimensions, type ScaledSize } from "react-native";

import { fillsWidth, heightUnderKeyboard, isLargeWindow, isShortWindow, isSmallPhone, isSmallTable, isTabletScreen, settingLineStyles, showsRail, sizeClass, tabsAtSide, type ControlSlot, type SettingLine, type SizeClass } from "./size-class.ts";
import { useUiScale } from "./ui-scale.ts";

export type SizeInfo = { size: SizeClass; width: number; height: number; s: number; rail: boolean; sideTabs: boolean; large: boolean; short: boolean; small: boolean };

// The page's own height on the web, which a keyboard does not change; 0 elsewhere.
const pageHeight = (): number => (typeof document === "undefined" ? 0 : document.documentElement.clientHeight);

/** The window's size class with its width, height and scale; it changes as the window does (rotation, Split View, a fold). */
export function useSizeClass(): SizeInfo {
  const { width, height } = useWindowDimensions();
  const s = useUiScale();
  const size = sizeClass(width, s);
  const short = isShortWindow(height, s);
  // Without the keyboard, so the tabs do not move while the player types.
  const steady = heightUnderKeyboard(height, pageHeight());
  return { size, width, height, s, rail: showsRail(size), sideTabs: tabsAtSide(size, isShortWindow(steady, s)), large: isLargeWindow(width, height, s), short, small: isSmallPhone(width, steady, s) };
}

/** Whether the window is a small phone's on its side (size-class.ts, isSmallTable). */
export function useSmallTable(): boolean {
  const { height } = useWindowDimensions();
  return isSmallTable(heightUnderKeyboard(height, pageHeight()));
}

/** The window the table lays out in: its size, the phone's text size and whether it is a small phone's. */
export function useTableWindow(): { width: number; height: number; fontScale: number; small: boolean } {
  const { width, height, fontScale } = useWindowDimensions();
  return { width, height, fontScale, small: useSmallTable() };
}

/** Whether the screen is a tablet (its shorter side is 600 points or more); it follows a foldable opening and closing. */
export function useIsTablet(): boolean {
  const [tablet, setTablet] = useState(() => {
    const { width, height } = Dimensions.get("screen");
    return isTabletScreen(width, height);
  });
  useEffect(() => {
    const subscription = Dimensions.addEventListener("change", ({ screen }: { screen: ScaledSize }) => setTablet(isTabletScreen(screen.width, screen.height)));
    return () => subscription.remove();
  }, []);
  return tablet;
}

export const ControlSlotContext = createContext<ControlSlot>("page");

/** Everything inside keeps the width its parent gives it, at every window size. */
export function ParentWidth({ children }: { children: ReactNode }) {
  return createElement(ControlSlotContext.Provider, { value: "parent" }, children);
}

/** A setting row's styles outside compact and outside the table's panel, else null: the control stays under its words. */
export function useSettingLine(controlWidth?: number): SettingLine | null {
  const { size, s } = useSizeClass();
  const slot = useContext(ControlSlotContext);
  return fillsWidth(size, slot) ? null : settingLineStyles(s, controlWidth);
}
