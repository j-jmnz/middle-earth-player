// Where a key goes at the table on the web and the desktop (use-table-back.canvaskit.ts runs the answer; docs/design-system-table.md, Pointer and keys). Pure, so a test
// reads every branch. Escape and Undo are the phone's handler's own. Space, 1 to 9, S, L and ? run only as play/canvas/table-keys.ts relays them, so a control's own Space is
// never run twice, and nothing runs while the shortcut list or the first-game question is open (`sheetOpen`). A dock key runs only where a click could press the button: the quest advance screen's (Space is its
// Progress when its stage asks nothing, and the numbers do nothing then) while it is up and no card preview, reading panel or menu stands over it; otherwise the
// table's while no spotlight, scrub, menu, popover, preview or reading panel is over it (a question open over the table keeps its dock and its Cancel). The hand's
// keys (play/canvas/web/hand-keys.ts) run on the same terms as the table's dock (`tableOpen`, which is also the hand's gate, so the relay takes no key the
// hand would not run). An arrow up or down under a card preview is Escape's Back (`back`), relayed or not.
import { backStep, undoAllowed, type BackLayers } from "../../../play/chrome/back.ts";
import type { DockSlot } from "../../../play/choice/dock/web/dock-slots.ts";
import type { HandAct, TableKey } from "../../../ui/web/table-shortcuts.ts";

export type KeyRoute = { kind: "phone" } | { kind: "back" } | { kind: "help" } | { kind: "stops" } | { kind: "log" } | { kind: "progress" } | { kind: "reveal" } | { kind: "dock"; slot: DockSlot } | { kind: "hand"; act: HandAct } | { kind: "confirm" };

export type KeyMoment = {
  // The relay sent this key (table-keys.ts, relayed).
  relayed: boolean;
  sheetOpen: boolean;
  advance: { shown: boolean; asks: boolean };
  layers: BackLayers;
  // A revealed card waits for a tap on its Continue (play/motion/reveal-wait-store.ts).
  revealWaits?: boolean;
  // The reading panel that is open is the Pauses panel (src/ui/pauses/panel-store.ts).
  pausesOpen?: boolean;
  // The reading panel that is open is the Log panel.
  logOpen?: boolean;
};

/** Whether the table's own dock and hand take keys: no quest advance screen and no spotlight, scrub, menu, popover, preview or reading panel over the table. */
export function tableOpen(now: Pick<KeyMoment, "advance" | "layers">): boolean {
  return !now.advance.shown && undoAllowed({ ...now.layers, overlayOpen: false });
}

/** What a table key does now, or null when it does nothing. */
export function routeKey(key: TableKey | null, now: KeyMoment): KeyRoute | null {
  if (key == null || now.sheetOpen) return null;
  if (key.kind === "escape" || key.kind === "undo") return { kind: "phone" };
  // An arrow up or down closes the card preview as Escape does, when the preview is the layer Back would close.
  if (key.kind === "unlook") return backStep(now.layers) === "closePreview" ? { kind: "back" } : null;
  if (!now.relayed) return null;
  if (key.kind === "help") return { kind: "help" };
  // The hand is the table's: under the quest advance screen or a layer over the table no key reaches it, as no pointer does.
  const open = tableOpen(now);
  // S opens the Pauses panel on the dock's terms: not under the quest advance screen or a layer over the table. It closes the panel while the panel is the layer Back would close.
  if (key.kind === "stops") return open || (now.pausesOpen === true && backStep(now.layers) === "closeReading") ? { kind: "stops" } : null;
  // L opens and closes the Log panel on the same terms.
  if (key.kind === "log") return open || (now.logOpen === true && backStep(now.layers) === "closeReading") ? { kind: "log" } : null;
  if (key.kind === "hand") return open ? { kind: "hand", act: key.act } : null;
  // The Enter after the one that opened the raised card's sheet presses that sheet's primary, only while the sheet is still open over the table.
  if (key.kind === "confirm") return open && now.layers.overlayOpen ? { kind: "confirm" } : null;
  // While a revealed card waits for a tap, Space is its Continue and the numbers do nothing, where a click could reach it.
  if (now.revealWaits && !now.advance.shown) return open && key.kind === "primary" ? { kind: "reveal" } : null;
  const slot: DockSlot = key.kind === "primary" ? "primary" : key.index;
  if (now.advance.shown) {
    const l = now.layers;
    if (l.previewOpen || l.readingOpen || l.menuOpen) return null;
    if (now.advance.asks) return { kind: "dock", slot };
    return slot === "primary" ? { kind: "progress" } : null;
  }
  return open ? { kind: "dock", slot } : null;
}
