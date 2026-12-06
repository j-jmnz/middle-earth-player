// A run of revealed cards that waits for the player (docs/design-system-table.md, Motion, Reveal; After each reveal set to Wait for a tap):
// the state's clocks run to the moment a card stands at full size and stop there, and a tap on Continue, or a touch on the table, runs them
// on to the next card's stop, and after the last card to their ends. A touch while a card is still on its way brings it to its stop at once.
// The card clock and the token clock run in step, so a token pop that waits for a card waits for the tap too. The stops come from
// motion/reveal.ts (visitStops); card-motion.native.tsx starts a run here in place of its one timing.
import { useCallback, useMemo, useRef, useState } from "react";
import { cancelAnimation, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { easingOf } from "../../ui/motion-run.ts";
import { legOf, type RevealWait } from "./reveal.ts";

// The run on the JavaScript thread: the state it belongs to, its stops (scaled ms), the next stop the clocks go to, where they are now,
// and whether they stand still at a stop.
type Run = { at: number; stops: readonly number[]; next: number; now: number; paused: boolean; scaled: number; fxScaled: number };

/** What runs a run that waits for taps. Its identity stays the same for the table's life, so an effect that lists it does not run again. */
export type RevealRun = {
  /** Starts a run for the state `at` with its stops (scaled ms) over clocks of `scaled` and `fxScaled` ms; `done` is called once the last card is in its place. */
  start: (at: number, stops: readonly number[], scaled: number, fxScaled: number, done: (at: number) => void) => void;
  /** A tap: on to the next card, or a card on its way to its stop brought there. False when no run waits for taps. */
  step: () => boolean;
  /** Ends the run of the state `at` where it is (a new state, the table leaving). */
  stop: (at: number) => void;
  /** True on the UI thread while a run waits for taps: a touch then steps the run instead of finishing the clock (card-motion.native.tsx, finishMotions). */
  stepping: SharedValue<boolean>;
};

/** The run, and the card that waits for a tap, if any. */
export function useRevealSteps(progress: SharedValue<number>, fxProgress: SharedValue<number>): { run: RevealRun; waiting: RevealWait | null } {
  const run = useRef<Run | null>(null);
  const done = useRef<(at: number) => void>(() => {});
  const [waiting, setWaiting] = useState<RevealWait | null>(null);
  const stepping = useSharedValue(false);

  // The clocks reached the leg's end: a stop waits for a tap, the end of the run ends it.
  const arrived = useCallback(
    (at: number) => {
      const now = run.current;
      if (!now || now.at !== at) return;
      if (now.next < now.stops.length) {
        now.now = now.stops[now.next] ?? now.now;
        now.paused = true;
        setWaiting({ at, index: now.next, count: now.stops.length });
        now.next += 1;
        return;
      }
      run.current = null;
      stepping.set(false);
      setWaiting(null);
      done.current(at);
    },
    [stepping],
  );

  // Runs both clocks over the next leg: to the next stop, or after the last one to their ends.
  const go = useCallback(
    (now: Run) => {
      const to = now.stops[now.next] ?? null;
      const leg = legOf(now.now, to, now.scaled, now.fxScaled);
      const at = now.at;
      now.paused = false;
      setWaiting(null);
      cancelAnimation(fxProgress);
      fxProgress.set(withTiming(leg.fx, { duration: leg.fxMs, easing: easingOf("linear") }));
      cancelAnimation(progress);
      progress.set(
        withTiming(leg.card, { duration: leg.cardMs, easing: easingOf("linear") }, (finished) => {
          "worklet";
          if (finished) scheduleOnRN(arrived, at);
        }),
      );
    },
    [progress, fxProgress, arrived],
  );

  const start = useCallback(
    (at: number, stops: readonly number[], scaled: number, fxScaled: number, onDone: (at: number) => void) => {
      done.current = onDone;
      const now: Run = { at, stops, next: 0, now: 0, paused: false, scaled, fxScaled };
      run.current = now;
      stepping.set(true);
      progress.set(0);
      fxProgress.set(fxScaled === 0 ? 1 : 0);
      go(now);
    },
    [go, stepping, progress, fxProgress],
  );

  const step = useCallback((): boolean => {
    const now = run.current;
    if (!now) return false;
    if (now.paused) {
      go(now);
      return true;
    }
    // On its way to its stop: brought there at once. After the last card, both clocks go to their ends.
    cancelAnimation(progress);
    cancelAnimation(fxProgress);
    const leg = legOf(now.now, now.stops[now.next] ?? null, now.scaled, now.fxScaled);
    progress.set(leg.card);
    fxProgress.set(leg.fx);
    arrived(now.at);
    return true;
  }, [go, arrived, progress, fxProgress]);

  const stop = useCallback(
    (at: number) => {
      if (run.current?.at !== at) return;
      run.current = null;
      stepping.set(false);
      setWaiting(null);
    },
    [stepping],
  );

  const runner = useMemo(() => ({ start, step, stop, stepping }), [start, step, stop, stepping]);
  return { run: runner, waiting };
}
