// When a progression screen has two columns (docs/design-system.md, Progression): a window wider than it is tall and wide enough for two columns of reading (a phone in landscape, a tablet in landscape),
// or a tall expanded window (a large tablet on its end) where each of two columns beside the rail or sidebar keeps the main column's minimum. Pure, so a test reads it in Node.
import { isLargeWindow, PAGE_INSET, PANE_GAP, RAIL, SIDEBAR, sizeClass } from "../../ui/size-class";
import { MIN_MAIN } from "../nav/split-columns";

const TWO_COLUMNS_MIN = 640;

export function twoColumns({ width, height, s }: { width: number; height: number; s: number }): boolean {
  if (width > height) return width >= TWO_COLUMNS_MIN * s;
  if (sizeClass(width, s) !== "expanded") return false;
  const room = width / s - (isLargeWindow(width, height, s) ? SIDEBAR : RAIL) - 2 * PAGE_INSET - PANE_GAP;
  return room / 2 >= MIN_MAIN;
}
