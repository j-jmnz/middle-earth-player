// A run of revealed cards that waits for the player (docs/design-system-table.md, Motion, Reveal; After each reveal set to Wait for a tap):
// the state's clocks run to the moment a card stands at full size and stop there, and a tap on Continue runs them on to the next card's
// stop, and after the last card to their ends. A touch on the table never moves the run on: while a card is still on its way it brings it
// to its stop at once, and while a card waits it does nothing here (a touch on that card opens its preview, hand-gestures.native.ts).
// The card clock and the token clock run in step, so a token pop that waits for a card waits for the tap too. The run's steps are pure
// (motion/reveal-run.ts, StepRun); this hook runs the clocks for them. card-motion.native.tsx starts a run here in place of its one timing, or
// from where its clock is when the player asks to hold each card (Hold each card). Stop holding releases the run: it moves on now, and each
// later card holds for its delay at its stop and moves on by itself; a touch then ends the run, as it ends one that moves on by itself.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cancelAnimation, ReduceMotion, useAnimatedReaction, useSharedValue, withDelay, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { easingOf } from "../../ui/motion-run.ts";
import { tableSettings } from "../../ui/table-settings.ts";
import { clockMs } from "./pose.ts";
import { holdingAt, type Visit } from "./reveal.ts";
import { arriveAt, holdStops, jumpLeg, nextLeg, releaseHolds, startRun, touchOf, type RevealWait, type StepRun } from "./reveal-run.ts";

