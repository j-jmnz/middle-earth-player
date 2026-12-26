// The Worker's bindings, the secrets set with `wrangler secret put` and the variables in wrangler.toml (docs/development.md, The account server on Cloudflare), and the
// part of D1 and R2 the Worker uses. The types are written here because no Workers types package is a dependency; a fake in test-kit.ts answers the same calls.
import type { OwnerStats } from "../stats/owner-types.ts";
import type { RemindAt } from "./remind-at.ts";

export interface D1Statement {
  bind(...values: (string | number | null)[]): D1Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes: number } }>;
}

export interface D1Db {
  prepare(sql: string): D1Statement;
  /** The statements run in one transaction, in order. */
  batch(statements: D1Statement[]): Promise<unknown[]>;
}

export interface R2Bucket {
  get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer> } | null>;
  put(key: string, value: ArrayBuffer | Uint8Array): Promise<unknown>;
  delete(keys: string | string[]): Promise<void>;
  list(options: { prefix: string; cursor?: string }): Promise<{ objects: { key: string }[]; truncated: boolean; cursor?: string }>;
}

/** A message the bot posted. */
export interface BotMessage {
  channelId: string;
  messageId: string;
}

/** The ids of a share the bot makes a card of (accounts/routes-post.ts builds it from a validated request; discord/feat-card.ts, `PostRequest`, is the same shape: scripts/accounts/bot-contract.test.ts holds them equal). */
export interface BotShare {
  kind: "feat" | "printed";
  id: string;
  earnedOn: { year: number; month: number; day: number };
  /** The look of the card: the app's choice, Dark when the app sent none. */
  look?: "light" | "dark";
  game: { scenarioId: string; seats: string[][]; difficulty: string | null; rounds: number | null; startingResources?: number; progression?: true } | null;
}

export type BotPostOutcome =
  | { ok: true; replaced: boolean; guildId: string; channelId: string; messageId: string }
  | { ok: false; reason: "not-member" | "channel-unset" | "unknown-id" | "unavailable"; message: string };
/** What the bot needs to post an open public table: ids, the host's display name and the invite link (discord/table-post.ts, `TableInput`: scripts/accounts/bot-contract.test.ts holds them equal). */
export interface BotTable {
  scenarioId: string;
  difficulty: string | null;
  /** The house rule number of the table, sent only for a table that deals one. */
  startingResources?: number;
  hostName: string;
  spectators: boolean;
  link: string;
}
export type BotTableOutcome = { ok: true; channelId: string; messageId: string } | { ok: false; reason: "not-configured" | "unknown-id" | "unavailable"; message: string };
/** What the bot needs to post a game that spectators can watch: ids, the two players' display names and the table's link (discord/spectate-post.ts, `SpectateInput`: scripts/accounts/bot-contract.test.ts holds them equal). */
export interface BotSpectate {
  scenarioId: string;
  difficulty: string | null;
  /** The house rule number of the table, sent only for a table that deals one. */
  startingResources?: number;
  names: [string, string];
  link: string;
}
export type BotSpectateOutcome = { ok: true; channelId: string; messageId: string } | { ok: false; reason: "not-configured" | "unknown-id" | "unavailable"; message: string };
/** What the bot needs to send one reminder as a direct message: the Discord id of the player who gets it, the table's scenario, the name of the player who waits, the invite link and, when the sender's app said it, the round and the phase (discord/remind.ts, `RemindInput`: scripts/accounts/bot-contract.test.ts holds them equal). */
export interface BotRemind {
  discordId: string;
  scenarioId: string;
  senderName: string;
  link: string;
  at?: RemindAt;
}
/** What the bot answers to an edit of a post: `gone` is a message Discord no longer has (discord/table-post.ts, `EditOutcome`: scripts/accounts/bot-contract.test.ts holds them equal). */
export type BotEditOutcome = { ok: true } | { ok: false; reason: "gone" | "unknown-id" | "unavailable"; message: string };
/** The state a table post shows (discord/table-post.ts, `TableState`), and the edit of one (`TableEdit`). */
export type BotTableState = "open" | "full" | "started" | "over" | "closed";
export interface BotTableEdit {
  channelId: string;
  messageId: string;
  state: BotTableState;
  table: BotTable;
}
/** The state a post for watchers shows (discord/spectate-post.ts, `SpectateState`), and the edit of one (`SpectateEdit`). */
export type BotSpectateState = "playing" | "over" | "closed";
export interface BotSpectateEdit {
  channelId: string;
  messageId: string;
  state: BotSpectateState;
  game: BotSpectate;
}
export type BotRemindOutcome = { ok: true } | { ok: false; reason: "unknown-id" | "dms-closed" | "unavailable"; message: string };
/** What the bot needs to tell one player a public table opened: the player's Discord id, the scenario, the difficulty, the host's display name and the invite link (discord/tell-open.ts, `TellOpenInput`: scripts/accounts/bot-contract.test.ts holds them equal). */
export interface BotTellOpen {
  discordId: string;
  scenarioId: string;
  difficulty: string | null;
  /** The house rule number of the table, sent only for a table that deals one. */
  startingResources?: number;
  hostName: string;
  link: string;
}
export type BotTellOpenOutcome = { ok: true } | { ok: false; reason: "unknown-id" | "dms-closed" | "unavailable"; message: string };
export type BotReportOutcome = { ok: true } | { ok: false; reason: "not-configured" | "unavailable"; message: string };
/** What the bot posts for a chat report: the report's id, the two players, the table's code cut to eight characters, the reason, the reporter's note and the lines (the picked ones marked) with the time of each (discord/mod-post.ts, `ModReport`: scripts/accounts/bot-contract.test.ts holds them equal). */
export interface BotChatReport {
  id: number;
  reported: { publicId: string; name: string };
  reporter: { name: string };
  table: string;
  reason: string;
  note: string | null;
  lines: { name: string; at: number; text: string; picked: boolean }[];
}
export type BotChatReportOutcome = { ok: true } | { ok: false; reason: "not-configured" | "unavailable"; message: string };
export type BotRemoveOutcome = { ok: true } | { ok: false; message: string };

