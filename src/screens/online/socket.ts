// The socket of an online table (docs/architecture.md, Online session, The opener): `OpenSocket` for the session's link, built on the platform's `WebSocket` (the web app, the desktop app and React Native all have one).
// Each connect asks the account server for a new ticket right before it opens the socket, since a ticket lives 60 seconds and is used once; the ticket is in the address and the session token never is (it stays in
// the header of the ticket request, `src/screens/account/api.ts`). Nothing is queued: a refused ticket is a rejection and a socket that does not open is a close, and the link waits and asks again.
import { NoTicket, type LinkSocket, type OpenSocket } from "../../campaign/online/session";
import { askTicket, type Refusal, type TicketFor } from "../account/api";
import { onlinePlayLive, roomOrigin } from "../account/host";
import type { AccountIo } from "../account/io";

/** How long a socket may take to open before it is closed and the link tries again. */
export const CONNECT_MS = 15_000;

/** The part of `WebSocket` the opener uses: a test gives a fake. */
export interface SocketLike {
  send(text: string): void;
  close(): void;
  onopen: (() => void) | null;
  onmessage: ((event: { data: unknown }) => void) | null;
  onclose: (() => void) | null;
  onerror: (() => void) | null;
}
export type SocketConstructor = new (url: string) => SocketLike;

/** The address a ticket opens: `/open` for a host's first socket, `/room/<code>` for any other (`rooms/worker.ts`). */
export function socketUrl(request: TicketFor, ticket: string, host: string = roomOrigin()): string {
  const path = request.purpose === "open" ? "/open" : `/room/${encodeURIComponent(request.room)}`;
  // `counts=1` says this client reads the room's count to the deal, `phrases=1` that it reads the fixed phrases, `results=1` that it tells the room how the game ended, `burglar=1` that it reads a deck's `masterBurglar`, `mirror=1` that it reads a deck's `mirrorLog`, `resources=1` that it reads the house rule number of starting resources (a room at such a table refuses a client that did not ask); a room built before any of them ignores the word.
  return `${host}${path}?ticket=${encodeURIComponent(ticket)}&counts=1&phrases=1&results=1&burglar=1&mirror=1&resources=1`;
}

export type SocketOptions = {
  io: AccountIo;
  /** What this connect is for. A host opens the room with its first socket and joins it with each later one, so the answer is read at each connect. */
  request: () => TicketFor;
  /** Told of a ticket the server refused, so a table that can never connect (no name, signed out) can stop trying and say so. The opener still rejects. */
  onRefusal?: (refusal: Refusal) => void;
  /** Seams for the tests. */
  socket?: SocketConstructor;
  host?: string;
  live?: boolean;
  connectMs?: number;
};

/** `OpenSocket` over the platform's WebSocket. It refuses to run while online play is not live. */
export function webSocketOpener(options: SocketOptions): OpenSocket {
  return async () => {
    if (!onlinePlayLive(options.live)) throw new Error("Online play is not available");
    const request = options.request();
    const ticket = await askTicket(options.io, request);
    if (!ticket.ok) {
      options.onRefusal?.(ticket.refusal);
      throw new NoTicket(ticket.refusal.reason, ticket.refusal.retryAfter);
    }
    const Socket = options.socket ?? (globalThis.WebSocket as unknown as SocketConstructor);
    const raw = new Socket(socketUrl(request, ticket.value.ticket, options.host));
    return wrap(raw, options.connectMs ?? CONNECT_MS);
  };
}

/** A socket call that threw: the socket is closing or closed, the close event follows and the link connects again, so the error is only named (in a development build, where a log is read). */
function socketThrew(call: "send" | "close", error: unknown): void {
  if (typeof __DEV__ !== "undefined" && __DEV__) console.warn(`The table's socket ${call} threw`, error);
}

// The socket the link drives: text frames only, a close that comes once, and a socket that is closed when it does not open in time.
function wrap(raw: SocketLike, connectMs: number): LinkSocket {
  let opened = false;
  let ended = false;
  let closed = false;
  const link: LinkSocket = {
    onopen: null,
    onmessage: null,
    onclose: null,
    send(text) {
      try {
        raw.send(text);
      } catch (error) {
        socketThrew("send", error);
      }
    },
    close() {
      closed = true;
      try {
        raw.close();
      } catch (error) {
        socketThrew("close", error);
      }
    },
  };
  const end = (): void => {
    clearTimeout(timer);
    if (ended) return;
    ended = true;
    link.onclose?.();
  };
  // React Native on Android sends no close event for a socket closed before it opened, so the wait that ran out ends the socket here.
  const timer = setTimeout(() => {
    if (opened) return;
    link.close();
    end();
  }, connectMs);
  raw.onopen = () => {
    // The same platform opens a socket that was closed while it connected (the wait, Cancel, the app in the background): it is closed again.
    if (closed) return link.close();
    opened = true;
    clearTimeout(timer);
    link.onopen?.();
  };
  raw.onmessage = (event) => {
    if (typeof event.data === "string") link.onmessage?.(event.data);
  };
  raw.onerror = () => undefined;
  raw.onclose = end;
  return link;
}
