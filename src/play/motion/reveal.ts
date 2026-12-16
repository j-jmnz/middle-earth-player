// A revealed encounter card's turn (docs/design-system-table.md, Motion, Reveal): the cards a tap revealed are shown one after
// the other, each large over the table with the line that says what it did, and then go to their places: the staging area, an engagement
// area, or a pile for a card that left the table (a treachery). Whatever a card's effect moved waits for that card, and the rest of the
// state waits for the last one. Pure: the engine steps say which cards were revealed and what each touched, this file says when each
// thing starts, and motion/pose.ts and `visitPoseAt` work the poses out of the state's one clock. The turns have their own speed
// (`RevealPace`), and with After each reveal set to Wait for a tap each card waits at full size: this file holds the steps of such a run
// (`StepRun`), and reveal-steps.ts runs its clocks. The rule is already resolved; a touch on the canvas finishes a run that moves on by
// itself at once (card-motion.native.tsx, finishMotions). In a run that waits for taps only the Continue moves on: a touch brings to its stop
// a card that is on its way there, and a touch on the card that waits opens its preview.
import type { EngineStep } from "../../rules/core/intents.ts";
import type { ScenarioState, ZoneName } from "../../rules/core/state.ts";

import type { CardSlot, Rect, TableLayout } from "../layout/layout.ts";
import { MOTION, SHAPE } from "../../ui/motion-tokens.ts";
import type { PileId } from "../store/selectors.ts";
import { clamp01, ease, length } from "./curves.ts";
import { turnOf as slotTurn, still, type Ghost, type Motion } from "./motion.ts";

/**
 * One card an intent revealed: where it was, the steps its reveal ran before the next card's (or its own end) and the cards those name.
 * `ahead`: the cards the intent's steps named before its first reveal (a choice answered, an event played): they wait for no card.
 */
export type Reveal = { cardId: string; from: ZoneName | null; touched: ReadonlySet<string>; ahead: ReadonlySet<string>; before: ScenarioState; after: ScenarioState; steps: readonly EngineStep[] };

// The card ids a step names in its own fields (a target, a character, the cards a test discarded); a cause names the revealed card itself.
function namedBy(step: EngineStep, known: (id: string) => boolean, into: Set<string>): void {
  for (const value of Object.values(step)) {
    if (typeof value === "string" && known(value)) into.add(value);
    else if (Array.isArray(value)) for (const item of value) if (typeof item === "string" && known(item)) into.add(item);
  }
}

/** The cards an accepted intent revealed, in order, each with the steps of its own reveal: up to the next reveal, or to the end of its frame. */
export function revealsOf(before: ScenarioState, after: ScenarioState, steps: readonly EngineStep[]): Reveal[] {
  const known = (id: string) => before.cards[id] != null || after.cards[id] != null;
  const out: Reveal[] = [];
  const ahead = new Set<string>();
  const first = steps.findIndex((step) => step.kind === "reveal");
  for (const step of steps.slice(0, Math.max(first, 0))) if (step.kind !== "push" && step.kind !== "pop") namedBy(step, known, ahead);
  steps.forEach((step, at) => {
    if (step.kind !== "reveal" || out.some((reveal) => reveal.cardId === step.cardId)) return;
    const rest = steps.slice(at + 1);
    const end = rest.findIndex((later) => later.kind === "reveal" || (later.kind === "pop" && later.frame === "reveal" && later.cardId === step.cardId));
    const own = end < 0 ? rest : rest.slice(0, end);
    const touched = new Set<string>();
    for (const later of own) if (later.kind !== "push" && later.kind !== "pop") namedBy(later, known, touched);
    touched.delete(step.cardId);
    out.push({ cardId: step.cardId, from: before.cards[step.cardId]?.zone ?? null, touched, ahead, before, after, steps: own });
  });
  return out;
}

/** A place relative to a slot: its centre's offset and its size as a multiple of the slot's. */
export type Offset = { dx: number; dy: number; scale: number };

/**
 * A revealed card's large copy, drawn over the table. `slot` is the card where its turn ends (its own slot, or a card at the pile it went
 * to), `from` its deck, `show` the centre of the table, `start` when its turn begins (ms after the state was drawn, unscaled).
 * `end`: "place" (it stands on the table: its slot appears as the copy arrives), "pile" (it fades into a pile), "fade" (its place is not on this table: it fades where it is shown).
 */
