// An online table's wiring (docs/architecture.md, Online session, The store): the store of `src/campaign/online/store`, given the account server's ticket for each connect, the table of `user.db` for the copy and
// the app's foreground. The screens ask for a table here and subscribe to the store it returns; nothing here is drawn. While online play is not live no store is made, no copy is read and nothing is written.
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { closedUnplayed, closeStore, createOnlineStore, gameOver, holdStore, openSession, statusOf, turnOf, type OnlineStore, type Session, type SessionConfig } from "../../campaign/online";
import type { Thanks } from "../../campaign/online/protocol";
import type { Refusal, TicketFor } from "../account/api";
import { onlinePlayLive } from "../account/host";
import type { AccountIo } from "../account/io";
import { deleteOnlineGame, readOnlineGame, readOnlinePrepared, setOnlineState, writeOnlineGame, writeOnlinePrepared, writeOnlineThanked, type OnlineState, type OtherPlayer } from "../data/online-games";
import { banBlock } from "./chat/words";
import { followAppState, followNetwork } from "./lifecycle";
import { recapJson, recapOf } from "./recap";
import { holderOf, keepPreparedIn } from "./signals/prepared";
import { webSocketOpener, type SocketConstructor } from "./socket";

type UserDb = BaseSQLiteDatabase<"sync", unknown>;

/** The refusals a new ticket will not change: a signed-out player, a player with no display name, the limit of open tables, a client the server does not allow, or a table that has no seat for the player (full, or closed to them). */
const FOR_GOOD: ReadonlySet<string> = new Set(["unauthorized", "no_name", "room_limit", "forbidden", "bad_request", "table_full", "no_spectators", "banned"]);

export type TableArgs = {
  user: UserDb;
  io: AccountIo;
  /** What the session is built with (the briefing's code, section 9): the engine's context, the opening, the stamp. A host's carries `openSpec`. */
  config: SessionConfig;
  /** The room's code: the table of a game already open on this device, or of an invite. Null for a host who opens a room: the room gives the code with its first answer. */
  code: string | null;
  /** The key the store is held by; the room code when there is one. A host's first table is held by `key` until the room answers. */
  key?: string;
  /** Seams for the tests. */
  live?: boolean;
  socket?: SocketConstructor;
  host?: string;
};

const stateOf = (session: Session): OnlineState => {
  const status = statusOf(session);
  if (status.kind === "stopped") return "stopped";
  if (status.kind === "over" || gameOver(session)) return "over";
  return session.deal === null ? "lobby" : "playing";
};

function otherOf(session: Session): OtherPlayer {
  const other = session.room?.seats.find((seat) => seat.seat !== session.seat);
  return other ? { publicId: other.publicId, displayName: other.displayName } : null;
}

/** The thanks the other player gave after the game, as the room's picture holds it (it is cut for a seat that hides the giver), or null. */
export const thanksToMe = (session: Session): Thanks | null => (session.seat === null ? null : (session.room?.after?.thanks[session.seat === 0 ? 1 : 0] ?? null));

/** The rooms this app run watches as a spectator (the public list's Watch): their tickets are for watching, so a table with a free seat never gives one. A table joined by its link is not in it: the room places that player. */
const watched = new Set<string>();

/** Marks a room as one to watch, before its route opens. */
export const watchRoom = (code: string): void => void watched.add(code);

/** The ticket each connect needs: a host's first socket opens the room, a spectator's watches it, every other joins it by its code. */
const requestOf = (code: string | null, session: () => Session): TicketFor => {
  const room = session().room?.code ?? code;
  if (room === null) return { purpose: "open" };
  return watched.has(room) ? { purpose: "watch", room } : { purpose: "join", room };
};

/**
 * The store of an online table, made once for its key and handed back on every later ask (a screen shown again by React Activity gets the same one). It opens from the copy this device holds for `code` when there
 * is one. The store is not started: the screen starts it, once. Null while online play is not live.
 */
