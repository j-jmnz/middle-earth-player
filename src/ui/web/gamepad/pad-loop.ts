// Reads the gamepads (docs/design-system-table.md, Gamepad), started once for the life of the page by splash-glow.canvaskit.tsx. It asks the browser for a frame only while a `standard` pad is connected, the
// Controller setting is on and the page is in front with the window's focus, so without a pad it costs nothing, and a pad that plays another window does nothing here.
import { keyPrefs } from "../key-prefs.ts";
import { PAD_IDLE, stepPad, swapped, type PadEvent, type PadState } from "./pad-state.ts";
import { setPadActive } from "./pad-store.ts";

export type PadHandlers = { event: (event: PadEvent) => void; scroll: (x: number, y: number) => void };

const states = new Map<number, PadState>();
// The pad that spoke last, which rumbles.
let lastPad: number | null = null;

const standardPads = (): Gamepad[] => (typeof navigator.getGamepads === "function" ? navigator.getGamepads() : []).filter((pad): pad is Gamepad => pad !== null && pad.connected && pad.mapping === "standard");
const inFront = (): boolean => document.visibilityState === "visible" && document.hasFocus();

function read(handlers: PadHandlers, now: number): void {
  const { padSwap } = keyPrefs.getState().prefs;
  for (const pad of standardPads()) {
    const { state, events, scroll } = stepPad(states.get(pad.index) ?? PAD_IDLE, { buttons: pad.buttons.map((button) => button.pressed), axes: pad.axes }, now);
    states.set(pad.index, state);
    const scrolls = scroll.x !== 0 || scroll.y !== 0;
    if (events.length > 0 || scrolls) lastPad = pad.index;
    for (const event of events) handlers.event(event.kind === "move" ? event : { ...event, button: swapped(event.button, padSwap) });
    if (scrolls) handlers.scroll(scroll.x, scroll.y);
  }
}

/** A short shake of the pad that spoke last, `strength` from 0 to 1; nothing without a motor. */
export function rumble(strength: number, ms: number): void {
  const pad = lastPad === null ? null : navigator.getGamepads()[lastPad];
  // TypeScript's DOM types always have the actuator; a pad without a motor has none.
  const motor = pad?.vibrationActuator as GamepadHapticActuator | null | undefined;
  motor?.playEffect("dual-rumble", { duration: ms, weakMagnitude: strength, strongMagnitude: strength / 2 }).catch(() => undefined);
}

/** Starts the reading; returns its end. */
export function startPadLoop(handlers: PadHandlers): () => void {
  let frame: number | null = null;
  const tick = (now: number) => {
    if (!wanted()) return stop();
    // Asked for first: a press that changes a key preference runs `check` in the middle of the read, and one that throws must not end the reading.
    frame = requestAnimationFrame(tick);
    read(handlers, now);
  };
  const wanted = () => keyPrefs.getState().prefs.pad && inFront() && standardPads().length > 0;
  // A pad read again after a pause starts afresh, so a button held through the pause presses nothing.
  const stop = () => {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    states.clear();
  };
  const check = () => {
    if (!wanted()) {
      stop();
      if (!keyPrefs.getState().prefs.pad || standardPads().length === 0) setPadActive(false);
    } else frame ??= requestAnimationFrame(tick);
  };
  // The player's own key or pointer takes over. A move with no distance is the browser's, sent when the page scrolls under a still mouse, and an event the page made itself is a pad's.
  const other = (event: Event) => {
    if (!event.isTrusted) return;
    if (event instanceof PointerEvent && event.type === "pointermove" && event.movementX === 0 && event.movementY === 0) return;
    setPadActive(false);
  };
  const others = ["pointermove", "pointerdown", "keydown"] as const;
  const windowEvents = ["gamepadconnected", "gamepaddisconnected", "focus", "blur"] as const;
  for (const name of others) window.addEventListener(name, other, { capture: true, passive: true });
  for (const name of windowEvents) window.addEventListener(name, check);
  document.addEventListener("visibilitychange", check);
  const unwatch = keyPrefs.subscribe(check);
  check();
  return () => {
    stop();
    for (const name of others) window.removeEventListener(name, other, { capture: true });
    for (const name of windowEvents) window.removeEventListener(name, check);
    document.removeEventListener("visibilitychange", check);
    unwatch();
  };
}