export type Visit = { slot: CardSlot; from: Offset; show: Offset; start: number; end: "place" | "pile" | "fade"; reveal: Reveal; index: number; count: number; pace: RevealPace };

/**
 * How a run of reveals is paced. The state's one clock runs at the Animation speed's scale `k`; the reveals have their own, the Encounter
 * reveal speed's `r`, so each length of a turn is stretched by `stretch` = r / k on that clock. `tap`: each card waits at full size for the
 * player's tap (reveal-steps.ts), so its turn has no timed hold. `still`: reduced motion: the card fades in where it is shown, holds and fades
 * out there, with no flight, turn or glide; the clock then runs at the Encounter reveal speed's scale as if motion were on (`clockScale`).
 */
export type RevealPace = { stretch: number; tap: boolean; still: boolean };

/** A run at the Animation speed, moving on by itself. */
export const AUTO_PACE: RevealPace = { stretch: 1, tap: false, still: false };

/** The pace for the two motion scales and the After each reveal setting. A motion scale of 0 (reduced motion) shows each card still, on a stretch of 1. */
export function revealPace(k: number, r: number, tap: boolean): RevealPace {
  if (k <= 0) return { stretch: 1, tap, still: true };
  return { stretch: r > 0 ? r / k : 1, tap, still: false };
}

/**
 * The scale the state's one clock runs at: the motion scale `k`, or under reduced motion (`k` 0) the Encounter reveal speed's scale with motion
 * on (`stillScale`) while the state shows still cards, so their holds keep their length; 0 otherwise, which snaps the state.
 */
export function clockScale(k: number, stillScale: number, visits: readonly Visit[]): number {
  if (k > 0) return k;
  return visits.some((visit) => visit.pace.still) ? stillScale : 0;
}

/** One card's turn, unscaled: the show, the hold, the way to its place and the beat before the next card. */
export const REVEAL_TURN = MOTION.revealShow.ms + MOTION.revealHold.ms + MOTION.revealPlace.ms + MOTION.revealGap.ms;

// A hold's length on the clock, unscaled: none when the card waits for a tap.
function holdOf(pace: RevealPace): number {
  "worklet";
  return pace.tap ? 0 : MOTION.revealHold.ms;
}

// A turn's length, when its card stands at full size (a tapped run waits there), when its hold ends (what the card's effect moved starts
// then) and when the card is in its place, ms on the clock after the turn began, unscaled.
function turnOf(pace: RevealPace): number {
  return (MOTION.revealShow.ms + holdOf(pace) + MOTION.revealPlace.ms + MOTION.revealGap.ms) * pace.stretch;
}
function shownEnd(pace: RevealPace): number {
  return MOTION.revealShow.ms * pace.stretch;
}
function holdEnd(pace: RevealPace): number {
  return (MOTION.revealShow.ms + holdOf(pace)) * pace.stretch;
}
function placeEnd(pace: RevealPace): number {
  return (MOTION.revealShow.ms + holdOf(pace) + MOTION.revealPlace.ms) * pace.stretch;
}

function centre(rect: Rect): { x: number; y: number } {
  return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
}

function offsetTo(slot: Rect, target: { x: number; y: number }, scale: number): Offset {
  const at = centre(slot);
  return { dx: target.x - at.x, dy: target.y - at.y, scale };
}

/** Where a revealed card is shown: the centre of the table, a little above its middle, and how tall the card is there. */
export function showPlace(layout: TableLayout): { x: number; y: number; h: number } {
  const h = Math.min(layout.height * SHAPE.revealHeight, (layout.width * SHAPE.revealWidth * layout.card.h) / Math.max(1, layout.card.w));
  return { x: layout.width / 2, y: layout.height * SHAPE.revealCentre, h };
}

// The pile a zone is drawn as on this table, if any. The engine's Uncharted deck is the Grotto deck's pile in a Grotto game.
function pileOf(layout: TableLayout, zone: ZoneName | null): Rect | null {
  if (zone == null) return null;
  if (zone === "unchartedDeck") return layout.piles.unchartedDeck ?? layout.piles.grottoDeck ?? null;
  return zone in layout.piles ? (layout.piles[zone as PileId] ?? null) : null;
}

// A card the size of the table's, centred on `rect`: what a card that is on no slot is drawn from.
function cardAt(layout: TableLayout, rect: Rect, cardId: string, code: string): CardSlot {
  const at = centre(rect);
  return { x: at.x - layout.card.w / 2, y: at.y - layout.card.h / 2, w: layout.card.w, h: layout.card.h, id: cardId, code, zone: "staging", kind: "card", exhausted: false, faceDown: false, landscape: false, resources: 0, damage: 0, progress: 0, tilt: 0, count: 0, committed: false };
}

