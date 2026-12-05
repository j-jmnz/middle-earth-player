// What the mouse's hover holds outside React (docs/design-system-table.md, Pointer and keys; hand-gestures.canvaskit.ts): the grace timer before a pointer that slipped
// out of the risen hand lowers it, and the cursor painted on the table's canvas element (so the Skia canvas does not render again for a move). `dispose` ends both when
// the table goes (a hidden Activity, an unmount): the timer is cleared and the cursor goes back to the browser's own. A rig can be used again after `dispose`.

export type Cursor = "pointer" | "default" | "grabbing";

/** The cursor over the canvas: grabbing during a drag, a pointer over a card or pile of the table, else the default. */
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

// The part of a canvas element the cursor needs.
type Styled = { style: { cursor: string } };

export type Rig = { grace: Grace; paint: (target: Styled, over: boolean, dragging: boolean) => void; dispose: () => void };

export function createRig(graceMs: number): Rig {
  const grace = createGrace(graceMs);
  let painted: Styled | null = null;
  return {
    grace,
    paint: (target, over, dragging) => {
      target.style.cursor = cursorFor(over, dragging);
      painted = target;
    },
    dispose: () => {
      grace.cancel();
      if (painted) painted.style.cursor = "";
      painted = null;
    },
  };
}
