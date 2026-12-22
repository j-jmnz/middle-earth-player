// The interface size the desktop app starts at on a handheld PC with none stored (docs/design-system.md, Settings; store.canvaskit.ts): its 7 or 8 inch screen draws a point about three quarters of a phone's.
import type { UiScaleOption } from "../../../ui/table-settings.ts";
import { defaultUiScale } from "../default-scale.ts";

/** One step over the size the window alone suits. */
export function handheldUiScale(width: number, height: number): UiScaleOption {
  return defaultUiScale(width, height) === "medium" ? "large" : "xlarge";
}