export type RevealPlan = {
  motions: ReadonlyMap<string, Motion>;
  ghosts: readonly Ghost[];
  visits: readonly Visit[];
  /** How long a card's own change waits, unscaled: until the hold of the reveal that touched it ends, else until the last card is in its place. 0 with no visit. */
  waitOf: (cardId: string) => number;
};

/**
 * The state's motions with its reveals played in turn. `between` is what motion.ts worked out (every slot at rest for a seat handoff, which
 * still shows the reveals: the staging area and the encounter deck are every seat's). A reveal is shown when its card was on no slot of
 * `prev` and is not face down, a shadow card or a card of a look strip now. Its slot appears as its copy arrives; a card its steps named
 * waits for the end of its hold; a card the intent named before its first reveal, or one that only shifts along its row (so the row has made
 * room), moves at once; everything else waits for the run.
 */
export function revealPlan(between: { motions: ReadonlyMap<string, Motion>; ghosts: readonly Ghost[] }, prev: TableLayout, next: TableLayout, reveals: readonly Reveal[], pace: RevealPace = AUTO_PACE): RevealPlan {
  const was = new Map(prev.slots.filter((slot) => slot.kind !== "pile").map((slot) => [slot.id, slot]));
  const now = new Map(next.slots.filter((slot) => slot.kind !== "pile").map((slot) => [slot.id, slot]));
  const shown = reveals.filter((reveal) => {
    const slot = now.get(reveal.cardId);
    return !was.has(reveal.cardId) && !(slot && (slot.faceDown || slot.kind === "shadow" || slot.success != null || slot.zone === "hand"));
  });
  if (shown.length === 0) return { ...between, visits: [], waitOf: () => 0 };
  const place = showPlace(next);
  const motions = new Map(between.motions);
  const turn = turnOf(pace);
  const heldAt = holdEnd(pace);
  const placedAt = placeEnd(pace);
  const visits = shown.map((reveal, index): Visit => {
    const start = index * turn;
    const deck = pileOf(next, reveal.from) ?? next.piles.encounterDeck;
    const stands = now.get(reveal.cardId);
    const folded = (next.folds ?? []).find((fold) => fold.cards.includes(reveal.cardId))?.rect ?? null;
    const pile = stands ? null : (folded ?? pileOf(next, reveal.after.cards[reveal.cardId]?.zone ?? null));
    const code = reveal.after.cards[reveal.cardId]?.code ?? reveal.before.cards[reveal.cardId]?.code ?? "";
    const slot: CardSlot = stands ? { ...stands, kind: "card", exhausted: false, tilt: 0 } : cardAt(next, pile ?? deck, reveal.cardId, code);
    if (stands) motions.set(stands.id, { dx: 0, dy: 0, scale: 1, fromRot: slotTurn(stands), toRot: slotTurn(stands), fromOpacity: 1, flip: false, delay: start + placedAt, arc: 0, land: "appear" });
    const from = offsetTo(slot, centre(deck), deck.w / Math.max(1, slot.w));
    const show = offsetTo(slot, place, place.h / Math.max(1, slot.w, slot.h));
    return { slot, from, show, start, end: stands ? "place" : pile ? "pile" : "fade", reveal, index, count: shown.length, pace };
  });
  const runEnd = (shown.length - 1) * turn + placedAt;
  const waitOf = (cardId: string): number => {
    const at = shown.findIndex((reveal) => reveal.touched.has(cardId));
    if (at >= 0) return at * turn + heldAt;
    return shown.some((reveal) => reveal.ahead.has(cardId)) ? 0 : runEnd;
  };
  for (const [id, motion] of between.motions) {
    if (still(motion) || shown.some((reveal) => reveal.cardId === id)) continue;
    const before = was.get(id);
    const after = now.get(id);
    const shifts = before != null && after != null && before.zone === after.zone && before.kind === after.kind && !motion.flip && motion.land == null && motion.fromRot === motion.toRot;
    if (!shifts) motions.set(id, { ...motion, delay: motion.delay + waitOf(id) });
  }
  return { motions, ghosts: between.ghosts.map((ghost) => ({ ...ghost, delay: waitOf(ghost.slot.id) })), visits, waitOf };
}

