// A run of revealed cards that waits for the player (docs/design-system-table.md, Motion, Reveal; After each reveal set to Wait for a tap):
// the state's clocks run to the moment a card stands at full size and stop there, and a tap on Continue runs them on to the next card's
// stop, and after the last card to their ends. A touch on the table never moves the run on: while a card is still on its way it brings it
// to its stop at once, and while a card waits it does nothing here (a touch on that card opens its preview, hand-gestures.native.ts).
// The card clock and the token clock run in step, so a token pop that waits for a card waits for the tap too. The run's steps are pure
// (motion/reveal.ts, StepRun); this hook runs the clocks for them. card-motion.native.tsx starts a run here in place of its one timing.
import { useCallback, useMemo, useRef, useState } from "react";
import { cancelAnimation, ReduceMotion, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { easingOf } from "../../ui/motion-run.ts";
import { arriveAt, jumpLeg, nextLeg, startRun, type RevealWait, type StepRun } from "./reveal.ts";

/** What runs a run that waits for taps. Its identity stays the same for the table's life, so an effect that lists it does not run again. */
export type RevealRun = {
  /** Starts a run for the state `at` with its stops (scaled ms) over clocks of `scaled` and `fxScaled` ms; `done` is called once the last card is in its place. */
  start: (at: number, stops: readonly number[], scaled: number, fxScaled: number, done: (at: number) => void) => void;
  /** Continue: on to the next card, or a card on its way to its stop brought there. False when no run waits for taps. */
  step: () => boolean;
  /** A touch on the table: a card on its way to its stop brought there; a card that waits stays. False when no run waits for taps. */
  hurry: () => boolean;
  /** Ends the run of the state `at` where it is (a new state, the table leaving). */
  stop: (at: number) => void;
  /** True on the UI thread while a run waits for taps: a touch then steps the run instead of finishing the clock (card-motion.native.tsx, finishMotions). */
  stepping: SharedValue<boolean>;
  /** The card clock's and the token clock's values a touch jumped them to: a jump is not a pass, so the cues it skips do not play (card-motion.native.tsx, useClockCues). */
  cardJump: SharedValue<number>;
  fxJump: SharedValue<number>;
};

/** The run, and the card that waits for a tap, if any. */
export function useRevealSteps(progress: SharedValue<number>, fxProgress: SharedValue<number>): { run: RevealRun; waiting: RevealWait | null } {
  const run = useRef<StepRun | null>(null);
  const done = useRef<(at: number) => void>(() => {});
  const [waiting, setWaiting] = useState<RevealWait | null>(null);
  const stepping = useSharedValue(false);
  const cardJump = useSharedValue(-1);
  const fxJump = useSharedValue(-1);

  // The run as a step left it: waiting at a stop, moving, or ended.
  const settle = useCallback(
    (at: number, next: StepRun | null, wait: RevealWait | null) => {
      run.current = next;
      setWaiting(wait);
      if (next) return;
      stepping.set(false);
      done.current(at);
    },
    [stepping],
  );

  // The clocks reached the end of a leg on the UI thread.
  const arrived = useCallback(
    (at: number, leg: number) => {
      const now = run.current;
      if (!now || now.at !== at) return;
      const reached = arriveAt(now, leg);
      if (!reached.stale) settle(at, reached.run, reached.wait);
    },
    [settle],
  );

  // Runs both clocks over the next leg.
  const go = useCallback(
    (now: StepRun) => {
      const { run: moving, leg } = nextLeg(now);
      run.current = moving;
      setWaiting(null);
      const { at, leg: number } = moving;
      cancelAnimation(fxProgress);
      fxProgress.set(withTiming(leg.fx, { duration: leg.fxMs, easing: easingOf("linear"), reduceMotion: ReduceMotion.Never }));
      cancelAnimation(progress);
      progress.set(
        // Never Reanimated's reduced motion, which would end the leg at once: a still reveal waits on this clock under reduced motion too.
        withTiming(leg.card, { duration: leg.cardMs, easing: easingOf("linear"), reduceMotion: ReduceMotion.Never }, (finished) => {
          "worklet";
          if (finished) scheduleOnRN(arrived, at, number);
        }),
      );
    },
    [progress, fxProgress, arrived],
  );

  const start = useCallback(
    (at: number, stops: readonly number[], scaled: number, fxScaled: number, onDone: (at: number) => void) => {
      done.current = onDone;
      stepping.set(true);
      cardJump.set(-1);
      fxJump.set(-1);
      progress.set(0);
      fxProgress.set(fxScaled === 0 ? 1 : 0);
      go(startRun(at, stops, scaled, fxScaled));
    },
    [go, stepping, cardJump, fxJump, progress, fxProgress],
  );

  const step = useCallback((): boolean => {
    const now = run.current;
    if (!now) return false;
    if (now.paused) {
      go(now);
      return true;
    }
    // On its way to its stop: brought there at once, its cues skipped. After the last card, both clocks go to their ends.
    const jumped = jumpLeg(now);
    cancelAnimation(progress);
    cancelAnimation(fxProgress);
    cardJump.set(jumped.leg.card);
    fxJump.set(jumped.leg.fx);
    progress.set(jumped.leg.card);
    fxProgress.set(jumped.leg.fx);
    settle(now.at, jumped.run, jumped.wait);
    return true;
  }, [go, settle, progress, fxProgress, cardJump, fxJump]);

  const hurry = useCallback((): boolean => {
    const now = run.current;
    if (!now) return false;
    if (!now.paused) step();
    return true;
  }, [step]);

  const stop = useCallback(
    (at: number) => {
      if (run.current?.at !== at) return;
      run.current = null;
      stepping.set(false);
      cardJump.set(-1);
      fxJump.set(-1);
      setWaiting(null);
    },
    [stepping, cardJump, fxJump],
  );

  const runner = useMemo(() => ({ start, step, hurry, stop, stepping, cardJump, fxJump }), [start, step, hurry, stop, stepping, cardJump, fxJump]);
  return { run: runner, waiting };
}
