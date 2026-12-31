// The table's keys on the web and the desktop: the phone's use-table-back.ts (metro.config.js serves this file in its place on the web platform only, and it imports the
// phone's by its own name) with the computer's shortcuts (src/ui/web/table-shortcuts.ts; docs/design-system-table.md, Pointer and keys). Where each key goes is
// web/table-key-route.ts: Escape and Undo run the phone's handler as they are (Z only while Keyboard shortcuts is on), Space and 1 to 9 press a dock's buttons
// (play/choice/dock/web/dock-slots.ts) or the quest advance screen's Progress, ? opens the shortcut list, S the Pauses panel, L the Log panel, and the arrows, Enter and the others act on the drawn hand
// (play/canvas/web/hand-keys.ts); a gamepad's buttons come through the same route (play/canvas/web/pad-table.ts); the Enter after the hand's Enter presses the sheet it opened. It also gives the web a working Alert.alert (src/ui/web/alert.ts), which the table menu's Resign asks through.
import { useEffect, useEffectEvent } from "react";
import { useStore } from "zustand";
import { Alert } from "react-native";

import type { KeyInput } from "../../ui/key-shortcuts";
import { webAlert } from "../../ui/web/alert";
import { askOnPage } from "../../ui/web/page-ask-store";
import { keyPrefs } from "../../ui/web/key-prefs";
import { shortcutSheet } from "../../ui/web/shortcut-sheet-store";
import { stopsAskOpen, stopsPanel, tableAdvance } from "../../ui/web/stops-store";
import { tableKey, type TableKey } from "../../ui/web/table-shortcuts";
import { playLayers } from "../../play/chrome/back-steps";
import { coverDocks, pressDock, type DockSlot } from "../../play/choice/dock/web/dock-slots";
import { relayed } from "../../play/canvas/table-keys";
import { endConfirm, handState, registerHandGate, runHand } from "../../play/canvas/web/hand-keys";
import { pickLoneZone, registerPadRoute, type PadFront } from "../../play/canvas/web/pad-table";
import type { BackLayers } from "../../play/chrome/back";
import { routeKey, tableOpen } from "./web/table-key-route";
import { revealWaitStore } from "../../play/motion/reveal-wait-store";
import { useTableBack as usePhoneTableBack, type TableBackArgs } from "./use-table-back.ts";

export type { TableBackArgs };

// react-native-web's Alert.alert does nothing; the browser's boxes, or a sheet of the page for a gamepad, answer it here, once, when the table's module is first evaluated.
Object.assign(Alert, { alert: webAlert(globalThis, askOnPage) });

// The table's moment as the route reads it. The layers are the ones the phone's file builds for Back and Undo (use-table-back.ts, peel and undoByKey); this copy
// cannot share them, since the phone's file stays as it is.
function momentOf(a: TableBackArgs): { advance: { shown: boolean; asks: boolean }; layers: BackLayers } {
  const o = a.open;
  const layers = { ...playLayers(a.store), menuOpen: o.menu, moreOpen: o.more, linesOpen: o.lines, previewOpen: o.preview, readingOpen: o.reading, overlayOpen: o.overlay, panelOpen: o.panel };
  return { advance: { shown: a.advance.shown != null, asks: a.advance.asks }, layers };
}

type Phone = (event: { nativeEvent: KeyInput }) => void;

function onKey(a: TableBackArgs, event: { nativeEvent: KeyInput }, phone: Phone): void {
  const hand = handState();
  run(a, tableKey(event.nativeEvent, keyPrefs.getState().prefs.shortcuts, hand.keyed, hand.confirms, hand.open), relayed(event.nativeEvent), () => phone(event), phone);
}

// A gamepad's button (play/canvas/web/pad-table.ts), which runs with Keyboard shortcuts off too. The phone's handler takes Undo as Ctrl+Z.
function onPad(a: TableBackArgs, key: TableKey, phone: Phone): void {
  run(a, key, true, () => phone({ nativeEvent: key.kind === "undo" ? { key: "z", ctrlKey: true } : { key: "Escape" } }), phone);
}