/** How long the reveals run from the start of the state, unscaled. */
export function visitsEnd(visits: readonly Visit[]): number {
  return visits.reduce((end, visit) => Math.max(end, visit.start + placeEnd(visit.pace)), 0);
}

/** Where a run that waits for taps stops, in order, ms on the clock after the state was drawn, unscaled: as each card stands at full size. None for a run that moves on by itself. */
export function visitStops(visits: readonly Visit[]): number[] {
  return visits.filter((visit) => visit.pace.tap).map((visit) => visit.start + shownEnd(visit.pace));
}

/** The copy's pose: its place and size relative to its slot, the turn about its own axis, whether its back shows, and how strong the veil and its line are. */
export type VisitPose = { dx: number; dy: number; scale: number; opacity: number; flipX: number; back: boolean; veil: number };

/** The pose of a revealed card's copy `now` ms after the state was drawn. Before its turn and after it the copy is not drawn. */
export function visitPoseAt(visit: Visit, now: number, k: number): VisitPose {
  "worklet";
  const t = now - visit.start * k;
  // The turn's own scale: the Encounter reveal speed's (`RevealPace`).
  const r = k * visit.pace.stretch;
  const show = length(MOTION.revealShow, r);
  const hold = holdOf(visit.pace) * r;
  const place = length(MOTION.revealPlace, r);
  if (t < 0 || t >= show + hold + place) return { dx: visit.from.dx, dy: visit.from.dy, scale: visit.from.scale, opacity: 0, flipX: 1, back: true, veil: 0 };
  // Reduced motion: the card stands where it is shown, face up, and only its opacity (and the veil's) changes.
  if (visit.pace.still) {
    const seen = clamp01(t / show) * (1 - clamp01((t - show - hold) / place));
    return { dx: visit.show.dx, dy: visit.show.dy, scale: visit.show.scale, opacity: seen, flipX: 1, back: false, veil: seen };
  }
  const a = ease(MOTION.revealShow.easing ?? "outCubic", t / show);
  const b = t <= show + hold ? 0 : ease(MOTION.revealPlace.easing ?? "inOutSine", (t - show - hold) / place);
  // It turns over around the midpoint of the way to the centre, as a reveal at table size does.
  const turn = Math.min(show, length(MOTION.cardFlip, r));
  const u = clamp01((t - (show - turn) / 2) / turn);
  const fades = visit.end === "fade";
  const toX = fades ? visit.show.dx : 0;
  const toY = fades ? visit.show.dy : 0;
  const toScale = fades ? visit.show.scale : 1;
  const x = visit.from.dx + (visit.show.dx - visit.from.dx) * a;
  const y = visit.from.dy + (visit.show.dy - visit.from.dy) * a;
  const scale = visit.from.scale + (visit.show.scale - visit.from.scale) * a;
  const out = visit.end === "place" ? 1 : fades ? 1 - b : 1 - clamp01((b - 0.6) / 0.4);
  return { dx: x + (toX - x) * b, dy: y + (toY - y) * b, scale: scale + (toScale - scale) * b, opacity: (0.4 + 0.6 * a) * out, flipX: Math.abs(Math.cos(Math.PI * u)), back: u < 0.5, veil: a * (1 - b) };
}

/** How dark the veil over the table and its header is `now` ms after the state was drawn: the strongest of the visits'. A card that waits for a tap stands over a darker veil (motion-tokens.ts, revealWaitVeil). */
export function veilAt(visits: readonly Visit[], now: number, k: number): number {
  "worklet";
  let veil = 0;
  for (const visit of visits) veil = Math.max(veil, visitPoseAt(visit, now, k).veil * (visit.pace.tap ? SHAPE.revealWaitVeil : SHAPE.revealVeil));
  return veil;
}

/** The card that waits for a tap as it is drawn large: its id and its bounds on the canvas. A touch on it opens its preview (hand-gestures.native.ts). */
export type RevealHit = { cardId: string; x: number; y: number; w: number; h: number };

/** Whether the point is on the card that waits for a tap. */
export function onRevealed(hit: RevealHit | null, x: number, y: number): boolean {
  "worklet";
  return hit != null && x >= hit.x && x <= hit.x + hit.w && y >= hit.y && y <= hit.y + hit.h;
}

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

/** Whether the table waits for the revealed cards to have their turns (motion/reveal-hold.ts): an intent revealed some and there is a canvas to show them, still under reduced motion. */
export function revealHolds(revealing: boolean, readerTable: boolean): boolean {
  return revealing && !readerTable;
}
