// The online store (docs/architecture.md, Online session, The store): one online game as an external store the screens read with `useSyncExternalStore`. It holds the link (`createLink`), runs the effects
// of `onlineStep` that are not the link's own (`show`, `save`, `notice`; the link applies `send`, `close` and `work`), and exposes the pieces a screen reads as fields of a snapshot that keeps its identity while
// nothing it holds changed. No React here, and every outside thing (the socket, the copy's table, the clocks, the app's foreground) is given. Pure TypeScript: `src/screens/online/` wires it.
import type { ScenarioState } from "../../../rules/engine/reduce.ts";
import type { ArmedKind, CardPhrase, RoomView, Seat, Spot, Thanks, ViewSignal, Watcher } from "../protocol/index.ts";
import { canAct, canCloseDealt, canHandOver, canSendSeat, canUndo, createLink, decisionCue, faultReport, reportTooLarge, statusOf, whyNot, type FaultReport, type Input, type DecisionCue, type FailedTries, type Link, type Move, type OpenSocket, type Session, type Status, type StoredCopy } from "../session/index.ts";

import { createScheduler, type Scheduler } from "./scheduler.ts";
import { createChat, type ChatStore } from "./chat.ts";
import { createBoard, createSender, type Board } from "./signals.ts";

/** One seat as the dock shows who is at the table. */
export interface Presence {
  seat: Seat;
  publicId: string;
  displayName: string;
  connected: boolean;
  /** When the seat's last connection ended, as the room says it; null while it is connected or the room gave no time. */
  awaySince: number | null;
}

/** What a screen reads. Each field is a primitive or a value kept by reference, so a selector that returns one is stable. */
export interface OnlineSnapshot {
  status: Status;
  /** The table to show: the confirmed table, or it with the player's move the room has not answered. Null before a game is dealt. */
  shown: ScenarioState | null;
  /** The player's seat, or null for a spectator or before `joined`. */
  seat: Seat | null;
  canAct: boolean;
  canUndo: boolean;
  /** Why a move is refused now (the words the dock shows), or null when one can go. */
  whyNot: string | null;
  room: RoomView | null;
  /** The table's Open hands option as the room last said it: each player may read the other's hand. False until the room has spoken. */
  openHands: boolean;
  presence: readonly Presence[];
  /** The spectators the room names to the seats, and how many watch (a spectator reads the count only). */
  watchers: readonly Watcher[];
  spectators: number;
  /** This client watches: it joined with no seat. */
  watching: boolean;
  /** The last refused move's words, until the player's next move; null when there is none. */
  notice: string | null;
  /** The table has a difference, a void number or a stop a player can report (`faultReport`). */
  reportable: boolean;
  /** Why the account server refused the ticket for good (signed out, no display name, too many tables), as `block` was told; null while the table can connect. */
  blocked: string | null;
  /** This device holds the game whole, so it can write it as a standalone game (`canHandOver`). */
  canHandOver: boolean;
  /** A seat message (take, give, end, go on alone) would go out now: the socket is joined (`canSendSeat`). */
  canSendSeat: boolean;
  /** The host can close this dealt table: no move was made on it (`canCloseDealt`). */
  canClose: boolean;
  /** When the link connects again after a lost socket (ms, the store's clock), or null while no try is waiting. */
  retryAt: number | null;
  /** The tries to connect that failed in a row and why the last one did (`FailedTries`), or null while none failed. */
  failed: FailedTries | null;
  /** The last log number the session applied: what the device shows once the table is in view (`src/screens/online/since/`). */
  applied: number;
}

