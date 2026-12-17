import { sql } from "drizzle-orm";
import { check, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export type DeckCard = {
  code: string;
  count: number;
};

export type StoredJson =
  | string
  | number
  | boolean
  | null
  | StoredJson[]
  | { [key: string]: StoredJson };

export const decks = sqliteTable("decks", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  heroes: text("heroes", { mode: "json" }).$type<string[]>().notNull(),
  cards: text("cards", { mode: "json" }).$type<DeckCard[]>().notNull(),
  // The side deck: cards kept with the deck but not in it. A contract takes from it what it chooses "from your collection" (The
  // Burglar's Turn's loot deck, src/catalog/loot.ts). Empty for a deck saved before 0011.
  side: text("side", { mode: "json" }).$type<DeckCard[]>().notNull().default(sql`'[]'`),
  // When the player last saved the deck (ms since the epoch). The deck list puts the one saved last first. Starter rows
  // and rows from before 0005 read null and follow.
  updatedAt: integer("updated_at"),
  // Where the player dragged the deck in the deck list (0 is first). Null until a reorder writes every deck's position: a deck
  // with no position (new, imported, duplicated) leads the list, and saving a deck keeps its position.
  position: integer("position"),
  // The player starred the deck: the deck list shows the favourites first, under their own heading (docs/design-system.md, Decks).
  // False for a deck saved before 0012.
  favourite: integer("favourite", { mode: "boolean" }).notNull().default(false),
});

export const saves = sqliteTable("saves", {
  id: text("id").primaryKey(),
  campaignId: text("campaign_id").notNull(),
  seatCount: integer("seat_count").notNull(),
  log: text("log", { mode: "json" }).$type<StoredJson>().notNull(),
  pool: text("pool", { mode: "json" }).$type<StoredJson>().notNull(),
  // { engineVersion, dataHash, seed, intents }, replayed through the reducer on load (src/campaign/replay.ts).
  activeScenario: text("active_scenario", { mode: "json" }).$type<StoredJson | null>(),
  // What the briefing chose for the open scenario (src/campaign/save.ts StoredLoadout), so a relaunch rebuilds the same start.
  loadout: text("loadout", { mode: "json" }).$type<StoredJson | null>(),
  // When the player put the playthrough away (ms since the epoch). An archived save leaves the campaign list's open
  // playthroughs and keeps its log and its open scenario; restoring clears it.
  archivedAt: integer("archived_at"),
  // When the save was last written (ms since the epoch): a deal, an intent, a resolution, the notes. The campaign list puts
  // the one written last first, as Current. Archive and Restore do not write it. Rows from before 0003 read null.
  updatedAt: integer("updated_at"),
  // The table of the open scenario as a checkpoint ({ stateVersion, intentCount, seed, state }, src/campaign/checkpoint.ts): the state without its Undo log,
  // written at each phase boundary and when the play clock pauses, never per intent. Null until the game reaches one. Continue rebases onto it when the rules changed.
  checkpoint: text("checkpoint", { mode: "json" }).$type<StoredJson | null>(),
  // The state a rebased open scenario replays from ({ stateVersion, state }, ActiveScenario.from), kept apart from `activeScenario` so the per-intent write stays small. Null for a game that replays from its seed.
  rebase: text("rebase", { mode: "json" }).$type<StoredJson | null>(),
});

