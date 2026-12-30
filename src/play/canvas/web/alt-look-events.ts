// The Alt look's page events on the web and the desktop (docs/design-system-table.md, Pointer and keys; hand-gestures.canvaskit.ts binds them after the hand's own, so the
// hand has answered a move when the look reads it): while Alt (Option) is held and the pointer is over a card a right click would open, the card is set in `altLookStore` and
// the small layer draws it large across the middle of the table from the pointer; releasing Alt puts it back. With Show the full card set to On hover (`hover`) the same layer
// shows the card the pointer has rested on for `HOVER_MS`, with no key, and puts it back when the pointer leaves it; moving to another card waits again. A plain function, as bindHandEvents is. It sends no intent, takes
// no focus, never prevents a pointer event (a press acts as usual) and keeps no state of the table's: the held Alt, the last pointer point and whether a press ended the look
// live in `AltLookState`, which the hook keeps across a rebind. It ends at once on Alt's keyup, another modifier going down with Alt, the window's blur, the page hiding, the
// pointer leaving the canvas for the window or for what covers it, a press of any button, a right click, a spotlight (`live`) and the shortcuts being off; a touch never
// opens it. A pointer on no card (the gap between two) keeps the last card for `GAP_MS` before it goes. After a press it waits for a pointer move or a new Alt.
// On hover skips the hand's cards, which the hand lifts itself.
import type { MouseHand, Stepped } from "./hand-hover.ts";
import { slotBounds } from "../../layout/hits.ts";
import type { Rect, TableLayout } from "../../layout/layout.ts";
import { inHand as ofHand } from "../../layout/slots.ts";
import { altAlone, bareAlt } from "../../../ui/web/table-shortcuts.ts";
import { leavesCanvas, underPointer } from "./hand-pointer.ts";
import { altLookTarget } from "./alt-look-place.ts";
import type { AltLookRequest } from "./alt-look-store.ts";
import { onTable } from "./on-table.ts";
import { moveByTouch, type TouchMark } from "./touch-press.ts";

type Ref<T> = { current: T };

/** How long the look keeps its card when the pointer is on none, in ms: a gesture threshold, not motion, so it holds under reduced motion (as GRACE_MS). It bridges the gap between two cards. */
export const GAP_MS = 150;

/** How long the pointer rests on a card before On hover shows it, in ms: a gesture threshold, not motion, so it holds under reduced motion. */
export const HOVER_MS = 250;

/** What the look remembers between binds: Alt is held, the last point the pointer was seen at (client points), a press ended the look (it waits for a move or a new Alt), and the card it shows. */
export type AltLookState = { held: boolean; last: { x: number; y: number } | null; pressed: boolean; shown: string | null };

export const newAltLookState = (): AltLookState => ({ held: false, last: null, pressed: false, shown: null });

export type AltLookEvents = {
  layout: TableLayout;
  // The hand the mouse tests against and what a step left behind, the canvas's size, the lifted card's index (-1 for none), a spotlight playing.
  hand: Ref<MouseHand>;
  stepped: Ref<Stepped | null>;
  here: { width: number; height: number };
  index: () => number;
  live: () => boolean;
  touch: Ref<TouchMark>;
  // The Keyboard shortcuts setting, and whether Show the full card is On hover.
  shortcuts: () => boolean;
  hover: () => boolean;
  state: AltLookState;
  // Where the look is set and cleared.
  show: (request: AltLookRequest | null) => void;
  // The left edge of the command column in client points, or null when none is drawn: the column paints over the layer, so the look keeps to the room left of it.
  commandLeft: () => number | null;
  // What is on the page at a client point (a sheet over the canvas answers instead of it), and the window's size.
  elementAt: (x: number, y: number) => unknown;
  viewport: () => { width: number; height: number };
};

/** The room the look keeps to: the canvas's own box cut to the window and to the left of the command column, which draws over the canvas's right edge and over the look. */
export function boundsOf(box: { left: number; top: number; width: number; height: number }, view: { width: number; height: number }, commandLeft: number | null): Rect {
  const left = Math.max(0, box.left);
  const top = Math.max(0, box.top);
  const right = Math.min(view.width, box.left + box.width, commandLeft ?? Infinity);
  return { x: left, y: top, w: Math.max(0, right - left), h: Math.max(0, Math.min(view.height, box.top + box.height) - top) };
}

