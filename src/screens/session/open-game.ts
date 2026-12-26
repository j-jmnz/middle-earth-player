// What the campaign and the standalone sessions share once a game's world is loaded: replay it for the table (keeping the
// steps of every round for the log sheet and the states Undo can go back to), read each card's picture source
// and text, and build a table store that hands each accepted intent, and each one taken back, to the caller's writer. The table's state is never read from SQLite again after this:
// the store holds the reducer's result (docs/architecture.md, State).
import { eq, inArray } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { contextOf, type Resumed } from "../../campaign/session";
import type { ActiveScenario, ReplayObserver } from "../../campaign/replay";
import type { World } from "../../campaign/world";
import { cards, packs } from "../../catalog/schema";
import { createTableStore, keepIntent, type Kept, type PlayerIntent, type ReduceContext, type ScenarioState, type TableStore } from "../../play/store/store";
import { NO_ROUNDS, roundsOf, type Rounds } from "../../play/store/log/rounds";
import type { Undoable } from "../../play/store/undo-history";

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

// `imagesrc` is side A's picture to download, `backImagesrc` side B's (a card the table shows on its B side, src/play/canvas/picture-key.ts). `pack` is the name of the card's first pack ("Core Set"), which tells
// apart the cards of one title a choice offers.
export type CardFacts = { imagesrc: string | null; backImagesrc: string | null; text: string | null; pack: string | null };

export function factsOf<TRun>(catalog: Db<TRun>, codes: Iterable<string>): Map<string, CardFacts> {
  const wanted = [...new Set(codes)];
  if (wanted.length === 0) return new Map();
  const rows = catalog.select({ code: cards.code, imagesrc: cards.imagesrc, backImagesrc: cards.backImagesrc, text: cards.text, pack: packs.name }).from(cards).leftJoin(packs, eq(cards.packCode, packs.code)).where(inArray(cards.code, wanted)).all();
  return new Map(rows.map((row) => [row.code, { imagesrc: row.imagesrc, backImagesrc: row.backImagesrc, text: row.text, pack: row.pack }]));
}

export type ReplayedGame = Rounds & { world: World; ctx: ReduceContext; game: ScenarioState; history: readonly Undoable[]; facts: ReadonlyMap<string, CardFacts>; destroyedHeroes?: ReadonlySet<string>; seen?: Kept["seen"] };

/** A replay for the table: the game and the open scenario to write once (`stamp`, session.ts Resumed), or the index of the first intent a checked replay refused or did not match (`at`, null when there was nothing to check). */
export type ReplayedOpen = { ok: true; game: ReplayedGame; stamp: ActiveScenario | null } | { ok: false; at: number | null };

/** Replays a game through `resume` and gathers what the table draws. Not ok when the replay fails: the caller asks for a choice. */
export function replayForTable<TRun>(catalog: Db<TRun>, world: World, resume: (observe: ReplayObserver) => Resumed): ReplayedOpen {
  // The same fold the store runs on each intent it sends (keepIntent), so a reopened game can be undone as far as before.
  const ctx = contextOf(world);
  // `kept` also holds the heroes a destroy step named, over the whole game: the outcome tells them apart from the heroes that left play with an eliminated player (campaign/report.ts).
  let kept: Kept = { ...NO_ROUNDS, history: [] };
  const resumed = resume((before, after, steps, intent) => {
    kept = keepIntent(kept, before, after, steps, intent, ctx);
  });
  if (!resumed.ok) return { ok: false, at: resumed.at ?? null };
  return { ok: true, game: { world, ctx, game: resumed.state, ...roundsOf(kept), history: kept.history, destroyedHeroes: kept.destroyedHeroes ?? new Set(), seen: kept.seen, facts: factsOf(catalog, world.cards.keys()) }, stamp: resumed.stamp };
}

/**
 * The table store of a replayed game. `persist` gets each intent the reducer accepts and writes it at once; `takeBack`
 * drops the last one when Undo goes back over it (it is told the state it left, for what that state had written).
 */
export function committingStore(game: ReplayedGame, persist: (intent: PlayerIntent, game: ScenarioState) => void, takeBack: (game: ScenarioState, left: ScenarioState) => void, landed?: boolean): TableStore {
  return createTableStore({ ctx: game.ctx, game: game.game, ...roundsOf(game), history: game.history, destroyedHeroes: game.destroyedHeroes, seen: game.seen, onCommit: persist, onUndo: takeBack, ...(landed ? { landed } : {}) });
}
