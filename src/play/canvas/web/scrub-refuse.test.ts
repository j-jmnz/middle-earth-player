// A press that is not on the hand leaves the 350 ms hold its touch (docs/design-system-table.md, Gestures). The web's gestures (hand-gestures.canvaskit.ts) are
// built by the library's own builders, with React and the canvas's clocks stood in, attached through its web module and pressed by pointer events, so the touches
// and the state changes reach the callbacks as on the web. The phone's gesture (hand-gestures.native.ts), pressed the same way, is the one without the fix.
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

import { useTableGestures as useWebGestures } from "../hand-gestures.canvaskit.ts";
import { useTableGestures as usePhoneGestures } from "../hand-gestures.native.ts";
import { crowdedTable } from "../../layout/crowded-table.ts";
import { tableLayout, type CardSlot } from "../../layout/layout.ts";

// `__DEV__` is React Native's global, which the library reads. The hooks run once, as a first render runs them.
// The gestures bind React and the clocks when they load, so they load fresh here and leave no copy to the worker's next file.
vi.hoisted(() => {
  vi.stubGlobal("__DEV__", false);
  vi.resetModules();
});
vi.mock("react", async (real) => ({
  ...(await real<object>()),
  useMemo: (make: () => unknown) => make(),
  useCallback: (fn: unknown) => fn,
  useRef: (current: unknown) => ({ current }),
  useEffect: () => {},
  useLayoutEffect: (run: () => void) => void run(),
  useState: (value: unknown) => [value, () => {}],
}));
vi.mock("react-native", () => ({ Platform: { OS: "web", select: (of: { web?: unknown; default?: unknown }) => of.web ?? of.default }, DeviceEventEmitter: {}, findNodeHandle: (node: unknown) => node }));
vi.mock("react-native-reanimated", () => {
  const value = (start: unknown) => {
    let now = start;
    return { get: () => now, set: (next: unknown) => void (now = next) };
  };
  return { useSharedValue: value, useDerivedValue: value, useAnimatedReaction: () => {}, cancelAnimation: () => {}, withTiming: (to: unknown) => to, withDelay: (_: number, to: unknown) => to, withSequence: (to: unknown) => to };
});
vi.mock("react-native-worklets", () => ({ scheduleOnRN: (fn: (...args: unknown[]) => void, ...args: unknown[]) => fn(...args) }));
// The library's own builders and states: the root of the package loads native modules, so its parts are read one by one.
vi.mock("react-native-gesture-handler", async () => {
  const part = (path: string) => import(/* @vite-ignore */ `react-native-gesture-handler/lib/module/${path}.js`);
  const [{ State }, { PanGesture }, { TapGesture }, { LongPressGesture }, { ComposedGesture }] = await Promise.all(
    ["State", "handlers/gestures/panGesture", "handlers/gestures/tapGesture", "handlers/gestures/longPressGesture", "handlers/gestures/gestureComposition"].map(part),
  );
  return { State, Gesture: { Pan: () => new PanGesture(), Tap: () => new TapGesture(), LongPress: () => new LongPressGesture(), Race: (...all: unknown[]) => new ComposedGesture(...all) } };
});
// Metro gives the web the library's `.web` state manager, which `eventReceiver` names without it.
vi.mock("react-native-gesture-handler/lib/module/handlers/gestures/gestureStateManager.js", () => {
  const web = "gestureStateManager.web";
  return import(/* @vite-ignore */ `react-native-gesture-handler/lib/module/handlers/gestures/${web}.js`);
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
const inHandSlot = layout.slots.find((slot) => slot.zone === "hand" && slot.kind === "card")!;
const onTable = layout.slots.find((slot) => slot.zone !== "hand" && slot.kind === "card" && !slot.faceDown)!;
const emptyGround = { x: 2, y: 2 };

// The element the handlers listen on: the canvas, as far as the library reads it, which takes it for an element by its class.
class Canvas {
  readonly listeners = new Map<string, Set<(event: object) => void>>();
  style = {};
  children = [];
  addEventListener(type: string, listener: (event: object) => void) {
    this.listeners.set(type, (this.listeners.get(type) ?? new Set()).add(listener));
  }
  removeEventListener(type: string, listener: (event: object) => void) {
    this.listeners.get(type)?.delete(listener);
  }
  getBoundingClientRect = () => ({ left: 0, top: 0, right: CANVAS.width, bottom: CANVAS.height, width: CANVAS.width, height: CANVAS.height });
  setPointerCapture() {}
  releasePointerCapture() {}
  hasPointerCapture = () => false;
  getAttribute = () => null;
  setAttribute() {}
}
vi.stubGlobal("Element", Canvas);
vi.stubGlobal("HTMLElement", Canvas);
vi.stubGlobal("document", new Canvas());
vi.stubGlobal("window", new Canvas());
vi.stubGlobal("getComputedStyle", () => ({ display: "block", transform: "none" }));

// A press held at a point of an online table for `ms`, then let go: what the table was told while the pointer was down, each with its time.
async function hold(gesturesOf: typeof usePhoneGestures, at: { x: number; y: number }, ms = 500) {
  const load = (path: string) => import(/* @vite-ignore */ `react-native-gesture-handler/lib/module/${path}.js`);
  const [{ default: web }, receiver, registry] = await Promise.all(["RNGestureHandlerModule.web", "handlers/gestures/eventReceiver", "handlers/handlersRegistry"].map(load));
  vi.useFakeTimers({ now: 0 });
  const told: [string, unknown, number][] = [];
  const say = (name: string) => (first?: unknown) => void told.push([name, first, Date.now()]);
  const still = { get: () => false, set: () => {} };
  const { gesture } = gesturesOf({
    layout, canvas: CANVAS, draggable: [], targets: [], asked: [], row: { key: "", ids: [], places: [] } as never, k: 1,
    hurry: { progress: {} as never, stepping: still as never, clear: () => {} } as never,
    revealed: { get: () => null } as never, live: still as never, swallow: still as never,
    select: () => {}, onTap: say("tap"), onPreview: say("preview"), onHoldAt: say("holdAt"), onDrop: () => {}, onPlaced: () => {}, onRest: say("rest"),
  });
  const built = gesture as unknown as { initialize: () => void; prepare: () => void; toGestureArray: () => { handlerName: string; handlerTag: number; config: object }[] };
  built.initialize();
  built.prepare();
  const view = new Canvas();
  const deliver = (event: { nativeEvent: object }) => receiver.onGestureHandlerEvent(event.nativeEvent);
  const props = { current: { onGestureHandlerEvent: deliver, onGestureHandlerStateChange: deliver, onGestureHandlerTouchEvent: deliver } };
  for (const one of built.toGestureArray()) {
    web.createGestureHandler(one.handlerName, one.handlerTag, { ...one.config });
    registry.registerHandler(one.handlerTag, one);
    web.attachGestureHandler(one.handlerTag, view, 4, props);
  }
  const fire = async (type: string) => {
    for (const listener of view.listeners.get(type) ?? []) listener({ target: view, clientX: at.x, clientY: at.y, x: at.x, y: at.y, pointerId: 1, pointerType: "touch", buttons: 1, timeStamp: Date.now() });
    // The library drops a finished handler in a microtask.
    await vi.advanceTimersByTimeAsync(0);
  };
  await fire("pointerdown");
  await vi.advanceTimersByTimeAsync(ms);
  const down = [...told];
  await fire("pointerup");
  return down;
}

afterEach(() => void vi.useRealTimers());
// The page is stubbed once for the file, so it goes when the file ends: a worker runs the next file with the same globals.
afterAll(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("a hold on the web", () => {
  // The report goes at 350 ms, when the hold takes the press from the drag, and not at the touch, where the scrub is refused.
  it("opens a table card at 350 ms, and the report of the resting finger stays", async () => {
    expect(await hold(useWebGestures, middle(onTable))).toEqual([["rest", onTable.id, 0], ["rest", null, 350], ["preview", onTable.id, 350]]);
  });

  it("asks for the place menu on empty ground at 350 ms", async () => {
    expect(await hold(useWebGestures, emptyGround)).toEqual([["rest", null, 0], ["rest", null, 350], ["holdAt", emptyGround.x, 350]]);
  });

  it("still scrubs on a hand card, which its release opens", async () => {
    expect((await hold(useWebGestures, middle(inHandSlot))).map(([name]) => name)).not.toContain("preview");
  });

  it("is taken from a table card by the scrub on the phone's gesture as it is built", async () => {
    expect((await hold(usePhoneGestures, middle(onTable))).map(([name]) => name)).not.toContain("preview");
  });
});
