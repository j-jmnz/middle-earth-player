// The steps of a run of reveals that waits for taps (docs/design-system-table.md, Motion, Reveal): where it stops, which leg runs, and
// what the end of a leg or a touch does. Pure: reveal-steps.ts runs the clocks these legs name, and reveal.ts says when each card turns.
import { MOTION } from "../../ui/motion-tokens.ts";
import { holdEnd, type Visit } from "./reveal.ts";

/** A segment of a run that waits for taps (reveal-steps.ts): where the card clock and the token clock go next, as shares of their spans, and over how long each. */
export type Leg = { card: number; cardMs: number; fx: number; fxMs: number };

/**
 * The leg from `from` to `to`, ms on the scaled clock after the state was drawn. `to` null runs both clocks to their ends. A clock of
 * length 0 is already at its end.
 */
export function legOf(from: number, to: number | null, scaled: number, fxScaled: number): Leg {
  const share = (at: number, span: number) => (span > 0 ? Math.min(1, at / span) : 1);
  const left = (at: number, span: number) => Math.max(0, Math.min(at, span) - Math.min(from, span));
  if (to == null) return { card: 1, cardMs: left(scaled, scaled), fx: 1, fxMs: left(fxScaled, fxScaled) };
  return { card: share(to, scaled), cardMs: left(to, scaled), fx: share(to, fxScaled), fxMs: left(to, fxScaled) };
}

/** Which card of the run waits for a tap now: its place in the run and how many wait in all, for the state `at`. */
export type RevealWait = { at: number; index: number; count: number };

/**
 * A run that waits for taps, as the JavaScript thread keeps it (reveal-steps.ts): the state it belongs to, its stops (ms on the scaled
 * clock), the next stop the clocks go to, where they are now, whether they stand still at a stop, and the number of the leg that runs, so
 * the end of a leg that a touch already ended is not taken twice.
 */
export type StepRun = { at: number; stops: readonly number[]; next: number; now: number; paused: boolean; leg: number; scaled: number; fxScaled: number };

/** A run for the state `at`, before its first leg, its clocks at `now` (0 for a run from the state's start): it goes on to the first stop not behind them. */
export function startRun(at: number, stops: readonly number[], scaled: number, fxScaled: number, now = 0): StepRun {
  const next = stops.findIndex((stop) => stop >= now);
  return { at, stops, next: next < 0 ? stops.length : next, now, paused: true, leg: 0, scaled, fxScaled };
}

/**
 * Where a run that moves on by itself stops once the player asks to hold each card (Hold each card), ms on the clock after the state was drawn, unscaled:
 * each card at the end of its hold, at full size just before it leaves. A card already on its way to its place is not stopped (startRun skips it).
 */
export function holdStops(visits: readonly Visit[]): number[] {
  return visits.map((visit) => visit.start + holdEnd(visit.pace));
}

/** The run's next leg: to the next stop, or after the last one to the clocks' ends. */
export function nextLeg(run: StepRun): { run: StepRun; leg: Leg } {
  return { run: { ...run, paused: false, leg: run.leg + 1 }, leg: legOf(run.now, run.stops[run.next] ?? null, run.scaled, run.fxScaled) };
}

/**
 * The clocks reached the end of leg `leg`: at a stop the run waits there for a tap (`wait`), after the last stop it has ended (`run`
 * null). The end of a leg that is not the one running changes nothing (`stale`).
 */
export function arriveAt(run: StepRun, leg: number): { run: StepRun | null; wait: RevealWait | null; stale: boolean } {
  if (leg !== run.leg || run.paused) return { run, wait: null, stale: true };
  if (run.next >= run.stops.length) return { run: null, wait: null, stale: false };
  const index = run.next;
  return { run: { ...run, now: run.stops[index] ?? run.now, paused: true, next: index + 1 }, wait: { at: run.at, index, count: run.stops.length }, stale: false };
}

/** A touch while a leg runs: the clocks jump to its end (`leg`), and the run takes that end as reached. */
export function jumpLeg(run: StepRun): { run: StepRun | null; wait: RevealWait | null; leg: Leg } {
  const leg = legOf(run.now, run.stops[run.next] ?? null, run.scaled, run.fxScaled);
  const jumped = { ...run, leg: run.leg + 1 };
  const reached = arriveAt(jumped, jumped.leg);
  return { run: reached.run, wait: reached.wait, leg };
}

/**
 * How long each card of a released run (Stop holding) holds at its stop before it moves on by itself, scaled ms, by stop: a card of a run
 * planned to wait for taps (`pace.tap`, which has no timed hold) holds for `revealHold`, as a card of a run that moves on by itself does; a
 * card that Hold each card stopped stands at the end of its hold already, so it moves on at once.
 */
export function releaseHolds(visits: readonly Visit[], k: number): number[] {
  return visits.map((visit) => (visit.pace.tap ? MOTION.revealHold.ms * visit.pace.stretch * k : 0));
}

/**
 * What a touch on the table does to a run (reveal-steps.ts, hurry): a released run ends at once, as a run that moves on by itself does
 * (`finish`); a card on its way to its stop is brought there (`jump`); a card that waits stays (`none`).
 */
export function touchOf(run: StepRun, released: boolean): "finish" | "jump" | "none" {
  if (released) return "finish";
  return run.paused ? "none" : "jump";
}

/**
 * The line under revealed card `index` shown large: none while it waits for a tap (the panel beside it says it), nor for a card of a run
 * planned to wait until Stop holding released the run; `caption` otherwise.
 */
export function captionOf(caption: string, visit: Visit, index: number, waiting: RevealWait | null, released: boolean): string {
  return (visit.pace.tap && !released) || waiting?.index === index ? "" : caption;
}
