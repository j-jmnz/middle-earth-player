// This device's screen and the interface size it starts at (default-scale.ts, `screenUiScale`): the screen, not the window, so Split View or a small
// browser window on a computer does not count as a phone. The root layout hands the screen to the settings store, which stays free of react-native.
import { Dimensions } from "react-native";

import { screenUiScale, type ScreenSize } from "./default-scale";
import type { UiScaleOption } from "../../ui/table-settings";

/** The screen's sides in points. */
export function deviceScreen(): ScreenSize {
  const { width, height } = Dimensions.get("screen");
  return { width, height };
}

/** Small on a phone, Medium on any other screen. */
export function deviceUiScale(): UiScaleOption {
  const { width, height } = deviceScreen();
  return screenUiScale(width, height);
}