// One row per standalone game: one deal of one scenario, outside any campaign (src/campaign/standalone.ts). No log and no
// pool: `loadout` is what was dealt, `activeScenario` the open game's seed and intents, `result` how it ended.
export const standaloneGames = sqliteTable("standalone_games", {
  id: text("id").primaryKey(),
  // The box the scenario is from ("fellowship-of-the-ring").
  campaignId: text("campaign_id").notNull(),
  scenarioId: text("scenario_id").notNull(),
  seatCount: integer("seat_count").notNull(),
  loadout: text("loadout", { mode: "json" }).$type<StoredJson>().notNull(),
  activeScenario: text("active_scenario", { mode: "json" }).$type<StoredJson | null>(),
  result: text("result", { mode: "json" }).$type<StoredJson | null>(),
  // When it was dealt (ms since the epoch); the list shows the newest first.
  createdAt: integer("created_at").notNull(),
  // When the player put it away. An archived game keeps everything and comes back as it was on restore.
  archivedAt: integer("archived_at"),
  // The open game's checkpoint and rebase, as saves.checkpoint and saves.rebase.
  checkpoint: text("checkpoint", { mode: "json" }).$type<StoredJson | null>(),
  rebase: text("rebase", { mode: "json" }).$type<StoredJson | null>(),
});

// One row per online game this device plays (docs/architecture.md, Online session, The stored copy): the copy of the room's log that opens the table fast, and a little of what the Scenarios tab shows before the room answers. The room is the truth;
// the row is a cache, written when the room accepted an entry and deleted when the game's run is written or the room is gone. `state` is `lobby`, `playing`, `over` or `stopped`. A backup carries the rows, and a restore leaves this device's own (KEPT_TABLES).
export const onlineGames = sqliteTable("online_games", {
  roomCode: text("room_code").primaryKey(),
  scenarioId: text("scenario_id").notNull(),
  mySeat: integer("my_seat").notNull(),
  // The other player's public id and display name when the copy was last written; null while no one else sits.
  otherPublicId: text("other_public_id"),
  otherName: text("other_name"),
  // The StoredCopy as JSON (src/campaign/online/session/copy-json.ts).
  copy: text("copy", { mode: "json" }).$type<StoredJson>().notNull(),
  state: text("state").notNull(),
  // Whose decision the table waited for when the row was last written: 1 the player's own, 0 the other's, null when not known (a lobby).
  myTurn: integer("my_turn"),
  // The player's prepared answer for the next question (play/store/prepared.ts, `preparedJson`), kept so an app restart does not lose it; null for none. Cleared when the game ends or stops.
  prepared: text("prepared"),
  // The last log number this device showed the player with the table in view (screens/online/since/): what "Since your last move" counts from. Null for a copy written before it existed, which counts as nothing missed.
  shownN: integer("shown_n"),
  // The table's recap for the Online tables list (screens/online/recap.ts, `recapJson`): the other player's last move and what the table asks, as words, written with each copy. Null for a copy with none.
  recap: text("recap"),
  // The thanks the other player gave after the game, as its id (protocol/after.ts): kept so the finished table's row can say it. Null for none, and for a row from before it existed.
  thanked: text("thanked"),
  updatedAt: integer("updated_at").notNull(),
});

// One row per stored booklet PDF. `path` is relative to the document directory (booklets/<id>.pdf), so the row survives
// the system moving the app container. `lastPage` is 1-based.
export const booklets = sqliteTable("booklets", {
  id: text("id").primaryKey(),
  path: text("path").notNull(),
  originalFilename: text("original_filename").notNull(),
  byteSize: integer("byte_size").notNull(),
  sha256: text("sha256").notNull(),
  pageCount: integer("page_count").notNull(),
  lastPage: integer("last_page").notNull().default(1),
});

export const imageFiles = sqliteTable("image_files", {
  code: text("code").primaryKey(),
  path: text("path"),
  width: integer("width"),
  height: integer("height"),
  byteSize: integer("byte_size"),
  mediaType: text("media_type"),
  sha256: text("sha256"),
});

// App-wide settings, one JSON value per key. "table": the table's settings (src/ui/table-settings.ts): stops, free
// Responses always used, readability, the first-game guide. "update": the update check's last answer and the closed ribbon's version
// (src/screens/update/check.ts; docs/architecture.md, Update check).
export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value", { mode: "json" }).$type<StoredJson>().notNull(),
});

