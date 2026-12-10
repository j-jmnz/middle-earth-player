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

export interface Env {
  /** The D1 database (`accounts`, `identities`, `sessions`, `saves` and the short-lived tables of migrations/). */
  DB: D1Db;
  /** The R2 bucket of the online saves, each file under `<account id>/<revision>`. */
  SAVES: R2Bucket;
  /** The origin of the web app: where `return=web` goes back to, and the one browser origin the CORS list adds to the desktop's. */
  WEB_ORIGIN: string;
  GOOGLE_CLIENT_ID: string;
  DISCORD_CLIENT_ID: string;
  /** Secrets. A provider whose secret or id is unset answers 503 at its sign-in. */
  GOOGLE_CLIENT_SECRET?: string;
  DISCORD_CLIENT_SECRET?: string;
  /** A long random string. The key that seals the label (email or Discord name) in a grant for the few minutes before the app collects it. */
  GRANT_KEY?: string;
}

/** The part of the Worker's execution context the Worker uses. */
export interface Context {
  waitUntil(promise: Promise<unknown>): void;
}

/** The desktop app's origin (desktop/identity.ts), the second origin CORS allows. The phone sends none. */
export const DESKTOP_ORIGIN = "app://middle-earth-player";
/** Where `return=app` goes: the Saves page, opened through the app's scheme. */
export const APP_RETURN = "middleearthplayer://settings/saves";
