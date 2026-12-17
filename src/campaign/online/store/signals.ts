// The live signals' two halves in the store (docs/architecture.md, Online session, Signals). `createSignalBoard` holds what the other seats show: the marks of each seat's last view and its last Point, dropped when they
// were made on another log number than the one this client has applied, cleared when the table moves on, and expired when no update comes. `createSignalSender` sends what this seat shows: on change only, at most
// once every `SIGNAL_EVERY_MS` with the newest value last (a trailing edge), nothing while paused. Neither is part of the session or the snapshot: a signal re-renders what reads the board and nothing else.
// A signal is a hint: a lost one, a late one or one dropped here changes no game.
import { EMPTY_VIEW, isEmptyView, type ArmedKind, type CardPhrase, type Seat, type SignalData, type Spot, type ViewSignal } from "../protocol/index.ts";

/** The gap between two views this seat sends: about ten a second at most. */
export const SIGNAL_EVERY_MS = 100;
/** How long a seat's view stays when no update comes: the sender sends on change only, so a held pick must outlast a long look. */
export const VIEW_TTL_MS = 8_000;
/** How long a Point stays unless the sender points again or the player taps it. */
export const POINT_TTL_MS = 6_000;
/** The least time between two Points of this seat, so a tap held down does not flood the other player. */
export const POINT_EVERY_MS = 1_500;
/** How long an armed button is shown when no update comes: twice the sender's resend gap, so a held button keeps its sign and a lost clear does not leave it. */
export const ARMED_TTL_MS = 12_000;

export interface PointMark {
  at: string;
  /** A number that grows with each Point of the seat, so a mark drawn again on the same card starts its flash again. */
  count: number;
  /** The fixed phrase the seat said on the card (a phrase takes a Point's place: one mark for a seat, the newest, until its time or a tap). Absent for a Point. */
  say?: CardPhrase;
}

/** What the other seats show now, by seat. A value that did not change keeps its identity. */
export interface Marks {
  views: Readonly<Partial<Record<Seat, ViewSignal>>>;
  points: Readonly<Partial<Record<Seat, PointMark>>>;
  /** The seats that have a two-tap dock button armed, and what it does. */
  armed: Readonly<Partial<Record<Seat, ArmedKind>>>;
}

export const NO_MARKS: Marks = { views: {}, points: {}, armed: {} };

export interface Board {
  subscribe(listener: () => void): () => void;
  getSnapshot(): Marks;
  /** A signal of `from`, made on log number `n`, while this client has applied `applied`. */
  receive(from: Seat, n: number, data: SignalData, applied: number): void;
  /** The table moved on: the views and the armed buttons go (a Point stays until its time). */
  tableMoved(): void;
  /** The player tapped the Point of `seat`, or its card is gone. */
  dismiss(seat: Seat): void;
  /** The socket was lost: nothing the other seat showed is known to hold. */
  clear(): void;
  /** Cancels the expiry timer. */
  stop(): void;
}

interface Timing {
  now: () => number;
  setTimer: (ms: number, run: () => void) => () => void;
}

const sameView = (a: ViewSignal | undefined, b: ViewSignal): boolean => a !== undefined && a.l === b.l && a.p === b.p && a.o === b.o && a.d?.at === b.d?.at && a.d?.x === b.d?.x && a.d?.y === b.d?.y && (a.d === null) === (b.d === null);

export function createBoard({ now, setTimer }: Timing): Board {
  let marks: Marks = NO_MARKS;
  const listeners = new Set<() => void>();
  // When each mark was made, by seat; apart from `marks` so the marks keep their identity while an update that changed nothing only moves the time.
  const seen: { views: Partial<Record<Seat, number>>; points: Partial<Record<Seat, number>>; armed: Partial<Record<Seat, number>> } = { views: {}, points: {}, armed: {} };
  const counts: Partial<Record<Seat, number>> = {};
  let cancel: (() => void) | null = null;

  function publish(next: Marks): void {
    if (next === marks) return;
    marks = next;
    for (const listener of [...listeners]) listener();
  }

  function expire(): void {
    cancel = null;
    const at = now();
    let views = marks.views;
    let points = marks.points;
    let armed = marks.armed;
    for (const seat of [0, 1] as const) {
      const viewed = seen.views[seat];
      if (viewed !== undefined && at - viewed >= VIEW_TTL_MS) {
        const { [seat]: _gone, ...rest } = views;
        views = rest;
        delete seen.views[seat];
      }
      const pointed = seen.points[seat];
      if (pointed !== undefined && at - pointed >= POINT_TTL_MS) {
        const { [seat]: _gone, ...rest } = points;
        points = rest;
        delete seen.points[seat];
      }
      const armedAt = seen.armed[seat];
      if (armedAt !== undefined && at - armedAt >= ARMED_TTL_MS) {
        const { [seat]: _gone, ...rest } = armed;
        armed = rest;
        delete seen.armed[seat];
      }
    }
    publish(views === marks.views && points === marks.points && armed === marks.armed ? marks : { views, points, armed });
    arm();
  }

  function arm(): void {
    cancel?.();
    cancel = null;
    const due = [...Object.values(seen.views).map((at) => at + VIEW_TTL_MS), ...Object.values(seen.points).map((at) => at + POINT_TTL_MS), ...Object.values(seen.armed).map((at) => at + ARMED_TTL_MS)];
    if (due.length === 0) return;
    cancel = setTimer(Math.max(0, Math.min(...due) - now()), expire);
  }

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    getSnapshot: () => marks,
    receive(from, n, data, applied) {
      if (n !== applied) return;
      if (data.k === "a") {
        if (data.what === null) {
          delete seen.armed[from];
          const { [from]: _gone, ...rest } = marks.armed;
          publish(marks.armed[from] === undefined ? marks : { ...marks, armed: rest });
        } else {
          seen.armed[from] = now();
          publish(marks.armed[from] === data.what ? marks : { ...marks, armed: { ...marks.armed, [from]: data.what } });
        }
      } else if (data.k === "p" || data.k === "s" || data.k === "t") {
        const at = data.k === "p" || data.k === "t" ? data.at : data.on;
        counts[from] = (counts[from] ?? 0) + 1;
        seen.points[from] = now();
        publish({ ...marks, points: { ...marks.points, [from]: { at, count: counts[from] ?? 1, ...(data.k === "t" ? { say: data.say } : {}) } } });
      } else if (isEmptyView(data)) {
        delete seen.views[from];
        const { [from]: _gone, ...rest } = marks.views;
        publish(marks.views[from] === undefined ? marks : { ...marks, views: rest });
      } else {
        seen.views[from] = now();
        publish(sameView(marks.views[from], data) ? marks : { ...marks, views: { ...marks.views, [from]: data } });
      }
      arm();
    },
    tableMoved() {
      seen.views = {};
      seen.armed = {};
      publish(Object.keys(marks.views).length === 0 && Object.keys(marks.armed).length === 0 ? marks : { ...marks, views: {}, armed: {} });
      arm();
    },
    dismiss(seat) {
      delete seen.points[seat];
      const { [seat]: _gone, ...rest } = marks.points;
      publish(marks.points[seat] === undefined ? marks : { ...marks, points: rest });
      arm();
    },
    clear() {
      seen.views = {};
      seen.points = {};
      seen.armed = {};
      publish(marks === NO_MARKS ? marks : NO_MARKS);
      arm();
    },
    stop() {
      cancel?.();
      cancel = null;
    },
  };
}