/** What runs a run that waits for taps. Its identity stays the same for the table's life, so an effect that lists it does not run again. */
export type RevealRun = {
  /**
   * Starts a run for the state `at` with its stops (scaled ms) over clocks of `scaled` and `fxScaled` ms; `done` is called once the last card is in its place.
   * `from` (scaled ms): the clocks are already there (a run that moved on by itself, now held), and the run goes on from them to its next stop.
   */
  start: (at: number, stops: readonly number[], scaled: number, fxScaled: number, done: (at: number) => void, from?: number) => void;
  /** Stop holding: the run moves on now, and at each later stop it holds `delays[i]` (scaled ms) and moves on by itself. */
  release: (delays: readonly number[]) => void;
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

/**
 * The run, the card that waits for a tap, if any, the state whose run this is while one runs (`active`), and whether Stop holding released it
 * (`released`).
 */
export function useRevealSteps(progress: SharedValue<number>, fxProgress: SharedValue<number>): { run: RevealRun; waiting: RevealWait | null; active: number | null; released: boolean } {
  const run = useRef<StepRun | null>(null);
  const done = useRef<(at: number) => void>(() => {});
  // The holds of a released run, by stop; null while the run waits for taps.
  const delays = useRef<readonly number[] | null>(null);
  const [waiting, setWaiting] = useState<RevealWait | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const [released, setReleased] = useState(false);
  const stepping = useSharedValue(false);
  const cardJump = useSharedValue(-1);
  const fxJump = useSharedValue(-1);

  // The next leg, for the end of a leg (`arrived`), which `go` itself names: set once `go` is made.
  const goOn = useRef<(now: StepRun, hold: number) => void>(() => {});

  // The run as a step left it: waiting at a stop, moving, or ended.
  const settle = useCallback(
    (at: number, next: StepRun | null, wait: RevealWait | null) => {
      run.current = next;
      setWaiting(wait);
      if (next) return;
      stepping.set(false);
      delays.current = null;
      setActive(null);
      setReleased(false);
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
      if (reached.stale) return;
      settle(at, reached.run, reached.wait);
      // A released run holds its card for its delay at the stop and moves on by itself.
      const holds = delays.current;
      if (holds && reached.run && reached.wait) goOn.current(reached.run, holds[reached.wait.index] ?? 0);
    },
    [settle],
  );

  // Runs both clocks over the next leg, after `hold` ms (a released run's card holding at its stop).
  const go = useCallback(
    (now: StepRun, hold: number) => {
      const { run: moving, leg } = nextLeg(now);
      run.current = moving;
      setWaiting(null);
      const { at, leg: number } = moving;
      // Never Reanimated's reduced motion, which would end the leg at once: a still reveal waits on this clock under reduced motion too.
      const fxTiming = withTiming(leg.fx, { duration: leg.fxMs, easing: easingOf("linear"), reduceMotion: ReduceMotion.Never });
      cancelAnimation(fxProgress);
      fxProgress.set(hold > 0 ? withDelay(hold, fxTiming, ReduceMotion.Never) : fxTiming);
      const cardTiming = withTiming(leg.card, { duration: leg.cardMs, easing: easingOf("linear"), reduceMotion: ReduceMotion.Never }, (finished) => {
        "worklet";
        if (finished) scheduleOnRN(arrived, at, number);
      });
      cancelAnimation(progress);
      progress.set(hold > 0 ? withDelay(hold, cardTiming, ReduceMotion.Never) : cardTiming);
    },
    [progress, fxProgress, arrived],
  );

  useEffect(() => {
    goOn.current = go;
  }, [go]);

  const start = useCallback(
    (at: number, stops: readonly number[], scaled: number, fxScaled: number, onDone: (at: number) => void, from?: number) => {
      done.current = onDone;
      delays.current = null;
      setActive(at);
      setReleased(false);
      stepping.set(true);
      cardJump.set(-1);
      fxJump.set(-1);
      if (from == null) {
        progress.set(0);
        fxProgress.set(fxScaled === 0 ? 1 : 0);
      }
      go(startRun(at, stops, scaled, fxScaled, from ?? 0), 0);
    },
    [go, stepping, cardJump, fxJump, progress, fxProgress],
  );

  // A released run, touched: it ends at once, as a run that moves on by itself does, and the cues it jumps over do not play.
  const finish = useCallback(
    (now: StepRun) => {
      cancelAnimation(progress);
      cancelAnimation(fxProgress);
      cardJump.set(1);
      fxJump.set(1);
      progress.set(1);
      fxProgress.set(1);
      settle(now.at, null, null);
    },
    [progress, fxProgress, cardJump, fxJump, settle],
  );

  const step = useCallback((): boolean => {
    const now = run.current;
    if (!now) return false;
    if (now.paused) {
      go(now, 0);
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
    const touch = touchOf(now, delays.current != null);
    if (touch === "finish") finish(now);
    else if (touch === "jump") step();
    return true;
  }, [step, finish]);

  const release = useCallback(
    (holds: readonly number[]) => {
      const now = run.current;
      if (!now) return;
      delays.current = holds;
      setReleased(true);
      if (now.paused) go(now, 0);
    },
    [go],
  );

  const stop = useCallback(
    (at: number) => {
      if (run.current?.at !== at) return;
      run.current = null;
      delays.current = null;
      stepping.set(false);
      cardJump.set(-1);
      fxJump.set(-1);
      setWaiting(null);
      setActive(null);
      setReleased(false);
    },
    [stepping, cardJump, fxJump],
  );

  const runner = useMemo(() => ({ start, release, step, hurry, stop, stepping, cardJump, fxJump }), [start, release, step, hurry, stop, stepping, cardJump, fxJump]);
  return { run: runner, waiting, active, released };
}

/**
 * The state a run belongs to and what Hold each card and Stop holding read of it: its revealed cards, its clocks (`progress` and `epoch`,
 * card-motion.native.tsx, Clock) and their scaled lengths, the clock's scale `k`, and `done`, called once the last card is in its place.
 * `holdable`: a run that moves on by itself shows its cards now and none waits for a tap.
 */
export type HoldRun = { at: number; visits: readonly Visit[]; k: number; scaled: number; fxScaled: number; progress: SharedValue<number>; epoch: SharedValue<number>; done: (at: number) => void; holdable: boolean };

/**
 * Hold each card and Stop holding (docs/design-system-table.md, Motion, Reveal). `holdEach` sets After each reveal to Wait for a tap and holds
 * the run at the end of the hold of the card shown now (holdStops); `stopHolding` sets it to Move on and releases the run (releaseHolds).
 * `holdable`: Hold each card is offered, only while a card is shown or holds large (holdingAt), not on its way to its place or between cards.
 */
export function useRevealHolds(steps: RevealRun, hold: HoldRun): { holdEach: () => void; stopHolding: () => void; holdable: boolean } {
  const { at, visits, k, scaled, fxScaled, progress, epoch, done } = hold;
  const [shown, setShown] = useState(false);
  const span = Math.max(1, scaled);
  useAnimatedReaction(
    () => visits.length > 0 && holdingAt(visits, clockMs(epoch.get(), at, progress.get(), span), k),
    (now, was) => {
      if (now !== was) scheduleOnRN(setShown, now);
    },
    [visits, at, span, k],
  );
  const holdEach = useCallback(() => {
    tableSettings.getState().update({ revealWait: "tap" });
    if (!hold.holdable) return;
    steps.start(at, holdStops(visits).map((stop) => stop * k), scaled, fxScaled, done, progress.get() * scaled);
  }, [steps, hold.holdable, at, visits, k, scaled, fxScaled, done, progress]);
  const stopHolding = useCallback(() => {
    tableSettings.getState().update({ revealWait: "auto" });
    steps.release(releaseHolds(visits, k));
  }, [steps, visits, k]);
  return { holdEach, stopHolding, holdable: hold.holdable && shown };
}
