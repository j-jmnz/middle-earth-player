// A host opens a table (docs/architecture.md, Online session, The screens): the store is made with the open spec, started, and when the room answers with its code the host's deck goes to the room, the store moves to the
// code and the screen goes to `/online/<code>`. A ticket refused for good (no name, signed out, too many tables) ends it with the reason. No React here.
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { closeStore, jsonOf, rekeyStore, type OnlineDeck, type OnlineStore, type SessionConfig } from "../../campaign/online";
import type { Face } from "../../campaign/online/protocol";
import type { AccountIo } from "../account/io";
import { rememberDeck } from "./chosen";
import { openTable } from "./table";
import type { SocketConstructor } from "./socket";

type UserDb = BaseSQLiteDatabase<"sync", unknown>;

/** The key a host's table is held by until the room gives its code. */
export const HOST_KEY = "opening";

export type Hosting = {
  /** Resolves with the room's code, or the reason the ticket was refused for good. */
  done: Promise<{ kind: "opened"; code: string } | { kind: "blocked"; reason: string }>;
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
  let finished = false;
  let stop = (): void => undefined;
  const done = new Promise<Awaited<Hosting["done"]>>((resolve) => {
    const unsubscribe = store.subscribe(() => {
      if (finished) return;
      const snapshot = store.getSnapshot();
      if (snapshot.blocked !== null) {
        finished = true;
        unsubscribe();
        closeStore(HOST_KEY);
        resolve({ kind: "blocked", reason: snapshot.blocked });
      } else if (snapshot.room !== null && snapshot.seat === 0) {
        finished = true;
        unsubscribe();
        const code = snapshot.room.code;
        rememberDeck(code, args.deckId, args.deck.ringBearer, args.kept === true);
        if (args.send !== false) store.dispatch({ type: "deck", deck: jsonOf(args.deck), face: args.face });
        rekeyStore(HOST_KEY, code);
        resolve({ kind: "opened", code });
      }
    });
    stop = () => {
      if (finished) return;
      finished = true;
      unsubscribe();
      closeStore(HOST_KEY);
      resolve({ kind: "blocked", reason: "cancelled" });
    };
  });
  store.start();
  return { done, cancel: () => stop() };
}
