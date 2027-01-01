// The online session's socket (docs/architecture.md, Online session, The link): opens a WebSocket for a ticket, feeds the session what the room says, applies the session's effects and connects again when the socket is lost,
// after a random 1 to 5 seconds and then longer. It queues nothing: a message the session sends while the socket is not open is dropped, and the session itself refuses a move while it is down. Its own code and no
// library, since a reconnecting socket library keeps a message to send it later. The socket, the ticket fetch, the timers and the frame clock are injected, so it runs in a test with none of them. No React Native import.
import { PING_EVERY_MS, PING_TEXT, PONG_TEXT, RECONNECT_FIRST_MS, ServerMessageSchema, type ClientMessage, type ServerMessage } from "../protocol/index.ts";

import { heldOf } from "./table.ts";
import { onlineStep } from "./step.ts";
import type { Effect, Input, Session } from "./types.ts";

/** The socket the link drives: `onopen`, `onmessage` and `onclose` are set by the link. A text frame is a string. */
export interface LinkSocket {
  send(text: string): void;
  close(): void;
  onopen: (() => void) | null;
  onmessage: ((text: string) => void) | null;
  onclose: (() => void) | null;
}

/** The rejection of an `OpenSocket` whose ticket was refused: the account server's reason and, for a rate limit, the seconds to wait. */
export class NoTicket extends Error {
  readonly reason: string;
  readonly retryAfter: number | undefined;
  constructor(reason: string, retryAfter?: number) {
    super(`No ticket: ${reason}`);
    this.reason = reason;
    this.retryAfter = retryAfter;
  }
}

/** The ticket was given and the socket did not open: something between the device and the room server stops it. */
export const NO_SOCKET = "no_socket";
/** The socket opened and closed before the room gave a place, or the connect failed in a way that has no name. */
export const NO_ANSWER = "no_answer";

/** The tries to connect that failed in a row, and why the last one did: a reason of the account server, `NO_SOCKET` or `NO_ANSWER`. */
export interface FailedTries {
  tries: number;
  reason: string;
  retryAfter?: number;
}

/** Asks for a ticket (`POST /rooms/ticket`, section 9's client) and opens the socket with it; rejects when it cannot (`NoTicket` for a refused ticket). */
export type OpenSocket = () => Promise<LinkSocket>;

/** The waits after the first reconnect, by attempt: longer each time, and the last one holds. */
export const RECONNECT_LATER_MS = [{ min: 5_000, max: 10_000 }, { min: 10_000, max: 30_000 }, { min: 30_000, max: 60_000 }] as const;

/** How long the link waits before connecting again: `attempt` 0 is the first try after a loss. */
export function reconnectDelay(attempt: number, random: () => number): number {
  const range = attempt <= 0 ? RECONNECT_FIRST_MS : (RECONNECT_LATER_MS[Math.min(attempt - 1, RECONNECT_LATER_MS.length - 1)] ?? RECONNECT_FIRST_MS);
  return Math.round(range.min + random() * (range.max - range.min));
}

/** How long the socket may stay silent: the room answers every ping at once (its Hibernation auto-response, in every released room server), so a socket that has said nothing for two ping periods is dead and is let go like a lost one. */
export const SILENT_MS = 2 * PING_EVERY_MS;

/** How often the link feeds the session the time, for the waits it watches. */
export const TICK_MS = 1_000;

/** A frame of the room as a message, or why it is not one. */
function readFrame(text: string): { ok: true; message: ServerMessage } | { ok: false; why: "json" | "schema" } {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { ok: false, why: "json" };
  }
  const parsed = ServerMessageSchema.safeParse(value);
  return parsed.success ? { ok: true, message: parsed.data } : { ok: false, why: "schema" };
}

/** A message only the chat store reads. */
const isChatOnly = (message: ServerMessage): boolean => message.type === "chat" || message.type === "chatLog" || message.type === "chatState" || message.type === "chatReported";

