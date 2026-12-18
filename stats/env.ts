// The Worker's bindings and the part of D1 it uses (docs/development.md, The stats server on Cloudflare). The types are written here because no Workers types package is a dependency; a fake in
// test-kit.ts answers the same calls. The account server's env.ts has the same shapes: the two Workers share no file.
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

export interface Env {
  /** The D1 database (`games` and its child tables, `signals`, `totals`, `online_games`: migrations/). */
  DB: D1Db;
  /** The one browser origin CORS allows besides the desktop app's: the web app's. */
  WEB_ORIGIN: string;
}

/** The part of the Worker's execution context the Worker uses. */
export interface Context {
  waitUntil(promise: Promise<unknown>): void;
}

/** The desktop app's origin (desktop/identity.ts), the second origin CORS allows. The phone sends none. */
export const DESKTOP_ORIGIN = "app://middle-earth-player";