/** The bot Worker's RPC entrypoint (discord/rpc.ts, `FeatPoster`), bound by name in wrangler.toml. The bot token stays in that Worker. */
export interface BotService {
  post(input: { discordId: string; request: BotShare; existing: BotMessage | null }): Promise<BotPostOutcome>;
  remove(post: BotMessage): Promise<BotRemoveOutcome>;
  /** Deletes each message and says how many it could not. */
  removeMany(posts: BotMessage[]): Promise<{ failed: number }>;
  /** Posts an open public table to the tables channel; `editTable` moves it on and `remove` deletes it only for an account's deletion. */
  postTable(input: BotTable): Promise<BotTableOutcome>;
  /** Posts a game that spectators can watch to the spectate channel; `editSpectate` moves it on. */
  postSpectate(input: BotSpectate): Promise<BotSpectateOutcome>;
  /** Edits a table's post to a state; the post is never deleted for a table (user instruction, 2026-12-16). */
  editTable(input: BotTableEdit): Promise<BotEditOutcome>;
  /** Edits a game's post for watchers to a state. */
  editSpectate(input: BotSpectateEdit): Promise<BotEditOutcome>;
  /** Sends one direct message to a player: who waits at which table, and the link. */
  remind(input: BotRemind): Promise<BotRemindOutcome>;
  /** Sends one direct message to a player who asked to be told when a public table opens. */
  tellOpen(input: BotTellOpen): Promise<BotTellOpenOutcome>;
  /** Posts a fault report (text and the JSON file) to the reports channel. */
  postReport(input: { summary: string; json: string }): Promise<BotReportOutcome>;
  /** Posts a chat report to the moderators' channel, with the buttons that act on it. */
  postChatReport(input: BotChatReport): Promise<BotChatReportOutcome>;
}

/** What the stats Worker's `Ingest` answers for a batch of rows (stats/ingest.ts, `IngestOutcome`; accounts/stats-binding.test.ts holds the two equal). */
export interface StatsOutcome {
  stored: number;
  replaced: number;
  ignored: number;
  rejected: number;
}

/** The stats Worker's RPC entrypoint (stats/ingest.ts, `Ingest`), bound by name in wrangler.toml. It checks every row and stores it verified under the hash of its run's random report key. */
export interface StatsService {
  ingest(rows: Record<string, unknown>[]): Promise<StatsOutcome>;
  /** The owner's statistics (stats/owner-read.ts), read for `/owner/stats` after the owner's Discord sign-in (routes-owner.ts). */
  ownerStats(): Promise<OwnerStats>;
}

export interface Env {
  /** The D1 database (`accounts`, `identities`, `sessions`, `saves` and the short-lived tables of migrations/). */
  DB: D1Db;
  /** The R2 bucket of the online saves, each file under `<account id>/<revision>`. */
  SAVES: R2Bucket;
  /** The service binding to the bot's Worker (`BOT`, wrangler.toml). Unset, a post is refused as unavailable. */
  BOT?: BotService;
  /** The service binding to the stats Worker (`STATS`, wrangler.toml). Unset, an upload's games are not read (accounts/save-games.ts). */
  STATS?: StatsService;
  /** The origin of the web app: where `return=web` goes back to, and the one browser origin the CORS list adds to the desktop's. */
  WEB_ORIGIN: string;
  GOOGLE_CLIENT_ID: string;
  DISCORD_CLIENT_ID: string;
  /** Secrets. A provider whose secret or id is unset answers 503 at its sign-in. */
  GOOGLE_CLIENT_SECRET?: string;
  DISCORD_CLIENT_SECRET?: string;
  /** A long random string. The key that seals the label (email or Discord name) in a grant for the few minutes before the app collects it. */
  GRANT_KEY?: string;
  /** A long random string, the same as the bot's `ACCOUNTS_READ_KEY`: the bearer token of `POST /bot/feats` (routes-bot.ts). Unset, that route answers 503. */
  FEATS_READ_KEY?: string;
  /** A long random string, the same as the bot's `ACCOUNTS_MODERATION_KEY`: the bearer token of `POST /bot/moderate` (routes-moderate.ts). Unset, that route answers 503. */
  MODERATION_KEY?: string;
  /** A long random string that keys the hash of a banned identity (accounts/store-chat.ts). Unset, no ban can be made or found. Changing it frees every banned identity. */
  BAN_KEY?: string;
  /** The Discord user id of the project's owner: the one Discord account `/owner/stats` shows the statistics to (routes-owner.ts). Unset, that page answers 503. */
  OWNER_DISCORD_ID?: string;
}

/** The part of the Worker's execution context the Worker uses. */
export interface Context {
  waitUntil(promise: Promise<unknown>): void;
}

/** The desktop app's origin (desktop/identity.ts), the second origin CORS allows. The phone sends none. */
export const DESKTOP_ORIGIN = "app://middle-earth-player";
/** The app's scheme: `return=app` goes to a route of the app after it (accounts/return-place.ts), the Saves page when the sign-in names no place. */
export const APP_SCHEME = "middleearthplayer://";
