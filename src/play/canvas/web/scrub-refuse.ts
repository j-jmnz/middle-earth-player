// The web's half of the scrub's refusal (hand-gestures.native.ts): the phone's pan fails at its first touch for a press that is not on the hand. The web's handler
// says that touch before it has begun, and ignores `fail` until it has, so the pan would begin, activate after its 150 ms hold and take the press from the 350 ms
// hold on a table card. Here the pan is begun first, then failed. The phone's gesture is built as it is and only its scrub's two callbacks are wrapped.
import { State } from "react-native-gesture-handler";

type Manager = { begin: () => void; fail: () => void };
type Touch = { state: number };
// What is read and set again on the built pan: the library's builders keep it, and its public types leave it out.
type Scrubbing = {
  config: { activateAfterLongPress?: number };
  handlers: { onTouchesDown?: (event: Touch, manager: Manager) => void; onFinalize?: (event: unknown, success: boolean) => void };
  onTouchesDown: (callback: (event: Touch, manager: Manager) => void) => unknown;
  onFinalize: (callback: (event: unknown, success: boolean) => void) => unknown;
};

const wrapped = new WeakSet<object>();

/** The table's gestures, with the scrub's refusal made to hold on the web. */
export function refusingScrub<T extends object>(gesture: T): T {
  const built = (gesture as unknown as { toGestureArray: () => Scrubbing[] }).toGestureArray();
  const scrub = built.find((one) => one.config.activateAfterLongPress !== undefined);
  if (!scrub || wrapped.has(scrub)) return gesture;
  wrapped.add(scrub);
  const { onTouchesDown, onFinalize } = scrub.handlers;
  // A refusal is under way: the press goes on for the others, so the scrub's end must not clear what was reported of it (an online table's resting finger).
  const refusing = { now: false };
  scrub.onTouchesDown((event, manager) => {
    "worklet";
    onTouchesDown?.(event, {
      ...manager,
      fail: () => {
        const first = event.state === State.UNDETERMINED;
        refusing.now = first;
        if (first) manager.begin();
        manager.fail();
        refusing.now = false;
      },
    });
  });
  scrub.onFinalize((event, success) => {
    "worklet";
    if (!refusing.now) onFinalize?.(event, success);
  });
  return gesture;
}
