// The browser windows the wide-window tests read (src/ui/web/table-fit.test.ts, src/screens/table/wide-window.test.ts): a phone's landscape, the base window, a laptop's viewport (1366 x 657 is a 1366 x 768 screen less the
// browser's bars), the full-HD and larger screens, and two wider than 16:9. And the four Text sizes, the other axis of every wide-window number.
import { UI_SCALES } from "../../src/ui/ui-scale.ts";

export const WINDOWS: readonly (readonly [number, number])[] = [[844, 390], [1280, 720], [1366, 657], [1366, 768], [1920, 1080], [2560, 1440], [3440, 1440], [3840, 2160], [2560, 1080]];
export const TEXT_SCALES: readonly number[] = [UI_SCALES.small, UI_SCALES.medium, UI_SCALES.large, UI_SCALES.xlarge];
