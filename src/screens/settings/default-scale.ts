// The interface size a profile starts at when it has stored none (docs/design-system.md, Settings). A phone starts at Small and every other screen at Medium
// (`screenUiScale`, store.ts; user instruction, 2026-12-05). The desktop build goes by its window instead (`defaultUiScale`, store.canvaskit.ts): a big window shows
// the table small at Medium, so it starts at the step the window suits, which is then stored. A stored value (the player's, or the first launch's) is never replaced.
import { isTabletScreen } from "../../ui/size-class.ts";
import { UI_SCALE_OPTIONS, type UiScaleOption } from "../../ui/table-settings.ts";

/** The window, in points, from which a first launch starts at Large. */
export const LARGE_FROM = { width: 1600, height: 900 } as const;

/** The window, in points, from which a first launch starts at Extra large. */
export const XLARGE_FROM = { width: 2400, height: 1350 } as const;

/** The interface size a window suits: Medium, Large from 1600 by 900, Extra large from 2400 by 1350. */
export function defaultUiScale(width: number, height: number): UiScaleOption {
  if (width >= XLARGE_FROM.width && height >= XLARGE_FROM.height) return "xlarge";
  if (width >= LARGE_FROM.width && height >= LARGE_FROM.height) return "large";
  return "medium";
}

/** A screen's sides in points (`Dimensions.get("screen")`). */
export type ScreenSize = { width: number; height: number };

/** The interface size a screen suits, by its sides in points: Small on a phone (a shorter side under 600), Medium on a tablet or a computer. */
export function screenUiScale(width: number, height: number): UiScaleOption {
  return isTabletScreen(width, height) ? "medium" : "small";
}

/** Whether stored settings already hold an interface size: the player (or the first launch) has chosen. */
export function hasStoredScale(stored: unknown): boolean {
  return stored != null && typeof stored === "object" && UI_SCALE_OPTIONS.some((option) => option === (stored as { uiScale?: unknown }).uiScale);
}
