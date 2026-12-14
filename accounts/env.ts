// The Worker's bindings, the secrets set with `wrangler secret put` and the variables in wrangler.toml (docs/development.md, The account server on Cloudflare), and the
// part of D1 and R2 the Worker uses. The types are written here because no Workers types package is a dependency; a fake in test-kit.ts answers the same calls.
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
  game: { scenarioId: string; seats: string[][]; difficulty: string | null; rounds: number | null } | null;
}

export type BotPostOutcome =
  | { ok: true; replaced: boolean; guildId: string; channelId: string; messageId: string }
  | { ok: false; reason: "not-member" | "channel-unset" | "unknown-id" | "unavailable"; message: string };
export type BotRemoveOutcome = { ok: true } | { ok: false; message: string };

/** The bot Worker's RPC entrypoint (discord/rpc.ts, `FeatPoster`), bound by name in wrangler.toml. The bot token stays in that Worker. */
export interface BotService {
  post(input: { discordId: string; request: BotShare; existing: BotMessage | null }): Promise<BotPostOutcome>;
  remove(post: BotMessage): Promise<BotRemoveOutcome>;
  /** Deletes each message and says how many it could not. */
  removeMany(posts: BotMessage[]): Promise<{ failed: number }>;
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
}

/** The part of the Worker's execution context the Worker uses. */
export interface Context {
  waitUntil(promise: Promise<unknown>): void;
}

/** The desktop app's origin (desktop/identity.ts), the second origin CORS allows. The phone sends none. */
export const DESKTOP_ORIGIN = "app://middle-earth-player";
/** Where `return=app` goes: the Saves page, opened through the app's scheme. */
export const APP_RETURN = "middleearthplayer://settings/saves";
