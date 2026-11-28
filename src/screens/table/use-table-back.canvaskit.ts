// The table's keys on the web and the desktop: the phone's use-table-back.ts (metro.config.js serves this file in its place on the web platform only, and it imports the
// phone's by its own name) with the computer's shortcuts (src/ui/web/table-shortcuts.ts; docs/design-system-table.md, Pointer and keys). Where each key goes is
// web/table-key-route.ts: Escape and Undo run the phone's handler as they are (Z only while Keyboard shortcuts is on), Space and 1 to 9 press a dock's buttons
// (play/choice/dock/web/dock-slots.ts) or the quest advance screen's Progress, ? opens the shortcut list, and the arrows, Enter and the others act on the drawn hand
// (play/canvas/web/hand-keys.ts). It also gives the web a working Alert.alert (src/ui/web/alert.ts), which the table menu's Resign asks through.
import { Alert } from "react-native";

import type { KeyInput } from "../../ui/key-shortcuts";
import { webAlert } from "../../ui/web/alert";
import { keyPrefs } from "../../ui/web/key-prefs";
import { shortcutSheet } from "../../ui/web/shortcut-sheet-store";
import { tableKey } from "../../ui/web/table-shortcuts";
import { playLayers } from "../../play/chrome/back-steps";
import { pressDock } from "../../play/choice/dock/web/dock-slots";
import { relayed } from "../../play/canvas/table-keys";
import { handState, runHand } from "../../play/canvas/web/hand-keys";
import { routeKey } from "./web/table-key-route";
import { useTableBack as usePhoneTableBack, type TableBackArgs } from "./use-table-back.ts";

export type { TableBackArgs };

// react-native-web's Alert.alert does nothing; the browser's boxes answer it here, once, when the table's module is first evaluated.
Object.assign(Alert, { alert: webAlert(globalThis) });

function onKey(a: TableBackArgs, event: { nativeEvent: KeyInput }, phone: (event: { nativeEvent: KeyInput }) => void): void {
  const o = a.open;
  // The layers the phone's file builds for Back and Undo (use-table-back.ts, peel and undoByKey); this copy cannot share them, since the phone's file stays as it is.
  const layers = { ...playLayers(a.store), menuOpen: o.menu, moreOpen: o.more, linesOpen: o.lines, previewOpen: o.preview, readingOpen: o.reading, overlayOpen: o.overlay, panelOpen: o.panel };
  const route = routeKey(tableKey(event.nativeEvent, keyPrefs.getState().prefs.shortcuts, handState().keyed), {
    relayed: relayed(event.nativeEvent),
    sheetOpen: shortcutSheet.getState().open,
    advance: { shown: a.advance.shown != null, asks: a.advance.asks },
    layers,
  });
  if (route == null) return;
  if (route.kind === "phone") phone(event);
  else if (route.kind === "help") shortcutSheet.getState().set(true);
  else if (route.kind === "progress") a.advance.close();
  else if (route.kind === "hand") runHand(route.act);
  else pressDock(route.slot);
}

/** Registers the hardware Back and returns the root's `onKeyDown`, with the computer's keys. */
export function useTableBack(a: TableBackArgs): (event: { nativeEvent: KeyInput }) => void {
  const phone = usePhoneTableBack(a);
  return (event) => onKey(a, event, phone);
}
