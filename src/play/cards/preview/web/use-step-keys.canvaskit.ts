// Left and Right on a hand card shown large, on the web and the desktop (docs/design-system-table.md, Pointer and keys; user request, issue #786): the hand's own
// keys take none under a preview (play/canvas/web/hand-keys.ts), so the preview listens itself. A held arrow runs along, as on the hand. The Keyboard shortcuts
// setting turns it off with the hand's other keys.
import { useEffect, useEffectEvent } from "react";

import { tableKey } from "../../../../ui/web/table-shortcuts.ts";
import { keyPrefs } from "../../../../ui/web/key-prefs.ts";
import { shown } from "../../../../ui/web/shown.ts";

export function useStepKeys(step: ((by: number) => void) | null): void {
  const on = step != null;
  const run = useEffectEvent((by: number) => step?.(by));
  useEffect(() => {
    if (!on) return;
    const listener = (event: KeyboardEvent) => {
      const key = tableKey(event, keyPrefs.getState().prefs.shortcuts);
      if (event.defaultPrevented || key?.kind !== "hand" || (key.act !== "prev" && key.act !== "next")) return;
      // A preview on a table that is hidden under a pushed screen takes nothing: the key is that screen's.
      const table = document.querySelector('[data-testid="table"]');
      if (!table || !shown(table)) return;
      event.preventDefault();
      run(key.act === "next" ? 1 : -1);
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [on]);
}
