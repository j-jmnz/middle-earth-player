// Archive and Restore act at once and can be taken back from the toast (docs/design-system.md, History): History's Manage band and the
// hubs' More menus (campaign/run-menu.tsx) both go through here, so the toast and its Undo read the same everywhere.
import { showToast } from "../kit/toast";

/** Runs `act`, shows the list again and says `text` in a toast whose Undo runs `undo` and shows the list again. */
export function actWithUndo(text: string, act: () => void, undo: () => void, refresh: () => void): void {
  act();
  refresh();
  showToast(text, {
    undo: () => {
      undo();
      refresh();
    },
  });
}
