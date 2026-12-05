// The Alt look's page events on the web and the desktop (docs/design-system-table.md, Pointer and keys; hand-gestures.canvaskit.ts binds them after the hand's own, so the
// hand has answered a move when the look reads it): while Alt (Option) is held and the pointer is over a card a right click would open, the card is set in `peekStore` and
// the small layer draws it large beside it; releasing Alt puts it back. A plain function, as bindHandEvents is. It sends no intent, takes no focus, never prevents a pointer
// event (a press acts as usual) and keeps no state of the table's: the held Alt and the last pointer point live in `PeekState`, which the hook keeps across a rebind.
// It ends on Alt's keyup, the window's blur, the page hiding, the pointer leaving the canvas for the window or for what covers it, a press of any button, a right click, a
// spotlight (`live`) and the shortcuts being off; a touch never opens it.
import { liftedRect, hoverCard } from "../hand-hover.ts";
import type { Spread } from "../hand-scrub.ts";
import { hitSlot, slotBounds } from "../../layout/hits.ts";
import type { Rect, TableLayout } from "../../layout/layout.ts";
import { bareAlt } from "../../../ui/web/table-shortcuts.ts";
import { leavesCanvas } from "./hand-pointer.ts";
import { peekTarget } from "./peek-place.ts";
import type { PeekRequest } from "./peek-store.ts";
import { onTable } from "./on-table.ts";
import { moveByTouch, type TouchMark } from "./touch-press.ts";

type Ref<T> = { current: T };

/** What the look remembers between binds: Alt is held, and the last point the pointer was seen at (client points). */
export type PeekState = { held: boolean; last: { x: number; y: number } | null };

export const newPeekState = (): PeekState => ({ held: false, last: null });

export type PeekEvents = {
  layout: TableLayout;
  // The spread the mouse tests against, the canvas's size, the hand open because of the pointer or a key, the lifted card's index, a spotlight playing.
  aimed: Ref<Spread>;
  here: { width: number; height: number };
  open: () => boolean;
  index: () => number;
  live: () => boolean;
  touch: Ref<TouchMark>;
  // The Keyboard shortcuts setting.
  shortcuts: () => boolean;
  state: PeekState;
  // Where the look is set and cleared.
  show: (request: PeekRequest | null) => void;
  // What is on the page at a client point (a sheet over the canvas answers instead of it), and the window's size.
  elementAt: (x: number, y: number) => unknown;
  viewport: () => { width: number; height: number };
};

// The table's block as the look keeps to it: the canvas's own box (it draws under the command column too) cut to the window.
function blockOf(box: { left: number; top: number; width: number; height: number }, view: { width: number; height: number }): Rect {
  const left = Math.max(0, box.left);
  const top = Math.max(0, box.top);
  return { x: left, y: top, w: Math.max(0, Math.min(view.width, box.left + box.width) - left), h: Math.max(0, Math.min(view.height, box.top + box.height) - top) };
}

/** Binds the page events of the Alt look; returns their removal. It leaves the look as it is: the hook clears it when the table goes (`endPeek`). */
export function bindPeekEvents(d: PeekEvents): () => void {
  const { layout, aimed, here, state, show } = d;
  // The look at a client point, or none: Alt is held, no spotlight plays, the shortcuts are on, and the canvas is what is there with a card a right click would open.
  const evaluate = (x: number, y: number, target: unknown) => {
    if (!state.held || d.live() || !d.shortcuts() || !(target instanceof HTMLCanvasElement)) return show(null);
    const where = onTable(target, x, y, here);
    if (!where) return show(null);
    const box = target.getBoundingClientRect();
    const spread = aimed.current;
    const risen = d.open() ? hoverCard(spread, layout.slots, where.x, where.y, true, d.index()) : -1;
    const under = layout.slots[hitSlot(layout.slots, where.x, where.y)];
    const shown = peekTarget(risen >= 0 ? spread.ids[risen] : undefined, under, layout.slots);
    const slot = risen >= 0 ? spread.slots[risen] : under ? slotBounds(under) : undefined;
    if (!shown || !slot) return show(null);
    const place: Rect = risen >= 0 && risen === d.index() ? (liftedRect(spread, risen) ?? slot) : slot;
    show({
      id: shown.id,
      picture: shown.picture ?? shown.code,
      landscape: shown.landscape,
      anchor: { x: place.x + box.left, y: place.y + box.top, w: place.w, h: place.h },
      bounds: blockOf(box, d.viewport()),
      pointer: { x, y },
    });
  };
  const again = () => {
    const last = state.last;
    if (last) evaluate(last.x, last.y, d.elementAt(last.x, last.y));
    else show(null);
  };
  const release = () => {
    state.held = false;
    show(null);
  };
  const keydown = (event: KeyboardEvent) => {
    if (event.key !== "Alt") {
      // Alt let go while the page was not looking.
      if (state.held && event.altKey === false) release();
      return;
    }
    if (!bareAlt(event)) return release();
    state.held = true;
    again();
  };
  const keyup = (event: KeyboardEvent) => {
    if (event.key === "Alt" || (state.held && event.altKey === false)) release();
  };
  const move = (event: PointerEvent) => {
    if (!event.isTrusted) return;
    // Alt's state rides on the move, so it is right whether Alt went down before or after the pointer came, and when its keyup was missed.
    state.held = event.altKey === true && event.ctrlKey !== true && event.metaKey !== true && event.shiftKey !== true;
    if (moveByTouch(event, d.touch.current) || event.buttons !== 0) {
      state.last = null;
      return show(null);
    }
    state.last = { x: event.clientX, y: event.clientY };
    evaluate(event.clientX, event.clientY, event.target);
  };
  const press = (event: Event) => {
    if (event.isTrusted) show(null);
  };
  const leave = (event: PointerEvent) => {
    if (!leavesCanvas(event.target, event.relatedTarget, (node) => node instanceof HTMLCanvasElement)) return;
    state.last = null;
    show(null);
  };
  // The wheel steps the lifted card under an open hand: the card under the pointer may be another one.
  const wheel = () => again();
  const hidden = () => {
    if (document.hidden) release();
  };
  window.addEventListener("keydown", keydown, true);
  window.addEventListener("keyup", keyup, true);
  window.addEventListener("pointermove", move, true);
  window.addEventListener("pointerdown", press, true);
  window.addEventListener("contextmenu", press, true);
  window.addEventListener("pointerout", leave, true);
  window.addEventListener("wheel", wheel, { capture: true, passive: true });
  window.addEventListener("blur", release);
  window.addEventListener("visibilitychange", hidden);
  // A rebind (the layout changed) shows what is now under a still pointer.
  if (state.held) again();
  return () => {
    window.removeEventListener("keydown", keydown, true);
    window.removeEventListener("keyup", keyup, true);
    window.removeEventListener("pointermove", move, true);
    window.removeEventListener("pointerdown", press, true);
    window.removeEventListener("contextmenu", press, true);
    window.removeEventListener("pointerout", leave, true);
    window.removeEventListener("wheel", wheel, true);
    window.removeEventListener("blur", release);
    window.removeEventListener("visibilitychange", hidden);
  };
}

/** The table goes (an unmount, an Activity hiding it): the look is put back and Alt is forgotten. */
export function endPeek(state: PeekState, show: (request: PeekRequest | null) => void): void {
  state.held = false;
  state.last = null;
  show(null);
}