export interface LinkDeps {
  session: Session;
  openSocket: OpenSocket;
  /** A timer; the function it returns cancels it. */
  setTimer: (ms: number, run: () => void) => () => void;
  now: () => number;
  random: () => number;
  /** The next animation frame; the function it returns cancels it. */
  requestFrame: (run: () => void) => () => void;
  /** Says whether the frame's share is spent, for a slice of the replay (about 6 ms a frame). */
  frameYield: () => () => boolean;
  /** The table to show, the copy to keep and a refused move's words. */
  onEffect: (effect: Extract<Effect, { type: "show" | "save" | "notice" }>) => void;
  /** The session after each step, for a store the table subscribes to. */
  onSession: (session: Session) => void;
  /** A live signal of the other seat, with the number the session has applied. The session never sees one: a signal changes nothing it keeps. */
  onSignal?: (message: Extract<ServerMessage, { type: "signal" }>, applied: number) => void;
  /** A message the chat store reads (`store/chat.ts`): the chat messages, which the session never sees, and the `joined` and `refused` messages, which the session reads too. */
  onChat?: (message: ServerMessage) => void;
}

export interface Link {
  start(): void;
  stop(): void;
  /** The app is back in the foreground: connect again now, whatever the wait, and resume. */
  wake(): void;
  dispatch(input: Input): void;
  /** The network is gone (the platform said so before the socket noticed): the socket is let go at once as a lost one, and the link tries again after its delay. Nothing happens when no socket is up. */
  drop(): void;
  /** Sends a message that is no part of the session (chat). False when the socket is not open: nothing is queued. */
  send(message: ClientMessage): boolean;
  readonly session: Session;
  /** When the link will connect again (`now()` and the wait), or null when no try is waiting (one is under way, or the link is up or stopped). */
  readonly retryAt: number | null;
  /** The failed tries since the link last had a place at the table, or null while none failed. A stop keeps them, so a device that comes back from the background still says why. The link goes on trying; the screens say why it waits. */
  readonly failed: FailedTries | null;
}