// What stands in front of the table and takes the pad's A.
function frontOf(a: TableBackArgs): PadFront {
  const { advance, layers } = momentOf(a);
  // A menu, a preview or a panel over the table has rows of its own to press.
  if (layers.menuOpen || layers.previewOpen || layers.readingOpen) return null;
  if (layers.spotlightOpen) return "skip";
  if (advance.shown) return advance.asks ? null : "advance";
  return revealWaitStore.getState().next != null && tableOpen({ advance, layers }) ? "reveal" : null;
}

// A button of the dock by its key. While the primary waits for the one zone a card can go into, its key picks that zone, so Enter, Enter goes on to the payment.
function pressAnswer(slot: DockSlot): void {
  if (!pressDock(slot) && slot === "primary") pickLoneZone();
}

function run(a: TableBackArgs, key: TableKey | null, isRelayed: boolean, itself: () => void, phone: Phone): void {
  // Enter's confirm is used once, whether it pressed the primary or found the sheet gone.
  if (key?.kind === "confirm") endConfirm();
  const route = routeKey(key, {
    relayed: isRelayed,
    sheetOpen: shortcutSheet.getState().open || stopsAskOpen(),
    pausesOpen: stopsPanel.getState().open,
    logOpen: a.log.open,
    revealWaits: revealWaitStore.getState().next != null,
    ...momentOf(a),
  });
  if (route == null) return;
  if (route.kind === "phone") itself();
  else if (route.kind === "back") phone({ nativeEvent: { key: "Escape" } });
  else if (route.kind === "help") shortcutSheet.getState().set(true);
  else if (route.kind === "stops") stopsPanel.getState().set(!stopsPanel.getState().open);
  else if (route.kind === "log") (a.log.open ? a.close.reading : a.log.show)();
  else if (route.kind === "progress") a.advance.close();
  else if (route.kind === "reveal") revealWaitStore.getState().next?.();
  else if (route.kind === "hand") runHand(route.act);
  else pressAnswer(route.kind === "confirm" ? "primary" : route.slot);
}

/** Registers the hardware Back and returns the root's `onKeyDown`, with the computer's keys. */
export function useTableBack(a: TableBackArgs): (event: { nativeEvent: KeyInput }) => void {
  const phone = usePhoneTableBack(a);
  // The hand's gate (play/canvas/web/hand-keys.ts) reads the table as it is when a key comes, through an effect event, so it registers once.
  const open = useEffectEvent(() => tableOpen(momentOf(a)));
  useEffect(() => registerHandGate(() => open()), []);
  // A gamepad's buttons run the same route, read as the table is when one comes.
  const pad = useEffectEvent((key: TableKey) => onPad(a, key, phone));
  const front = useEffectEvent(() => frontOf(a));
  useEffect(() => registerPadRoute({ run: (key) => pad(key), front: () => front() }), []);
  // The quest advance screen takes Space for its Continue while its stage asks nothing, so the table's dock under it wears no key labels (dock-slots.ts).
  // A sheet the hand's Enter opened and the player closed another way (Cancel, a click) leaves no confirm for the next Enter.
  const overlay = a.open.overlay;
  useEffect(() => {
    if (!overlay) endConfirm();
  }, [overlay]);
  // The first-game question about Stops waits for the quest advance screen to go (play/chrome/web/stops-ask.tsx).
  // `held` covers the moments a spotlight holds an arriving advance, when `shown` is still null.
  const advanceUp = a.advance.shown != null || a.advance.held;
  useEffect(() => {
    tableAdvance.getState().set(advanceUp);
    return () => tableAdvance.getState().set(null);
  }, [advanceUp]);
  // A revealed card that waits for a tap takes Space for its Continue too.
  const revealWaits = useStore(revealWaitStore, (state) => state.next != null);
  const covered = (a.advance.shown != null && !a.advance.asks) || revealWaits;
  useEffect(() => {
    coverDocks(covered);
    return () => coverDocks(false);
  }, [covered]);
  return (event) => onKey(a, event, phone);
}