export interface Sender {
  /** What this seat shows now. Sends it when it differs from what was last sent, now or at the end of the gap. */
  show(view: ViewSignal): void;
  /** Point at a card. False when the last Point was less than `POINT_EVERY_MS` ago (nothing is sent). */
  point(at: string): boolean;
  /** Point at a place of the table that is not a card, on the same rate as a Point at a card. */
  spot(on: Spot): boolean;
  /** Say a fixed phrase on a card, on the same rate as Point. */
  phrase(at: string, say: CardPhrase): boolean;
  /** This seat armed a two-tap dock button (`what`), or disarmed, acted or timed out (null). Sent when it differs from the last one sent. */
  arm(what: ArmedKind | null): void;
  /** The app is hidden or the socket is down: nothing is sent and what is waiting goes, and the next `show` sends again whatever it was. */
  pause(): void;
  resume(): void;
  stop(): void;
}

export function createSender({ now, setTimer }: Timing, send: (data: SignalData) => void): Sender {
  // The view last sent (the empty one at the start: a seat that shows nothing sends nothing), the time of that send, and the view that waits for the end of the gap.
  let sent: ViewSignal = EMPTY_VIEW;
  let sentAt = Number.NEGATIVE_INFINITY;
  let waiting: ViewSignal | null = null;
  let cancel: (() => void) | null = null;
  let paused = false;
  let pointedAt = Number.NEGATIVE_INFINITY;
  let armedSent: ArmedKind | null = null;
  let stopArmed: (() => void) | null = null;

  // A held armed button sends its state again every half of the receiver's expiry, so the sign stays while the button does (the dock may hold it with no limit).
  function stopResend(): void {
    stopArmed?.();
    stopArmed = null;
  }
  function resendArmed(): void {
    stopResend();
    if (armedSent === null) return;
    stopArmed = setTimer(ARMED_TTL_MS / 2, () => {
      stopArmed = null;
      if (paused || armedSent === null) return;
      send({ k: "a", what: armedSent });
      resendArmed();
    });
  }

  // A Point at a card and at a place share one rate.
  function pointWith(data: SignalData): boolean {
    if (paused || now() - pointedAt < POINT_EVERY_MS) return false;
    pointedAt = now();
    send(data);
    return true;
  }

  function flush(view: ViewSignal): void {
    sent = view;
    sentAt = now();
    waiting = null;
    send(view);
  }

  return {
    show(view) {
      if (paused) return;
      const last = waiting ?? sent;
      if (sameView(last, view)) return;
      const late = sentAt + SIGNAL_EVERY_MS - now();
      if (late <= 0) {
        cancel?.();
        cancel = null;
        if (!sameView(sent, view)) flush(view);
        else waiting = null;
        return;
      }
      waiting = view;
      if (cancel) return;
      cancel = setTimer(late, () => {
        cancel = null;
        const next = waiting;
        if (next && !sameView(sent, next)) flush(next);
        else waiting = null;
      });
    },
    point: (at) => pointWith({ k: "p", at }),
    spot: (on) => pointWith({ k: "s", on }),
    phrase: (at, say) => pointWith({ k: "t", at, say }),
    arm(what) {
      if (paused || what === armedSent) return;
      armedSent = what;
      send({ k: "a", what });
      resendArmed();
    },
    pause() {
      paused = true;
      armedSent = null;
      stopResend();
      cancel?.();
      cancel = null;
      waiting = null;
      sent = EMPTY_VIEW;
    },
    resume() {
      paused = false;
    },
    stop() {
      cancel?.();
      cancel = null;
      waiting = null;
      stopResend();
    },
  };
}