export interface StoreDeps {
  /** The session to play: `openSession(config, copy).session` (the screens' work). */
  session: Session;
  /** Fetches a new ticket and opens the socket with it, at each connect (`src/screens/online/socket.ts`). */
  openSocket: OpenSocket;
  /** Keeps the copy on the device, as the session's `save` effect carries it. Called in the step that made it. */
  saveCopy: (copy: StoredCopy) => void;
  /** The clocks; the platform's by default. */
  scheduler?: Scheduler;
  now?: () => number;
  random?: () => number;
  /** The table to show and the moves to animate: for the table's own view, which reads `shown` from the snapshot and the moves here. */
  /** Chat is off on this device (Settings, Online play) when the store opens. */
  chatOff?: boolean;
  onShow?: (state: ScenarioState, moves: ShowMoves) => void;
}

/** The table to show and the moves of the slice that brought it. */
export type ShowListener = (state: ScenarioState, moves: ShowMoves) => void;

type ShowMoves = Extract<Parameters<NonNullable<Parameters<typeof createLink>[0]["onEffect"]>>[0], { type: "show" }>["moves"];

export interface OnlineStore {
  subscribe(listener: () => void): () => void;
  getSnapshot(): OnlineSnapshot;
  /** Calls `listener` with each table the session shows and the moves that came from the room with it, before the snapshot's listeners run. Returns the way to stop. */
  moves(listener: ShowListener): () => void;
  /** Calls `listener` once each time a decision comes to the player (`decisionCue`), after the snapshot's listeners ran, so a screen reads the table that asks. Returns the way to stop. */
  cues(listener: (cue: DecisionCue) => void): () => void;
  /** A selector's own external store, for `useSyncExternalStore(select(f).subscribe, select(f).getSnapshot)`; the same selector function gives the same object. */
  select<T>(pick: (snapshot: OnlineSnapshot) => T): { subscribe: (listener: () => void) => () => void; getSnapshot: () => T };
  /** The player's moves and answers, as the session takes them. */
  dispatch(input: Input): void;
  /** Connects. Safe to call again: a store that runs does nothing. */
  start(): void;
  /** Closes the socket and stops every timer. */
  stop(): void;
  /** The app left the foreground: nothing is sent and the socket is closed until `foreground`. */
  background(): void;
  /** The app is back: connects again at once and resumes. */
  foreground(): void;
  /** The platform says the network is gone (`up` false) or back (`up` true), before or after the socket noticed. Down: the socket is let go as a lost one. Up: a store that is down connects at once. Nothing happens while the store is stopped or the app is hidden. */
  network(up: boolean): void;
  /** Connect again now, whatever the wait (the banner's Try now). Nothing happens while the store is stopped or the app is hidden. */
  retryNow(): void;
  /** A ticket was refused for a reason a new try will not change: the store stops connecting and says `reason`. A later `start` clears it. */
  block(reason: string): void;
  /** The fault report of the table, or null when there is none to report. It is built when asked, never held. */
  report(): FaultReport | null;
  /** Whether the report of the table's fault is over the room's limit, so Send report sends nothing. Built when asked. */
  reportTooLarge(): boolean;
  /** What the other seat shows (`signals.ts`): its marks and its Point. Apart from the snapshot, so a signal wakes what reads the board and nothing else. */
  readonly board: Board;
  /** What this seat shows now (sent on change, about ten a second at most, and not while the app is hidden). */
  show(view: ViewSignal): void;
  /** The table's chat (`chat.ts`): apart from the snapshot, so a line wakes what reads the chat and nothing else. */
  readonly chat: ChatStore;
  /** Point at a card for the other seat; false when the last Point was too near. */
  point(place: string): boolean;
  /** Point at a place of the table that is not a card; false when the last Point was too near. */
  pointSpot(on: Spot): boolean;
  /** Say a fixed phrase on a card for the other seats; false when the last Point or phrase was too near. */
  phrase(place: string, say: CardPhrase): boolean;
  /** Thank the other seat for the game (`protocol/after.ts`); false when the room does not read thanks (it sent no `RoomView.after`), this device holds no seat, or the socket is down. The room keeps one a game for a seat. */
  thank(say: Thanks): boolean;
  /** This seat armed a two-tap dock button (what it does), or the button went (null). */
  arm(what: ArmedKind | null): void;
  readonly session: Session;
  readonly running: boolean;
}