/** Binds the page events of the Alt look; returns their removal. It leaves the look as it is, but not a gap that waits: the hook clears the look when the table goes (`endAltLook`). */
export function bindAltLookEvents(d: AltLookEvents): () => void {
  const { layout, hand, stepped, here, state } = d;
  // The look is set or put back at once; a pointer on no card puts it back after the gap. Any other call cancels a gap that waits.
  let gap: ReturnType<typeof setTimeout> | null = null;
  // The card On hover waits to show: the pointer must rest on it for HOVER_MS. Any show or clear cancels it.
  let wait: { id: string; request: AltLookRequest; timer: ReturnType<typeof setTimeout> } | null = null;
  const settle = () => {
    if (gap !== null) clearTimeout(gap);
    gap = null;
    if (wait) clearTimeout(wait.timer);
    wait = null;
  };
  const show = (request: AltLookRequest | null) => {
    settle();
    state.shown = request?.id ?? null;
    d.show(request);
  };
  const dwell = (request: AltLookRequest) => {
    if (wait?.id === request.id) {
      wait.request = request;
      return;
    }
    show(null);
    const entry = { id: request.id, request, timer: setTimeout(() => show(entry.request), HOVER_MS) };
    wait = entry;
  };
  const bridge = () => {
    gap ??= setTimeout(() => show(null), GAP_MS);
  };
  // The look at a client point: with Alt held (and the shortcuts on) the card a right click would open, at once; otherwise, with On hover, the same card once the pointer has rested on it.
  // Nothing while a spotlight plays or when the canvas is not what is there. A pointer on no card keeps the Alt look's card for GAP_MS, and puts the hover's back at once.
  const evaluate = (x: number, y: number, target: unknown) => {
    const alt = state.held && d.shortcuts();
    const hover = !alt && d.hover();
    if ((!alt && !hover) || d.live() || !(target instanceof HTMLCanvasElement)) return show(null);
    const where = onTable(target, x, y, here);
    if (!where) return show(null);
    const box = target.getBoundingClientRect();
    const { card: inHand, slot: under, target: card } = underPointer(hand.current, stepped.current, where.x, where.y, d.index());
    // On hover leaves the hand's cards alone: the hand already lifts the card under the pointer, so a second, full card would show it twice. Alt still shows one.
    if (hover && (inHand >= 0 || (under != null && ofHand(under)))) return show(null);
    const shown = altLookTarget(card, layout.slots);
    // A hand card is where it is drawn: lifted when it is the lifted one, else where it rests.
    const held = inHand >= 0 ? layout.slots.find((slot) => slot.id === hand.current.ids[inHand] && slot.kind === "card") : under;
    const cell = inHand >= 0 && inHand === d.index() ? hand.current.places[inHand] : held ? slotBounds(held) : undefined;
    if (!shown || !cell) return alt ? bridge() : show(null);
    const request: AltLookRequest = {
      id: shown.id,
      picture: shown.picture ?? shown.code,
      landscape: shown.landscape,
      anchor: { x: cell.x + box.left, y: cell.y + box.top, w: cell.w, h: cell.h },
      bounds: boundsOf(box, d.viewport(), d.commandLeft()),
      pointer: { x, y },
    };
    if (alt || state.shown === request.id) show(request);
    else dwell(request);
  };
  const again = () => {
    const last = state.last;
    if (state.pressed) return;
    if (last) evaluate(last.x, last.y, d.elementAt(last.x, last.y));
    else show(null);
  };
  const release = () => {
    state.held = false;
    show(null);
  };
  const keydown = (event: KeyboardEvent) => {
    if (event.key !== "Alt") {
      // Alt let go while the page was not looking, or Ctrl, Cmd or Shift went down with it.
      if (state.held && (event.altKey === false || !altAlone(event))) release();
      return;
    }
    if (!bareAlt(event)) return release();
    state.held = true;
    state.pressed = false;
    again();
  };
  const keyup = (event: KeyboardEvent) => {
    if (event.key === "Alt" || (state.held && event.altKey === false)) release();
  };
  const move = (event: PointerEvent) => {
    if (!event.isTrusted) return;
    // Alt's state rides on the move, so it is right whether Alt went down before or after the pointer came, and when its keyup was missed.
    state.held = event.altKey === true && altAlone(event);
    if (moveByTouch(event, d.touch.current) || event.buttons !== 0) {
      state.last = null;
      return show(null);
    }
    state.pressed = false;
    state.last = { x: event.clientX, y: event.clientY };
    evaluate(event.clientX, event.clientY, event.target);
  };
  const press = (event: Event) => {
    if (!event.isTrusted) return;
    state.pressed = true;
    show(null);
  };
  const leave = (event: PointerEvent) => {
    if (!leavesCanvas(event.target, event.relatedTarget, (node) => node instanceof HTMLCanvasElement)) return;
    state.last = null;
    show(null);
  };
  // The wheel steps the lifted card: the card under the pointer may be another one.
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
  // A rebind (the layout changed) shows what is now under a still pointer, unless a press ended the look.
  if (state.held || d.hover()) again();
  return () => {
    settle();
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
export function endAltLook(state: AltLookState, show: (request: AltLookRequest | null) => void): void {
  state.held = false;
  state.last = null;
  state.pressed = false;
  state.shown = null;
  show(null);
}