export function createLink(deps: LinkDeps): Link {
  let session = deps.session;
  let socket: LinkSocket | null = null;
  let live = false;
  let stopped = true;
  let attempt = 0;
  let connecting = false;
  let cancelRetry: (() => void) | null = null;
  let retryAt: number | null = null;
  let cancelPing: (() => void) | null = null;
  let cancelTick: (() => void) | null = null;
  let cancelFrame: (() => void) | null = null;
  // When the room last said anything (a pong or any frame); a silent socket is let go (`SILENT_MS`).
  let heardAt = 0;
  let failed: FailedTries | null = null;

  function apply(effect: Effect): void {
    if (effect.type === "send") {
      if (socket && live) socket.send(JSON.stringify(effect.message));
    } else if (effect.type === "close") socket?.close();
    else if (effect.type === "work") {
      if (cancelFrame) return;
      cancelFrame = deps.requestFrame(() => {
        cancelFrame = null;
        feed({ type: "work", shouldYield: deps.frameYield() });
      });
    } else deps.onEffect(effect);
  }

  function feed(input: Input): void {
    const out = onlineStep(session, input, deps.now());
    session = out.session;
    if (session.joined) failed = null;
    for (const effect of out.effects) apply(effect);
    deps.onSession(session);
  }

  function schedulePing(): void {
    cancelPing = deps.setTimer(PING_EVERY_MS, () => {
      const silent = socket;
      if (silent && live && deps.now() - heardAt >= SILENT_MS) {
        // Nothing came back for two pings: the OS may not know the socket is dead for minutes. It goes into the retry path.
        if (!session.joined) fail(NO_ANSWER);
        lost(silent);
        silent.close();
        return;
      }
      if (socket && live) socket.send(PING_TEXT);
      schedulePing();
    });
  }

  function scheduleTick(): void {
    cancelTick = deps.setTimer(TICK_MS, () => {
      feed({ type: "tick" });
      if (!stopped) scheduleTick();
    });
  }

  function retry(afterMs: number): void {
    cancelRetry?.();
    retryAt = deps.now() + afterMs;
    cancelRetry = deps.setTimer(afterMs, () => {
      cancelRetry = null;
      retryAt = null;
      connect();
      deps.onSession(session);
    });
    // The step that lost the socket was published before the wait was set: the screens read the wait from the next one.
    deps.onSession(session);
  }

  function fail(reason: string, retryAfter?: number): void {
    failed = { tries: (failed?.tries ?? 0) + 1, reason, ...(retryAfter !== undefined ? { retryAfter } : {}) };
  }

  function lost(from: LinkSocket): void {
    if (socket !== from) return;
    socket = null;
    live = false;
    cancelPing?.();
    cancelPing = null;
    feed({ type: "closed" });
    // A room that ended this client's place is not asked again.
    if (!stopped && session.ended === null) {
      retry(reconnectDelay(attempt, deps.random));
      attempt += 1;
    }
  }

  function connect(): void {
    if (stopped || connecting || socket) return;
    connecting = true;
    deps.openSocket().then(
      (opened) => {
        connecting = false;
        if (stopped) {
          opened.close();
          return;
        }
        socket = opened;
        opened.onopen = () => {
          if (socket !== opened) return;
          live = true;
          attempt = 0;
          heardAt = deps.now();
          schedulePing();
          feed({ type: "opened" });
        };
        opened.onmessage = (text) => {
          if (socket !== opened) return;
          heardAt = deps.now();
          if (text === PONG_TEXT) return;
          const parsed = readFrame(text);
          if (parsed.ok && parsed.message.type === "signal") return deps.onSignal?.(parsed.message, session.applied);
          if (parsed.ok && isChatOnly(parsed.message)) return deps.onChat?.(parsed.message);
          if (parsed.ok && (parsed.message.type === "joined" || parsed.message.type === "refused")) deps.onChat?.(parsed.message);
          feed(parsed.ok ? { type: "message", message: parsed.message } : { type: "unread", why: parsed.why });
        };
        opened.onclose = () => {
          if (socket === opened && !stopped && !session.joined) fail(live ? NO_ANSWER : NO_SOCKET);
          lost(opened);
        };
      },
      (error: unknown) => {
        connecting = false;
        if (stopped) return;
        if (error instanceof NoTicket) fail(error.reason, error.retryAfter);
        else fail(NO_ANSWER);
        retry(reconnectDelay(attempt, deps.random));
        attempt += 1;
      },
    );
  }

  return {
    start() {
      if (!stopped) return;
      stopped = false;
      attempt = 0;
      scheduleTick();
      // A session opened from a copy reads its entries in frames before the socket is up.
      if (session.confirmed && session.applied < heldOf(session)) apply({ type: "work" });
      connect();
    },
    stop() {
      stopped = true;
      cancelRetry?.();
      cancelPing?.();
      cancelTick?.();
      cancelFrame?.();
      cancelRetry = cancelPing = cancelTick = cancelFrame = null;
      retryAt = null;
      const closing = socket;
      if (closing) lost(closing);
      closing?.close();
    },
    wake() {
      if (stopped) return;
      const old = socket;
      if (old) {
        lost(old);
        old.close();
      }
      cancelRetry?.();
      cancelRetry = null;
      retryAt = null;
      attempt = 0;
      connect();
      deps.onSession(session);
    },
    drop() {
      const old = socket;
      if (stopped || !old) return;
      lost(old);
      old.close();
    },
    dispatch: feed,
    send(message) {
      if (!socket || !live) return false;
      socket.send(JSON.stringify(message));
      return true;
    },
    get session() {
      return session;
    },
    get retryAt() {
      return retryAt;
    },
    get failed() {
      return failed;
    },
  };
}
