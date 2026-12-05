// A gesture that fails itself on its first touch, on the web (docs/design-system-table.md, Pointer and keys; hand-gestures.canvaskit.ts applies it). The phone's hand
// scrub (hand-gestures.native.ts) calls `manager.fail()` in `onTouchesDown` for a press that is not on the hand, so the tap and the 350 ms hold win. On the phone the
// scrub has begun when its first touch is reported. react-native-gesture-handler on the web reports the touch before its pan begins, and `fail()` on a gesture that has
// not begun does nothing: the scrub then started after its 150 ms hold for a press anywhere, raised the hand and took the press from the card under the finger. Here a
// `fail()` in `onTouchesDown` begins the gesture first, so the fail takes on the web too. A gesture that does not fail is left as it was, so a press on the hand still
// begins the scrub and its hold.
import type { LegacyComposedGesture, LegacyGestureStateManager, GestureTouchEvent } from "react-native-gesture-handler";

type TouchesDown = (event: GestureTouchEvent, manager: LegacyGestureStateManager) => void;
type Touched = { handlers: { onTouchesDown?: TouchesDown }; onTouchesDown: (callback: TouchesDown) => unknown };

// The gestures already changed: the phone builds its race again only when its callbacks change, and a gesture is changed once.
const changed = new WeakSet<object>();

/** The manager a gesture's `onTouchesDown` is handed: the same, but its `fail` begins the gesture first. */
export function beginningFail(manager: LegacyGestureStateManager): LegacyGestureStateManager {
  "worklet";
  return {
    handlerTag: manager.handlerTag,
    begin: () => manager.begin(),
    activate: () => manager.activate(),
    end: () => manager.end(),
    fail: () => {
      manager.begin();
      manager.fail();
    },
  };
}

/** Makes a fail from `onTouchesDown` take on the web, for each gesture of the race that has one. */
export function failOnTouchesDown(race: LegacyComposedGesture): void {
  for (const gesture of race.toGestureArray() as unknown as Touched[]) {
    const own = gesture.handlers.onTouchesDown;
    if (!own || changed.has(gesture)) continue;
    changed.add(gesture);
    gesture.onTouchesDown((event, manager) => {
      "worklet";
      own(event, beginningFail(manager));
    });
  }
}
