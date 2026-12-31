// The canvas's card motion (docs/design-system-table.md, Motion; phase 23): when the table changes, each card moves from where it was,
// a drawn card flips and rises on an arc, a played card lifts and lands with a squash, and a card that left shakes and shrinks to
// its pile. motion.ts says what each card does and motion/pose.ts works the pose out of one clock; this file runs that clock on the
// UI thread and draws the cards through it. The canvas still draws only when what it shows changes: the clock runs for one state
// and stops, and there is no idle loop. A touch on the canvas finishes it at once (finishMotions); it never delays an intent. A run of
// revealed cards that waits for taps (reveal-steps.ts) stops at each card instead, and only its Continue moves it on.
// A state with a combat spotlight (spotlight/gate.ts) waits for it: its cards stand where they were under the spotlight's enlarged
// copies, and its clocks start when the spotlight ends (or are set to the end when a tap skipped it).
import { Group, vec } from "@shopify/react-native-skia";
import { useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { cancelAnimation, ReduceMotion, useAnimatedReaction, useDerivedValue, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { useStore } from "zustand";

import type { ScenarioState } from "../../rules/core/state.ts";
import type { Clash } from "../store/clash.ts";
import { cardFrame } from "../canvas/frame.ts";
import { tickLand } from "../../ui/haptics.ts";
import { playSound, primeSounds } from "../../ui/sound/sound.ts";
import type { CardSlot, TableLayout } from "../layout/layout.ts";
import { easingOf, useMotionScale, useRevealScale, useStillRevealScale } from "../../ui/motion-run.ts";
import { tableSettings } from "../../ui/table-settings.ts";
import { clockMs, ghostPoseAt, landAt, motionEnd, motionSpan, poseAt } from "./pose.ts";
import { kindMoves, motionKind } from "./kind.ts";
import { UpdateLog } from "./update-log.ts";
import { motionsBetween, movesNothing, slotRotation, still, turnedFrom, type Ghost, type Motion } from "./motion.ts";
import { clockScale, revealCut, revealPace, revealPlan, veilAt, visitsEnd, visitStops, type RevealPace, type Visit } from "./reveal.ts";
import type { RevealWait } from "./reveal-run.ts";
import { useRevealHolds, useRevealSteps } from "./reveal-steps.ts";
import { setRevealNext } from "./reveal-wait-store.ts";
import { setRevealVeil } from "./reveal-veil.ts";
import { pileSeatOf } from "../store/pile-ids.ts";
import type { TableStore } from "../store/store.ts";
import { fxPlan, fxSpan, type Fx } from "./token-fx.ts";
import { tokenDeltas } from "./token-deltas.ts";
import { fxCues, motionCues, passedCues, type SoundCue } from "./motion-sounds.ts";
import { useSpotlightHold } from "../spotlight/use-spotlight.ts";

/** What one state's motion is: the cards' motions, the cards that left, the revealed cards shown large in turn (motion/reveal.ts), the token changes, and which state it is (`at`). */
export type Moves = { motions: ReadonlyMap<string, Motion>; ghosts: readonly Ghost[]; visits: readonly Visit[]; fx: readonly Fx[]; at: number };

/**
 * One state's clock. `progress` runs 0 to 1 over `span` ms (already scaled), `epoch` is the state the UI thread has caught up with
 * (until it has, a slot is drawn where it starts, not where it ends; once a newer state's clock runs, where it ends: motion/pose.ts, clockMs),
 * `k` is the motion scale.
 */
export type Clock = { progress: SharedValue<number>; epoch: SharedValue<number>; at: number; k: number; span: number };

/**
 * A touch on the canvas finishes the running card motions at once: their progress is set to 1, which jumps past the landing and so plays
 * no landing tick (the reaction in `useCardMotion` ticks only as the clock passes the landing, never for a jump to the end), so no haptic
 * follows a card that was snapped into place. `clear` (on the JavaScript thread) also skips a combat spotlight that is playing. The token pops and floating numbers have a clock of their own and keep running.
 * While a run of revealed cards waits for taps (`stepping`), the clock is left to the run: `clear` brings a card on its way to its stop, and never moves the run on.
 */
export function finishMotions(progress: SharedValue<number>, stepping: SharedValue<boolean>, clear: () => void): void {
  "worklet";
  if (!stepping.get()) {
    cancelAnimation(progress);
    progress.set(1);
  }
  scheduleOnRN(clear);
}

/**
 * A card let go on a drop target, and where (hand-gestures.native.ts): its slot then, the copy's offset from that slot's centre and its
 * scale. Until its copy is home, a state that moves the card starts its motion from that point, not from its slot. `placed`: it was let go
 * over another place in the hand, whose other cards had already moved aside for it (canvas/hand/hand-gap.native.ts), so they do not move again.
 */
export type LetGo = { cardId: string; from: CardSlot; dx: number; dy: number; scale: number; placed?: boolean };

// The motion of a card a drop played at once starts where it was let go: the copy's point and size, upright.
function fromLetGo(motions: ReadonlyMap<string, Motion>, letGo: LetGo | null, before: TableLayout): ReadonlyMap<string, Motion> {
  const motion = letGo ? motions.get(letGo.cardId) : undefined;
  if (!letGo || !motion || still(motion)) return motions;
  // The order was drawn already: this is a later layout, which moves the card from its new place.
  if (letGo.placed && !before.slots.some((slot) => slot.id === letGo.cardId && slot.x === letGo.from.x && slot.y === letGo.from.y)) return motions;
  const out = new Map(motions);
  if (letGo.placed) {
    for (const slot of before.slots) {
      const own = slot.zone === "hand" ? motions.get(slot.id) : undefined;
      if (own) out.set(slot.id, { ...own, dx: 0, dy: 0, fromRot: own.toRot });
    }
  }
  out.set(letGo.cardId, { ...motion, dx: motion.dx + letGo.dx, dy: motion.dy + letGo.dy, scale: motion.scale * letGo.scale, fromRot: 0 });
  return out;
}

// `actingLayout`: the last layout drawn from the acting seat's side, which a peek that ends with a new state is diffed from (motion/kind.ts).
// `cues` and `pops`: the state's sounds on its card clock and on its token clock (motion-sounds.ts).
type Track = { layout: TableLayout; actingLayout: TableLayout; seat: number; acting: number; moves: Moves; span: number; fxSpan: number; cues: readonly SoundCue[]; pops: readonly SoundCue[] };

// The track for a new layout: how its cards move, and the token changes. `log` is read here, not in the hook, because what it holds changes
// without a render; every call is for a layout no call has seen, so the compiler's cache never answers with a stale update.
function nextTrack(track: Track, layout: TableLayout, seat: number, acting: number, k: number, pace: RevealPace, held: boolean, game: ScenarioState, clashes: readonly Clash[], log: UpdateLog, revealing: boolean, letGo: LetGo | null): Track {
  // A layout that no update of the store moved (the rings of the last move's line going, the rows' reach measured) while the revealed cards
  // have their turns keeps the state's motions and its clock: the run goes on over the new layout. A canvas of a new size (a window resized, a
  // tablet turned) does not: the large cards were placed on the old one, so the run ends and the table is drawn at rest.
  const resized = track.layout.width !== layout.width || track.layout.height !== layout.height;
  if (revealing && !resized && track.moves.visits.length > 0 && log.pending() == null) return { ...track, layout, actingLayout: seat === acting ? layout : track.actingLayout, seat, acting };
  // A layout that no update of the store moved and that moves no card (the last move's rings, a fold's keep) keeps the state's motions and
  // its clock too: a fresh diff would find nothing moving and snap a card still on its way (a played card, a picked attacker) to its place.
  if (log.pending() == null && seat === track.seat && movesNothing(track.layout, layout)) return { ...track, layout, actingLayout: seat === acting ? layout : track.actingLayout, seat, acting };
  const prevGame = log.pending()?.prev ?? game;
  const zoneNow = (cardId: string) => game.cards[cardId]?.zone ?? null;
  // The state's own motions, or a peek or a seat handoff, which are drawn at rest (motion/kind.ts). A peek that ends with a new state is
  // diffed from the layout the acting seat had, so a card played from its hand still lifts and lands and a drawn one is still dealt.
  const kind = motionKind(prevGame, game, track.seat, seat, track.acting, acting);
  const from = kind === "ordinary" && track.seat !== seat ? track.actingLayout : track.layout;
  const sameSize = from.width === layout.width && from.height === layout.height;
  const animate = k > 0 && sameSize && kindMoves(kind);
  const diffed = animate ? motionsBetween(from, layout, zoneNow, { pileSeat: (cardId) => pileSeatOf(game, cardId), zoneWas: (cardId) => prevGame.cards[cardId]?.zone ?? null, grappledFrom: (cardId) => (prevGame.cards[cardId]?.zone === "grappled" ? (prevGame.cards[cardId]?.host ?? null) : null), turnedFrom: (cardId) => turnedFrom(prevGame, game, cardId) }) : motionsBetween(null, layout, zoneNow);
  // The cards the tap revealed are shown large, one after the other, and what each one's effect moved waits for it (motion/reveal.ts). A seat
  // handoff, drawn at rest, still shows them: the staging area and the encounter deck are every seat's. Under reduced motion (`k` 0) they are
  // shown still (`pace.still`) and every other card snaps.
  const reveals = sameSize && (kindMoves(kind) || kind === "handoff") ? log.reveals() : [];
  const between = revealPlan({ ...diffed, motions: fromLetGo(diffed.motions, animate ? letGo : null, from) }, from, layout, reveals, pace);
  // A token pops once its card has arrived; a card off the table shows none. The damage a spotlight's attacks placed pops in the
  // spotlight, at the end of its burst, so the state's own pop leaves out that much of the change (archery or an effect's damage on
  // the same card keeps its pop and its number).
  const placed = new Map<string, number>();
  if (held) for (const clash of clashes) placed.set(clash.target, (placed.get(clash.target) ?? 0) + clash.damage);
  const deltas = (kind === "peek" ? [] : tokenDeltas(prevGame, game)).flatMap((delta) => {
    const change = delta.change - (delta.token === "damage" ? (placed.get(delta.cardId) ?? 0) : 0);
    return change === 0 ? [] : [{ ...delta, change }];
  });
  const fx = animate
    ? fxPlan(deltas, (cardId) => {
        const slot = layout.slots.find((candidate) => candidate.id === cardId && candidate.kind !== "pile");
        const motion = slot ? between.motions.get(slot.id) : undefined;
        return slot ? Math.max(motion && !still(motion) ? motionEnd(motion) : 0, between.waitOf(cardId)) : null;
      })
    : [];
  // A state held for a spotlight that destroyed a target: the spotlight plays the kill and the death, so the shake makes no discard sound.
  const killed = held && clashes.some((clash) => clash.destroyed);
  // Each revealed card turns over with the flip's sound as its turn begins; a still card does not turn, so it makes no sound.
  const turns = between.visits.filter((visit) => !visit.pace.still).map((visit): SoundCue => ({ at: visit.start, slot: "card.flip" }));
  const cues = [...(animate ? motionCues(between.motions, between.ghosts, layout.slots, new Set(from.slots.map((slot) => slot.id)), killed) : []), ...turns].sort((a, b) => a.at - b.at);
  const span = Math.max(animate ? motionSpan(between) : 0, visitsEnd(between.visits));
  return { layout, actingLayout: seat === acting ? layout : track.actingLayout, seat, acting, moves: { motions: between.motions, ghosts: between.ghosts, visits: between.visits, fx, at: track.moves.at + 1 }, span, fxSpan: animate ? fxSpan(fx) : 0, cues, pops: fxCues(fx) };
}

const NO_TIMES: readonly number[] = [];

function tickLandAt(): void {
  tickLand();
}

function playCue(cues: readonly SoundCue[], index: number): void {
  const cue = cues[index];
  if (cue) playSound(cue.slot);
}

/** Calls `onCue(i)` on the JavaScript thread as a clock running 0 to 1 over `span` ms passes `times[i]` (ms, scaled), by the rule of `passedCues` (motion-sounds.ts). */
function useClockCues(progress: SharedValue<number>, span: number, times: readonly number[], onCue: (index: number) => void, jumped: SharedValue<number>): void {
  useAnimatedReaction(
    () => progress.get(),
    (value, was) => {
      for (const index of passedCues(value, was, span, times, jumped.get())) scheduleOnRN(onCue, index);
    },
    [times, span, onCue, jumped],
  );
}

/**
 * Works out the motion of each new layout once, during the render (React's pattern for state that follows a prop), and runs the
 * clock for it. With the scale at 0 (reduced motion), or when the canvas changed size, nothing moves and the clock is done, but for the
 * revealed cards shown still under reduced motion, which the clock runs at the reveal speed (motion/reveal.ts, clockScale).
 */
export type Hurry = { progress: SharedValue<number>; stepping: SharedValue<boolean>; clear: () => void };

/**
 * The revealed card that waits for a tap (reveal-steps.ts), and the tap that moves the run on: the table's Continue. `holdable`: a run that moves on by
 * itself shows its cards now, and `holdEach` (Hold each card) sets After each reveal to Wait for a tap and holds this run from its card shown now (or the
 * next, once that one is on its way to its place). `stopHolding` (Stop holding) sets it to Move on and releases the run: it moves on now and by itself after.
 * `released`: the run was released, so its cards show their line under them again.
 */
export type RevealStep = { waiting: RevealWait | null; next: () => void; holdable: boolean; holdEach: () => void; stopHolding: () => void; released: boolean };

export function useCardMotion(store: TableStore, layout: TableLayout, seat: number, acting: number, letGo: LetGo | null = null): { moves: Moves; clock: Clock; fxClock: Clock; k: number; hurry: Hurry; step: RevealStep } {
  const k = useMotionScale();
  // The revealed cards' turns have their own speed, and may wait for a tap (table-settings.ts, revealSpeed and revealWait).
  const tap = useStore(tableSettings, (state) => state.settings.revealWait === "tap");
  const pace = revealPace(k, useRevealScale(), tap);
  const held = useSpotlightHold(store);
  // The state and the attacks a new layout is drawn from, taken from the store here so the compiler sees them as dependencies.
  const game = useStore(store, (state) => state.game);
  const clashes = useStore(store, (state) => state.spotlight.clashes);
  const [track, setTrack] = useState<Track>(() => ({ layout, actingLayout: layout, seat, acting, moves: { ...motionsBetween(null, layout, () => null), visits: [], fx: [], at: 1 }, span: 0, fxSpan: 0, cues: [], pops: [] }));
  // What moved this layout: each update of the store is used by the first new layout after it (update-log.ts).
  const [log] = useState(() => new UpdateLog(store.getState().game));
  useEffect(() => store.subscribe((state, before) => log.note(state, before)), [store, log]);
  // Whether an intent's revealed cards still wait to be shown or are being shown (store.ts, `revealing`).
  const revealing = useStore(store, (state) => state.revealing);
  if (track.layout !== layout) setTrack(nextTrack(track, layout, seat, acting, k, pace, held, game, clashes, log, revealing, letGo));
  const { moves, span } = track;
  // The clock's scale: the motion scale, or under reduced motion the reveal speed's while the state shows still cards (motion/reveal.ts, clockScale).
  // `k` stays the motion scale for what the hook hands on (the spotlight, the gestures).
  const kc = clockScale(k, useStillRevealScale(), moves.visits);
  const progress = useSharedValue(1);
  const fxProgress = useSharedValue(1);
  const epoch = useSharedValue(0);
  const { run: steps, waiting: tapWait, active: stepAt, released } = useRevealSteps(progress, fxProgress);
  const scaled = Math.ceil(span * kc);
  const fxScaled = Math.ceil(track.fxSpan * kc);
  // The state whose revealed cards are being shown in turn (or wait for a spotlight to end), if any: what waits for them waits until this
  // is cleared (store.ts, `revealing`; motion/reveal-hold.ts). `at` names the state a run belongs to, so the end of an earlier run never
  // clears the mark of the one that replaced it.
  const showingFor = useRef<number | null>(null);
  const shownAll = useCallback(
    (at?: number) => {
      if (at != null && showingFor.current !== at) return;
      showingFor.current = null;
      store.getState().setRevealing(false);
    },
    [store],
  );
  // A touch: a spotlight that is playing is skipped (the clock jumping to its end drops the landing tick, below), and the token pops that
  // waited for a revealed card end with the run.
  const clear = useCallback(() => {
    store.getState().endSpotlight("skipped");
    // A run that waits for taps moves on only by its Continue: a touch brings a card on its way to its stop, and leaves one that waits.
    if (steps.hurry()) return;
    if (showingFor.current != null) {
      cancelAnimation(fxProgress);
      fxProgress.set(1);
    }
    shownAll();
  }, [store, shownAll, fxProgress, steps]);
  // The state whose clock was started here: Activity runs the effect again when the table shows again, and the state does not play twice.
  const ranFor = useRef<number | null>(null);
  // The state a spotlight is holding: its clocks wait at 0, so its cards stand where they were.
  const waiting = useRef<number | null>(null);
  // The clocks' lengths, read when a new state starts; a change of either alone does not start the effect.
  const speed = useEffectEvent(() => ({ scaled, fxScaled, k: kc }));
  // Once per new state: start its clock. A change of the speed setting alone does not
  // play the last state again. A state held for a spotlight starts when the spotlight ends; a skipped one lands at once.
  useLayoutEffect(() => {
    const { scaled, fxScaled, k } = speed();
    const showing = moves.visits.length > 0;
    const at = moves.at;
    const end = () => {
      steps.stop(at);
      shownAll(at);
    };
    log.consume();
    epoch.set(moves.at);
    cancelAnimation(progress);
    cancelAnimation(fxProgress);
    if (held) {
      waiting.current = moves.at;
      progress.set(0);
      fxProgress.set(0);
      // Its revealed cards have their turns once the spotlight ends: what waits for them goes on waiting.
      if (showing) {
        showingFor.current = at;
        store.getState().setRevealing(true);
      } else shownAll();
      return end;
    }
    const landed = waiting.current === moves.at && store.getState().spotlight.ended === "skipped";
    waiting.current = null;
    const again = ranFor.current === at;
    ranFor.current = at;
    // A state that shows no revealed card large (none was revealed, a skipped spotlight landed it, it played already, nothing moves) ends the wait.
    if (landed || again || scaled === 0 || !showing) shownAll();
    if (landed || again) {
      progress.set(1);
      fxProgress.set(1);
      return;
    }
    // A run whose cards wait for taps stops at each one and starts both clocks itself (reveal-steps.ts); the token clock runs in step with it.
    const stops = scaled === 0 ? [] : visitStops(moves.visits).map((stop) => stop * k);
    if (stops.length > 0) {
      if (showing) {
        showingFor.current = at;
        store.getState().setRevealing(true);
      }
      steps.start(at, stops, scaled, fxScaled, shownAll);
      return end;
    }
    fxProgress.set(fxScaled === 0 ? 1 : 0);
    if (fxScaled > 0) fxProgress.set(withTiming(1, { duration: fxScaled, easing: easingOf("linear") }));
    if (scaled === 0) {
      progress.set(1);
      return;
    }
    progress.set(0);
    if (showing) {
      showingFor.current = at;
      store.getState().setRevealing(true);
    }
    // The clock is the app's own scale: Reanimated's reduced motion would end it at once, and a still reveal runs on it under reduced motion.
    progress.set(
      withTiming(1, { duration: scaled, easing: easingOf("linear"), reduceMotion: ReduceMotion.Never }, (finished) => {
        "worklet";
        if (finished && showing) scheduleOnRN(shownAll, at);
      }),
    );
    // A table that leaves (the screen is hidden, the canvas unmounts) or a new state ends the run.
    return end;
  }, [moves, held, progress, fxProgress, epoch, log, store, shownAll, steps]);
  // Reduced motion came on while cards planned to move had their turns: nothing can draw them, so the run ends now and what waits for it goes on.
  const cut = revealCut(kc, moves.visits);
  const cutAt = moves.at;
  useLayoutEffect(() => {
    if (!cut) return;
    steps.stop(cutAt);
    cancelAnimation(progress);
    cancelAnimation(fxProgress);
    progress.set(1);
    fxProgress.set(1);
    shownAll(cutAt);
  }, [cut, cutAt, steps, progress, fxProgress, shownAll]);
  // An intent that revealed cards and brought no new layout has nothing to show: its wait ends here, after the effect above had its say.
  const momentSeq = useStore(store, (state) => state.moment?.seq ?? 0);
  useLayoutEffect(() => {
    if (showingFor.current != null) return;
    store.getState().setRevealing(false);
    log.dropReveals();
  }, [momentSeq, store, log]);
  // The tick of a played card's landing, as the clock passes it (the same moment the squash begins): `landing` ms after the state was
  // drawn at the motion scale, if the state plays and a card played from the hand lands in it. None when the state snaps (reduced motion:
  // `scaled` is 0), or waits for a spotlight (the clock stays at 0 until it ends), or the clock is set past the landing (a touch's hurry or
  // a skipped spotlight: it jumps to the end, and a jump is not a pass); a new state replaces this reaction and its landing. The state's
  // sounds (motion-sounds.ts) play by the same rule, on the card clock and on the token clock.
  const landing = landAt(moves.motions);
  // Each sound of the state is loaded as the state is drawn, ahead of the moment its clock passes it (sound.ts, primeSounds).
  useEffect(() => primeSounds([...track.cues, ...track.pops].map((cue) => cue.slot)), [track.cues, track.pops]);
  useClockCues(progress, scaled, scaled === 0 || landing == null ? NO_TIMES : [landing * kc], tickLandAt, steps.cardJump);
  useClockCues(progress, scaled, track.cues.map((cue) => cue.at * kc), (index) => playCue(track.cues, index), steps.cardJump);
  useClockCues(fxProgress, fxScaled, track.pops.map((cue) => cue.at * kc), (index) => playCue(track.pops, index), steps.fxJump);
  const clock = useMemo((): Clock => ({ progress, epoch, at: moves.at, k: kc, span: Math.max(1, scaled) }), [progress, epoch, moves.at, kc, scaled]);
  // The veil under the revealed cards, on the card clock, for the screen's header (reveal-veil.ts). Set while the table shows.
  const veil = useSharedValue(0);
  const visits = moves.visits;
  const veilSpan = Math.max(1, scaled);
  const veilAtState = moves.at;
  useAnimatedReaction(
    () => (visits.length === 0 ? 0 : veilAt(visits, clockMs(epoch.get(), veilAtState, progress.get(), veilSpan), kc)),
    (now, was) => {
      if (now !== was) veil.set(now);
    },
    [visits, veilAtState, veilSpan, kc],
  );
  useEffect(() => {
    setRevealVeil(veil);
    return () => {
      veil.set(0);
      setRevealVeil(null);
    };
  }, [veil]);
  const fxClock = useMemo((): Clock => ({ progress: fxProgress, epoch, at: moves.at, k: kc, span: Math.max(1, fxScaled) }), [fxProgress, epoch, moves.at, kc, fxScaled]);
  const hurry = useMemo(() => ({ progress, stepping: steps.stepping, clear }), [progress, steps.stepping, clear]);
  const next = useCallback(() => {
    steps.step();
  }, [steps]);
  const shownWait = tapWait?.at === moves.at ? tapWait : null;
  // The web's Space presses the Continue while a card waits (reveal-wait-store.ts).
  const waits = shownWait != null;
  useEffect(() => {
    setRevealNext(waits ? next : null);
    return () => setRevealNext(null);
  }, [waits, next]);
  // Hold each card and Stop holding (reveal-steps.ts, useRevealHolds).
  const holdRun = { at: moves.at, visits: moves.visits, k: kc, scaled, fxScaled, progress, epoch, done: shownAll, holdable: revealing && !held && moves.visits.length > 0 && !moves.visits.some((visit) => visit.pace.tap) && stepAt !== moves.at };
  const { holdEach, stopHolding, holdable } = useRevealHolds(steps, holdRun);
  const step = useMemo(() => ({ waiting: shownWait, next, holdable, holdEach, stopHolding, released }), [shownWait, next, holdable, holdEach, stopHolding, released]);
  return { moves, clock, fxClock, k, hurry, step };
}

/**
 * A slot in its place or moving into it. A card that does not move is drawn plain. One that does is posed by `poseAt` from the
 * clock: where it is, how big, how turned, how visible, and, for a flip, turned about its own axis showing its printed `back` until
 * the midpoint. The card turns (exhausted, the hand's fan) with its `frame` (the halo, edge, veil and beat ring, in
 * card-marks.native.tsx); `overlay` (tokens, effects, the check ring) moves with it but stays upright.
 */
export function Moving({ slot, motion, clock, children, back, frame, overlay, before }: { slot: CardSlot; motion: Motion; clock: Clock; children: ReactNode; back?: ReactNode; frame?: ReactNode; overlay?: ReactNode; before?: ReactNode }) {
  if (still(motion)) {
    const { cx, cy } = cardFrame(slot);
    return (
      <Group>
        <Group transform={[{ rotate: slotRotation(slot) }]} origin={vec(cx, cy)}>
          {children}
          {frame}
        </Group>
        {overlay}
      </Group>
    );
  }
  // A new state mounts a new Live (keyed by its clock), as the ghosts, the reveals and the token pops are: a pose kept from the state
  // before would be drawn on the new slot until the UI thread runs the new one, and with the epoch moved on it reads its old motion at
  // its start, so the card showed for a frame or two at another place of the table (the start of its last move). A new mount works its
  // first pose out of the new motion during the render.
  return (
    <Live key={clock.at} slot={slot} motion={motion} clock={clock} back={back} frame={frame} overlay={overlay} before={before}>
      {children}
    </Live>
  );
}

function Live({ slot, motion, clock, children, back, frame, overlay, before }: { slot: CardSlot; motion: Motion; clock: Clock; children: ReactNode; back?: ReactNode; frame?: ReactNode; overlay?: ReactNode; before?: ReactNode }) {
  const { cx, cy } = cardFrame(slot);
  const origin = vec(cx, cy);
  const { progress, epoch, at, k, span } = clock;
  const pose = useDerivedValue(() => poseAt(motion, clockMs(epoch.get(), at, progress.get(), span), k), [motion, at, k, span]);
  const transform = useDerivedValue(() => [{ translateX: pose.get().dx }, { translateY: pose.get().dy }, { scale: pose.get().scale }]);
  // An avatar never turns: the quarter turn of its motion is the progress of the fade from `before`, the look it had, to its look now (avatars/avatar-layer.native.tsx).
  const avatar = slot.frame != null;
  const turn = useDerivedValue(() => (avatar ? [{ scaleX: pose.get().flipX }] : [{ rotate: pose.get().rot }, { scaleX: pose.get().flipX }]));
  const fade = useDerivedValue(() => {
    const span = motion.toRot - motion.fromRot;
    return span === 0 ? 1 : Math.min(1, Math.max(0, (pose.get().rot - motion.fromRot) / span));
  }, [motion]);
  const opacity = useDerivedValue(() => pose.get().opacity);
  const faceOpacity = useDerivedValue(() => (pose.get().back ? 0 : 1));
  const backOpacity = useDerivedValue(() => (pose.get().back ? 1 : 0));
  return (
    <Group transform={transform} origin={origin} opacity={opacity}>
      <Group transform={turn} origin={origin}>
        {back ? (
          <>
            <Group opacity={faceOpacity}>{before ? <Fading before={before} fade={fade}>{children}</Fading> : children}</Group>
            <Group opacity={backOpacity}>{back}</Group>
          </>
        ) : before ? (
          <Fading before={before} fade={fade}>{children}</Fading>
        ) : (
          children
        )}
        {frame}
      </Group>
      {/* What is written on the face (tokens, effect pills) shows with the face. */}
      {back ? <Group opacity={faceOpacity}>{overlay}</Group> : overlay}
    </Group>
  );
}

// The look an avatar had under the look it has now, which fades in over it.
function Fading({ before, fade, children }: { before: ReactNode; fade: SharedValue<number>; children: ReactNode }) {
  return (
    <>
      {before}
      <Group opacity={fade}>{children}</Group>
    </>
  );
}

/** A card that left the table: it shakes if it was destroyed or discarded, then shrinks and fades toward its pile. */
export function Leaving({ ghost, clock, children }: { ghost: Ghost; clock: Clock; children: ReactNode }) {
  const { cx, cy } = cardFrame(ghost.slot);
  const { progress, epoch, at, k, span } = clock;
  const pose = useDerivedValue(() => ghostPoseAt(ghost, clockMs(epoch.get(), at, progress.get(), span), k), [ghost, at, k, span]);
  const transform = useDerivedValue(() => [{ translateX: pose.get().dx }, { translateY: pose.get().dy }, { scale: pose.get().scale }, { rotate: ghost.rot }]);
  const opacity = useDerivedValue(() => pose.get().opacity);
  return (
    <Group transform={transform} origin={vec(cx, cy)} opacity={opacity}>
      {children}
    </Group>
  );
}
