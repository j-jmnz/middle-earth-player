// The table store of an online game (docs/architecture.md, Online session, The screens): the table's own store (`src/play/store/store.ts`) given the room's side. Its intents go to the online store, and the states the online store shows
// come back through `adopt`, with the moves the room sent and the names of the seats. Made once for an online store (a screen shown again finds it). Nothing here is drawn, and nothing of the game is written: the copy is the online store's.
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { roundsShown, type OnlineSessionConfig, type OnlineSnapshot, type OnlineStore, type Presence } from "../../campaign/online";
import { keepHandOrders } from "../session/hand-orders";
import { factsOf } from "../session/open-game";
import type { OpenedTable } from "../table/view";
import { createTableStore, type PlayerIntent, type ReduceContext, type TableStore } from "../../play/store/store";
import { tableSettings } from "../../ui/table-settings";

const held = new WeakMap<OnlineStore, TableStore>();

// The names by seat of a presence list, one array for one list (the table store compares the array by identity).
const namesOf = (() => {
  const seen = new WeakMap<readonly Presence[], readonly string[]>();
  return (presence: readonly Presence[]): readonly string[] => {
    const known = seen.get(presence);
    if (known) return known;
    const names: string[] = [];
    for (const one of presence) names[one.seat] = one.displayName;
    seen.set(presence, names);
    return names;
  };
})();

/** The words of a move the online store refused, or null when it went. */
function answer(online: OnlineStore, input: Parameters<OnlineStore["dispatch"]>[0]): string | null {
  const why = online.getSnapshot().whyNot;
  if (why !== null) return why;
  online.dispatch(input);
  return online.getSnapshot().notice;
}

const lastIntent = (online: OnlineStore): PlayerIntent | null => online.session.active?.intents.at(-1) ?? null;

/** The table store of an online game. The online store must hold a dealt game (`snapshot.shown`). */
export function onlineTableStore<TRun>(online: OnlineStore, ctx: ReduceContext, user: BaseSQLiteDatabase<"sync", TRun>, code: string): TableStore | null {
  const known = held.get(online);
  if (known) return known;
  const snapshot = online.getSnapshot();
  if (!snapshot.shown) return null;
  const table = createTableStore({
    ctx,
    game: snapshot.shown,
    ...roundsShown(online.session),
    online: {
      seat: snapshot.seat ?? 0,
      ...(snapshot.seat === null ? { spectator: true } : {}),
      names: namesOf(snapshot.presence),
      send: (intent) => answer(online, { type: "intent", intent }),
      resign: () => answer(online, { type: "resign" }),
      undo: () => answer(online, { type: "undo" }),
      peekReturn: () => tableSettings.getState().settings.peekReturn,
    },
  });
  table.getState().setOpenHands(snapshot.openHands);
  // The moves of the slice that brought the table, kept until the snapshot that shows it is published.
  let moves: Parameters<Parameters<OnlineStore["moves"]>[0]>[1] = [];
  online.moves((_state, brought) => {
    moves = brought;
  });
  online.subscribe(() => {
    const now: OnlineSnapshot = online.getSnapshot();
    table.getState().setOpenHands(now.openHands);
    if (!now.shown) return;
    const brought = moves;
    moves = [];
    table.getState().adopt(now.shown, { moves: brought, names: namesOf(now.presence), undoable: now.canUndo ? lastIntent(online) : null, rounds: roundsShown(online.session) });
  });
  // The order of the player's own hand is this device's: the room never hears of it.
  if (snapshot.seat !== null) keepHandOrders(table, user, `room:${code}`);
  held.set(online, table);
  return table;
}

// The opened world of a store's game, made once for the game it holds (the table opens it again for nothing).
const opened = new WeakMap<OnlineStore, OpenedTable>();

/** What the table draws from for the game the store holds: the last deal's world, the rules context and each card's picture and text. Null before a game is dealt, or when the deal could not open. `shown` is the snapshot's table: it keeps the call current. */
export function openedOf<TCatalog>(online: OnlineStore, catalog: BaseSQLiteDatabase<"sync", TCatalog>, shown: unknown): OpenedTable | null {
  const known = opened.get(online);
  if (known) return known;
  const config = online.session.config as OnlineSessionConfig;
  const dealt = shown ? config.dealt() : null;
  if (!dealt) return null;
  const made: OpenedTable = { world: dealt.world, ctx: config.ctx, facts: factsOf(catalog, dealt.world.cards.keys()) };
  opened.set(online, made);
  return made;
}

/** The game the store's last deal opened (its world, both decks and its difficulty), or null before a deal. */
export function dealtOf(online: OnlineStore) {
  return (online.session.config as OnlineSessionConfig).dealt();
}