// One row per scenario that ended, won or lost, campaign or standalone (src/campaign/runs.ts). It is written beside the campaign
// log, never inside it, and never rewritten. It has no foreign key: deleting a save or a game keeps its runs. A null field is
// one a back-filled row could not know.
export const runs = sqliteTable("runs", {
  id: text("id").primaryKey(),
  kind: text("kind").$type<"campaign" | "standalone">().notNull(),
  // The save id (campaign) or the standalone game id.
  refId: text("ref_id").notNull(),
  campaignId: text("campaign_id"),
  box: text("box").notNull(),
  scenarioId: text("scenario_id").notNull(),
  result: text("result").$type<"won" | "lost">().notNull(),
  lossCause: text("loss_cause"),
  seatCount: integer("seat_count").notNull(),
  heroes: text("heroes", { mode: "json" }).$type<string[][]>().notNull(),
  rounds: integer("rounds"),
  threats: text("threats", { mode: "json" }).$type<number[] | null>(),
  victoryPoints: integer("victory_points"),
  score: integer("score"),
  reward: text("reward", { mode: "json" }).$type<string[] | null>(),
  startedAt: integer("started_at"),
  endedAt: integer("ended_at"),
  activeMs: integer("active_ms"),
  engineVersion: integer("engine_version"),
  backfilled: integer("backfilled", { mode: "boolean" }).notNull().default(false),
  // The game was rebased onto a checkpoint at some point: it was finished across an update that changed the rules (History marks it).
  rebased: integer("rebased", { mode: "boolean" }).notNull().default(false),
  // How the game was set up (src/campaign/run-facts/run-setup.ts: the difficulty, the mode card, each seat's deck) as JSON: null on a run written before 0013.
  setup: text("setup", { mode: "json" }).$type<StoredJson | null>(),
  // What happened in the game (src/campaign/run-facts/play-facts.ts) as one JSON value: null on a run written before 0013, and until the fold over the finished game's replay has run (run-facts.ts).
  play: text("play", { mode: "json" }).$type<StoredJson | null>(),
  // The random key of the run's statistics report (src/screens/data/report-key.ts): 32 hex characters made on this device when the run is written, from nothing of the game. The stats row's key is its SHA-256 (stats/run-hash.ts),
  // so no row names a run id, which holds the deal's seed and times. Null only on a row a test wrote: every migrated row has one (0016).
  reportKey: text("report_key"),
});

// One row per feat earned (src/campaign/feats, docs/architecture.md, Persistence, Feats): the feat's id, the time the row was written and the run that earned it (null for a feat
// no run completes: a campaign log's). A row is only ever added; an Undo that takes a run back deletes the rows that name it, and a restore keeps the union of the device's rows and the file's.
// The time is shown on the feat's sheet and nothing reads it. No foreign key: a run can leave (a restore) and the feat stays.
export const feats = sqliteTable("feats", {
  id: text("id").primaryKey(),
  earnedAt: integer("earned_at").notNull(),
  runId: text("run_id"),
});

// The games a signed-out player's device reports to the stats server (src/screens/stats/queue.ts, docs/architecture.md, Statistics): one row for each run whose report is waiting (`acceptedAt` and `droppedAt` null), was accepted
// (the time) or will never be sent (`droppedAt`: the run gives no row, or the server refused it; the row stays so the run is not queued again at the next launch). It holds a run id and times, and for a run an Undo took back
// that report key (`reportKey`), kept so the game that finishes again under the same run id is the same row on the server (run-reports.ts). Turning reports off deletes the waiting rows. No foreign key: a restore can drop
// a run and leave its row, which the next flush removes.
export const runReports = sqliteTable("run_reports", {
  runId: text("run_id").primaryKey(),
  acceptedAt: integer("accepted_at"),
  droppedAt: integer("dropped_at"),
  reportKey: text("report_key"),
});

export const meta = sqliteTable(
  "meta",
  {
    id: integer("id").primaryKey(),
    appliedCatalogVersion: integer("applied_catalog_version"),
  },
  (table) => [check("meta_id_check", sql`${table.id} = 1`)],
);
