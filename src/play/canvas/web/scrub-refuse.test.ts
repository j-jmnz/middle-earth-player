// A press that is not on the hand leaves the 350 ms hold its touch (docs/design-system-table.md, Gestures). The table's own gestures are built by the library's
// builders with React and the canvas's clocks stood in, wrapped as the web wraps them, and the scrub's first touch is driven through the web's own pan handler.
import { afterEach, describe, expect, it, vi } from "vitest";
// @ts-expect-error The built module has no types beside it, and its source does not pass this project's compiler options.
import PanGestureHandler from "react-native-gesture-handler/lib/module/web/handlers/PanGestureHandler.js";

import { refusingScrub } from "./scrub-refuse.ts";
import { useTableGestures } from "../hand-gestures.native.ts";
import { SCRUB_HOLD_MS } from "../hand-scrub.ts";
import { crowdedTable } from "../../layout/crowded-table.ts";
import { tableLayout, type CardSlot } from "../../layout/layout.ts";

type Manager = { begin: () => void; fail: () => void };
type Built = { handlers: { onTouchesDown?: (event: object, manager: Manager) => void; onFinalize?: (event: object, success: boolean) => void } };

// `__DEV__` is React Native's global, which the library reads. The hooks run once, as a first render runs them.
vi.hoisted(() => void vi.stubGlobal("__DEV__", false));
vi.mock("react", async (real) => ({
  ...(await real<object>()),
  useMemo: (make: () => unknown) => make(),
  useCallback: (fn: unknown) => fn,
  useEffect: () => {},
  useLayoutEffect: (run: () => void) => void run(),
  useState: (value: unknown) => [value, () => {}],
}));
vi.mock("react-native", () => ({ Platform: { OS: "web" } }));
vi.mock("react-native-reanimated", () => {
  const value = (start: unknown) => {
    let now = start;
    return { get: () => now, set: (next: unknown) => void (now = next) };
  };
  return { useSharedValue: value, useDerivedValue: value, cancelAnimation: () => {}, withTiming: (to: unknown) => to, withDelay: (_: number, to: unknown) => to, withSequence: (to: unknown) => to };
});
vi.mock("react-native-worklets", () => ({ scheduleOnRN: (fn: (...args: unknown[]) => void, ...args: unknown[]) => fn(...args) }));
// The library's own builders: the root of the package loads native modules, so its parts are read one by one.
vi.mock("react-native-gesture-handler", async () => {
  const part = (name: string) => import(/* @vite-ignore */ `react-native-gesture-handler/lib/module/handlers/gestures/${name}.js`);
  const [{ PanGesture }, { TapGesture }, { LongPressGesture }, { ComposedGesture }] = await Promise.all([part("panGesture"), part("tapGesture"), part("longPressGesture"), part("gestureComposition")]);
  return {
    State: { UNDETERMINED: 0 },
    Gesture: { Pan: () => new PanGesture(), Tap: () => new TapGesture(), LongPress: () => new LongPressGesture(), Race: (...all: unknown[]) => new ComposedGesture(...all) },
  };
});
vi.mock("../../motion/card-motion.native.tsx", () => ({ finishMotions: () => {} }));
vi.mock("../../motion/reveal.ts", () => ({ onRevealed: () => false }));
vi.mock("../../store/selection.ts", () => ({ dropRects: () => [] }));
vi.mock("../scrub-open.ts", () => ({ onScrubCancel: () => {}, scrubMoved: () => false, setScrubOpen: () => {} }));
vi.mock("../../../ui/haptics.ts", () => ({ tickArmed: () => {} }));
vi.mock("../../../ui/sound/feedback.ts", () => ({ refusedFeedback: () => {} }));
vi.mock("../../../ui/sound/sound.ts", () => ({ playSound: () => {} }));
vi.mock("../../../ui/motion-run.ts", () => ({ timing: () => ({ duration: 0 }) }));

const CANVAS = { width: 591, height: 338, bottom: 0 };
const { views, piles } = crowdedTable(7);
const layout = tableLayout(CANVAS.width, CANVAS.height, views, piles);
const middle = (slot: CardSlot) => ({ x: slot.x + slot.w / 2, y: slot.y + slot.h / 2 });
const inHandSlot = layout.slots.find((slot) => slot.zone === "hand" && slot.kind === "card");
const onTable = layout.slots.find((slot) => slot.zone !== "hand" && slot.kind === "card");

// The handler's states (`State` of the library).
const FAILED = 1;
const ACTIVE = 4;
type Pan = Manager & { state: number; updateGestureConfig: (config: object) => void; onPointerDown: (event: object) => void; sendTouchEvent: () => void; sendEvent: () => void };

// The hooks are stood in above, so the table's own is a plain function here.
const gesturesOf = useTableGestures;

// A press at a point, on the table's gestures: the scrub's pan as the web runs it, after its hold.
function press(at: { x: number; y: number }, wrap = true) {
  const onRest = vi.fn();
  const { gesture } = gesturesOf({
    layout, canvas: CANVAS, draggable: [], targets: [], asked: [], row: { key: "", ids: [], places: [] } as never, k: 1,
    hurry: { progress: {} as never, stepping: { get: () => false } as never, clear: () => {} } as never,
    revealed: { get: () => null } as never, live: { get: () => false } as never, swallow: { get: () => false } as never,
    select: () => {}, onTap: () => {}, onPreview: () => {}, onDrop: () => {}, onPlaced: () => {}, onRest,
  });
  if (wrap) refusingScrub(gesture);
  const scrub = (gesture as unknown as { toGestureArray: () => Built[] }).toGestureArray()[1]!.handlers;
  const pan = new (PanGestureHandler as new (delegate: object) => Pan)(new Proxy({}, { get: () => () => true }));
  Object.assign(pan, { handlerTag: 1, propsRef: { current: {} } });
  pan.updateGestureConfig({ activateAfterLongPress: SCRUB_HOLD_MS, needsPointerData: true, enabled: true });
  const manager = { begin: () => pan.begin(), fail: () => pan.fail() };
  // The library gives the touch before the handler begins, and finalizes a handler that fails.
  vi.spyOn(pan, "sendTouchEvent").mockImplementationOnce(() => scrub.onTouchesDown?.({ allTouches: [at], state: 0 }, manager));
  vi.spyOn(pan, "sendEvent").mockImplementation(() => {
    if (pan.state === FAILED) scrub.onFinalize?.({}, false);
  });
  pan.onPointerDown({ ...at, offsetX: at.x, offsetY: at.y, pointerId: 1, eventType: 0, pointerType: 0, button: 0, time: 0 });
  vi.advanceTimersByTime(SCRUB_HOLD_MS + 250);
  return { state: pan.state, onRest };
}

afterEach(() => void vi.useRealTimers());

describe("the scrub's first touch on the web", () => {
  it("never activates over the hold for a press that is not on the hand, and leaves the press's report alone", () => {
    vi.useFakeTimers();
    for (const at of [middle(onTable!), { x: 2, y: 2 }]) {
      const pressed = press(at);
      expect(pressed.state).toBe(FAILED);
      expect(pressed.onRest).not.toHaveBeenCalled();
    }
  });

  it("activates for a press on a hand card", () => {
    vi.useFakeTimers();
    expect(press(middle(inHandSlot!)).state).toBe(ACTIVE);
  });

  it("would activate over the hold unwrapped, as the phone's gesture is built", () => {
    vi.useFakeTimers();
    expect(press(middle(onTable!), false).state).toBe(ACTIVE);
  });
});