export function openTable(args: TableArgs): OnlineStore | null {
  if (!onlinePlayLive(args.live)) return null;
  const key = args.code ?? args.key ?? "new";
  return holdStore(key, () => makeStore(args));
}

function makeStore(args: TableArgs): OnlineStore {
  const held = args.code === null || watched.has(args.code) ? null : readOnlineGame(args.user, args.code);
  const opened = openSession(args.config, held?.copy);
  const ref: { store: OnlineStore | null } = { store: null };
  const session = (): Session => ref.store?.session ?? opened.session;
  const store = createOnlineStore({
    session: opened.session,
    openSocket: webSocketOpener({
      io: args.io,
      request: () => requestOf(args.code, session),
      onRefusal: (refusal: Refusal) => {
        // A ban carries its sentence, so the waiting room reads the reason and the end (chat/words.ts, banBlock).
        if (FOR_GOOD.has(refusal.reason)) ref.store?.block(refusal.reason === "banned" && refusal.ban ? banBlock(refusal.ban) : refusal.reason);
      },
      live: true,
      ...(args.socket ? { socket: args.socket } : {}),
      ...(args.host ? { host: args.host } : {}),
    }),
    saveCopy: (copy) => {
      // A spectator's table is nobody's run: the session keeps no copy for it, and none is written here either.
      if (watched.has(copy.room)) return;
      const now = session();
      writeOnlineGame(args.user, copy, { scenarioId: now.room?.scenarioId ?? "", other: otherOf(now), state: stateOf(now), turn: turnOf(now), recap: recapJson(recapOf(now, copy.entries)) });
    },
  });
  ref.store = store;
  // The player's prepared answer is kept in the table's row, so an app restart finds it again (signals/prepared.ts). A spectator prepares none, and a room with no row yet keeps none.
  const roomOf = (): string | null => (watched.has(args.code ?? "") ? null : (store.session.room?.code ?? args.code));
  keepPreparedIn(store, {
    load: () => {
      const room = roomOf();
      return room === null ? null : readOnlinePrepared(args.user, room);
    },
    save: (text) => {
      const room = roomOf();
      if (room !== null) writeOnlinePrepared(args.user, room, text);
    },
  });
  // The row's state follows the table: over and stopped are written when they come, though no entry came with them.
  let last: OnlineState = stateOf(opened.session);
  let left = false;
  let thanked: Thanks | null = null;
  store.subscribe(() => {
    // The room ended this player's place (left, gave the seat, removed, the table ended, the game handed over): a prepared answer is for a seat that is no longer at the table, so none is kept.
    const gone = store.getSnapshot().status.kind === "ended";
    if (gone && !left) {
      holderOf(store).set(null, 0);
      const room = roomOf();
      if (room !== null) writeOnlinePrepared(args.user, room, null);
      // A table closed with no move made leaves nothing to play or to record: its row goes, so All tables does not list it. The store stays for the screen's line.
      if (room !== null && closedUnplayed(store.session)) deleteOnlineGame(args.user, room);
    }
    left = gone;
    // The thanks the other player gave is kept in the table's row, so the list can say it after this screen is gone.
    const thanks = thanksToMe(store.session);
    const room = store.session.room?.code;
    if (thanks !== null && thanks !== thanked && room && !watched.has(room)) writeOnlineThanked(args.user, room, thanks);
    thanked = thanks;
    const now = stateOf(store.session);
    if (now === last) return;
    last = now;
    const code = store.session.room?.code;
    if (code && store.session.seat !== null && !watched.has(code) && (now === "over" || now === "stopped")) setOnlineState(args.user, code, now, otherOf(store.session));
  });
  followAppState();
  followNetwork();
  return store;
}

/** The game is done on this device: its run was written, or the room is gone. The store stops and the copy is deleted. A watched room has no copy to delete and is forgotten as one to watch. */
export function finishTable(user: UserDb, code: string): void {
  closeStore(code);
  if (watched.delete(code)) return;
  deleteOnlineGame(user, code);
}
