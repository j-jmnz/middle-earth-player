// The mouse's hand decisions on the web and the desktop, pure so a test reads each one (docs/design-system-table.md, Pointer and keys; hand-gestures.canvaskit.ts runs them):
// what a pointer move does to the hand, the grace before a pointer that slipped out closes it, which press holds the hover down, where the lift goes when the hand's
// cards change, and the cursor over the canvas. Nothing here sends an intent.

/** How long a pointer may stay outside the risen hand before it settles, in ms: a gesture threshold, not motion, so it stays out of motionScale (as SCRUB_HOLD_MS). */
export const GRACE_MS = 150;

export type HoverAct = "raise" | "grace" | "close" | "idle";

/**
 * What a pointer move does: on the hand (`next` is the card it lifts, -1 for none) the hand rises and lifts; outside the hand an open hand closes after the grace (at
 * once under reduced motion); off the table's canvas (a sheet, the command column, another page) it closes at once.
 */
export function hoverAct(move: { onCanvas: boolean; next: number; open: boolean; instant: boolean }): HoverAct {
  if (!move.onCanvas) return move.open ? "close" : "idle";
  if (move.next >= 0) return "raise";
  if (!move.open) return "idle";
  return move.instant ? "close" : "grace";
}

/**
 * Whether a left press holds the hover down until the pointer has left the hand: a press that is not on a risen card but is on the hand or on an open hand (a card the
 * press picked is drawn whole above the strip). A click on a risen card holds nothing: the hand stays risen under the pointer.
 */
export function holdsHover(press: { card: number; open: boolean; onHand: boolean }): boolean {
  return press.card < 0 && (press.open || press.onHand);
}

/**
 * Where the lift goes when the hand's cards change under an open hand: on the same card (by id), else the nearest place the lifted one held, else none when the hand is
 * empty or nothing was lifted.
 */
export function liftAfter(before: readonly string[], index: number, after: readonly string[]): number {
  if (index < 0 || after.length === 0) return -1;
  const id = before[index];
  const same = id === undefined ? -1 : after.indexOf(id);
  return same >= 0 ? same : Math.min(index, after.length - 1);
}

export type Cursor = "pointer" | "default" | "grabbing";

/** The cursor over the canvas: grabbing during a drag, a pointer over what a left click acts on, else the default. */
export function cursorFor(over: boolean, dragging: boolean): Cursor {
  if (dragging) return "grabbing";
  return over ? "pointer" : "default";
}

export type Grace = { start: (run: () => void) => void; cancel: () => void };

/** The grace timer: `start` runs its callback after `ms` unless `cancel` or a new `start` comes first (the first `start` stays when one is already waiting). */
export function createGrace(ms: number): Grace {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const cancel = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };
  return {
    start: (run) => {
      if (timer !== null) return;
      timer = setTimeout(() => {
        timer = null;
        run();
      }, ms);
    },
    cancel,
  };
}