const presenceOf = (room: RoomView | null): readonly Presence[] => (room ? room.seats.map((seat) => ({ seat: seat.seat, publicId: seat.publicId, displayName: seat.displayName, connected: seat.connected, awaySince: seat.awaySince ?? null })) : []);

const sameStatus = (a: Status, b: Status): boolean => JSON.stringify(a) === JSON.stringify(b);
const samePresence = (a: readonly Presence[], b: readonly Presence[]): boolean => a.length === b.length && a.every((item, index) => item.seat === b[index]?.seat && item.publicId === b[index]?.publicId && item.displayName === b[index]?.displayName && item.connected === b[index]?.connected && item.awaySince === b[index]?.awaySince);

const NO_WATCHERS: readonly Watcher[] = [];
const sameWatchers = (a: readonly Watcher[], b: readonly Watcher[]): boolean => a.length === b.length && a.every((item, index) => item.publicId === b[index]?.publicId && item.displayName === b[index]?.displayName);

const SEAT_INPUTS: ReadonlySet<string> = new Set(["giveSeat", "takeSeat", "endTable", "continueAlone"]);

const isFault = (session: Session): boolean => session.faults.length > 0 && session.deal !== null;

export function createOnlineStore(deps: StoreDeps): OnlineStore {
  const scheduler = deps.scheduler ?? createScheduler();
  const listeners = new Set<() => void>();
  let notice: string | null = null;
  let running = false;
  let away = false;
  let blocked: string | null = null;
  const showListeners = new Set<ShowListener>();
  const cueListeners = new Set<(cue: DecisionCue) => void>();
  // The session the last step left and the moves that step brought, for the decision cue.
  let seen: Session = deps.session;
  let brought: Move[] = [];
  const timing = { now: deps.now ?? Date.now, setTimer: scheduler.setTimer };
  const board = createBoard(timing);
  const chat = createChat({ seat: () => link.session.seat, send: (message) => link.send(message), setTimer: scheduler.setTimer, talk: () => link.session.room?.talk !== undefined, off: deps.chatOff });
  const sender = createSender(timing, (data) => link.dispatch({ type: "signal", data }));

  function read(session: Session, previous: OnlineSnapshot | null): OnlineSnapshot {
    const status = statusOf(session);
    const next: OnlineSnapshot = {
      status: previous && sameStatus(previous.status, status) ? previous.status : status,
      shown: session.shown,
      seat: session.seat,
      canAct: canAct(session),
      canUndo: canUndo(session),
      whyNot: whyNot(session),
      room: session.room,
      openHands: session.room?.options.openHands ?? false,
      presence: previous && samePresence(previous.presence, presenceOf(session.room)) ? previous.presence : presenceOf(session.room),
      watchers: previous && sameWatchers(previous.watchers, session.room?.watchers ?? NO_WATCHERS) ? previous.watchers : (session.room?.watchers ?? NO_WATCHERS),
      spectators: session.room?.spectators ?? 0,
      watching: session.joined && session.seat === null,
      notice,
      reportable: isFault(session),
      blocked,
      canHandOver: canHandOver(session),
      canSendSeat: canSendSeat(session),
      canClose: canCloseDealt(session),
      retryAt: link.retryAt,
      failed: link.failed,
      applied: session.applied,
    };
    const same = previous !== null && (Object.keys(next) as (keyof OnlineSnapshot)[]).every((key) => next[key] === previous[key]);
    return same ? previous : next;
  }

  const link: Link = createLink({
    session: deps.session,
    openSocket: deps.openSocket,
    setTimer: scheduler.setTimer,
    now: deps.now ?? Date.now,
    random: deps.random ?? Math.random,
    onChat: (message) => chat.receive(message),
    onSignal: (message, applied) => board.receive(message.from, message.n, message.data, applied),
    requestFrame: scheduler.requestFrame,
    frameYield: scheduler.frameYield,
    onEffect: (effect) => {
      if (effect.type === "save") deps.saveCopy(effect.copy);
      else if (effect.type === "notice") notice = effect.text;
      else {
        brought.push(...effect.moves);
        deps.onShow?.(effect.state, effect.moves);
        for (const listener of [...showListeners]) listener(effect.state, effect.moves);
      }
    },
    onSession: (session) => publish(session),
  });

  // The log number the marks were last cleared on: a move of either seat clears the views, and a lost socket clears everything.
  let marked = link.session.applied;
  function publish(session: Session): void {
    if (session.applied !== marked) {
      marked = session.applied;
      board.tableMoved();
    }
    if (!session.up) board.clear();
    const cue = decisionCue(seen, session, brought);
    seen = session;
    brought = [];
    const next = read(session, snapshot);
    if (next !== snapshot) {
      snapshot = next;
      for (const listener of [...listeners]) listener();
    }
    if (cue) for (const listener of [...cueListeners]) listener(cue);
  }

  let snapshot: OnlineSnapshot = read(link.session, null);
  const selectors = new WeakMap<(snapshot: OnlineSnapshot) => unknown, { subscribe: (listener: () => void) => () => void; getSnapshot: () => unknown }>();

  const store: OnlineStore = {
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    getSnapshot: () => snapshot,
    moves(listener) {
      showListeners.add(listener);
      return () => void showListeners.delete(listener);
    },
    cues(listener) {
      cueListeners.add(listener);
      return () => void cueListeners.delete(listener);
    },
    select<T>(pick: (snapshot: OnlineSnapshot) => T) {
      const held = selectors.get(pick);
      if (held) return held as { subscribe: (listener: () => void) => () => void; getSnapshot: () => T };
      const made = { subscribe: store.subscribe, getSnapshot: () => pick(snapshot) };
      selectors.set(pick, made);
      return made;
    },
    dispatch(input) {
      // A move or a seat action clears the last refusal's words; the session says a new one if it is refused too.
      if (notice !== null && (input.type === "intent" || input.type === "undo" || input.type === "resign" || SEAT_INPUTS.has(input.type))) notice = null;
      link.dispatch(input);
    },
    start() {
      if (running) return;
      running = true;
      away = false;
      sender.resume();
      if (blocked !== null) {
        blocked = null;
        publish(link.session);
      }
      link.start();
    },
    network(up) {
      if (!running || away) return;
      // A network that comes back wakes a link that is down, never a socket that is joined.
      if (!up) link.drop();
      else if (!link.session.up || !link.session.joined) link.wake();
    },
    retryNow() {
      if (!running || away) return;
      link.wake();
    },
    block(reason) {
      blocked = reason;
      running = false;
      away = false;
      link.stop();
      publish(link.session);
    },
    stop() {
      running = false;
      away = false;
      sender.pause();
      board.stop();
      chat.stop();
      link.stop();
    },
    background() {
      if (!running || away) return;
      away = true;
      sender.pause();
      link.stop();
    },
    foreground() {
      if (!running || !away) return;
      away = false;
      sender.resume();
      link.start();
      link.wake();
    },
    board,
    chat,
    show: (view) => sender.show(view),
    point: (place) => sender.point(place),
    pointSpot: (on) => sender.spot(on),
    phrase: (place, say) => link.session.room?.talk !== undefined && sender.phrase(place, say),
    thank: (say) => link.session.seat !== null && link.session.room?.after !== undefined && link.send({ type: "thank", say }),
    arm: (what) => sender.arm(what),
    report: () => faultReport(link.session),
    reportTooLarge: () => reportTooLarge(link.session),
    get session() {
      return link.session;
    },
    get running() {
      return running && !away;
    },
  };
  return store;
}
