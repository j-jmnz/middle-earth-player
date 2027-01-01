// A host opens a table (docs/architecture.md, Online session, The screens): the store is made with the open spec, started, and when the room answers with its code the host's deck goes to the room, the store moves to the
// code and the screen goes to `/online/<code>`. A ticket refused for good (no name, signed out, too many tables) ends it with the reason, and so do a few failed tries (`OPEN_TRIES`, `OPEN_MS`): each try takes one of the account's
// tickets for the day, so a device that cannot reach the room server is told so and the link does not go on. No React here.
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { NO_ANSWER, closeStore, jsonOf, rekeyStore, type OnlineDeck, type OnlineStore, type SessionConfig } from "../../campaign/online";
import type { Face } from "../../campaign/online/protocol";
import type { AccountIo } from "../account/io";
import { rememberDeck } from "./chosen";
import { openTable } from "./table";
import type { SocketConstructor } from "./socket";

type UserDb = BaseSQLiteDatabase<"sync", unknown>;

/** The key a host's table is held by until the room gives its code. */
export const HOST_KEY = "opening";

/** The tries to connect before the opening ends with the last one's reason, and the longest it takes whatever the tries did. */
export const OPEN_TRIES = 2;
export const OPEN_MS = 30_000;

/** How an opening ended: the room's code; `blocked`, a ticket refused for good (or `cancelled`); `update`, a room that reads another protocol; or `failed`, no table for now (`FailedTries.reason`). */
export type Opened = { kind: "opened"; code: string } | { kind: "blocked"; reason: string } | { kind: "update" } | { kind: "failed"; reason: string; retryAfter?: number };

export type Hosting = {
  /** Resolves with the room's code, or why no table opened. It always resolves, within `OPEN_MS`. */
  done: Promise<Opened>;
  /** Closes the table that is opening. Does nothing once the room answered. */
  cancel(): void;
};

export type HostArgs = {
  user: UserDb;
  io: AccountIo;
  config: SessionConfig;
  deck: OnlineDeck;
  face: Face;
  /** The saved deck the player picked, so the waiting room shows it picked. */
  deckId: string | null;
  /** Whether the room is sent the deck now (default). Play again with Keep the same decks leaves it to the waiting room, which sends it after the new scenario's check, and `kept` says so. */
  send?: boolean;
  kept?: boolean;
  /** Seams for the tests. */
  live?: boolean;
  socket?: SocketConstructor;
  host?: string;
};

/** Opens the table, or returns null while online play is not live. */
export function startHosting(args: HostArgs): Hosting | null {
  // An earlier try that was never finished is closed: one table opens at a time.
  closeStore(HOST_KEY);
  const store: OnlineStore | null = openTable({ user: args.user, io: args.io, config: args.config, code: null, key: HOST_KEY, ...(args.live !== undefined ? { live: args.live } : {}), ...(args.socket ? { socket: args.socket } : {}), ...(args.host ? { host: args.host } : {}) });
  if (store === null) return null;
  let cancel = (): void => undefined;
  const done = new Promise<Opened>((resolve) => {
    let finished = false;
    const finish = (how: Opened): void => {
      if (finished) return;
      finished = true;
      unsubscribe();
      clearTimeout(timer);
      if (how.kind !== "opened") closeStore(HOST_KEY);
      resolve(how);
    };
    const failure = (): Opened => {
      const failed = store.getSnapshot().failed;
      return { kind: "failed", reason: failed?.reason ?? NO_ANSWER, ...(failed?.retryAfter !== undefined ? { retryAfter: failed.retryAfter } : {}) };
    };
    const unsubscribe = store.subscribe(() => {
      if (finished) return;
      const { blocked, room, seat, status, failed } = store.getSnapshot();
      if (blocked !== null) finish({ kind: "blocked", reason: blocked });
      else if (room !== null && seat === 0) {
        const code = room.code;
        rememberDeck(code, args.deckId, args.deck.ringBearer, args.kept === true);
        finish({ kind: "opened", code });
        if (args.send !== false) store.dispatch({ type: "deck", deck: jsonOf(args.deck), face: args.face });
        rekeyStore(HOST_KEY, code);
      } else if (status.kind === "update") finish({ kind: "update" });
      // The room closed the place before it gave one: the account server did not take the new table.
      else if (status.kind === "ended") finish({ kind: "failed", reason: NO_ANSWER });
      else if (failed !== null && (failed.tries >= OPEN_TRIES || failed.reason === "rate_limited")) finish(failure());
    });
    const timer = setTimeout(() => finish(failure()), OPEN_MS);
    cancel = () => finish({ kind: "blocked", reason: "cancelled" });
  });
  store.start();
  return { done, cancel: () => cancel() };
}
