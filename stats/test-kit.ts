// What the stats server's tests share: D1 over node:sqlite running the real migrations, a game row that passes the check, and a driver for a request. Not part of the Worker.
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import path from "node:path";

import type { D1Db, D1Statement, Env } from "./env.ts";
import { ENEMY_NAMES, FEAT_IDS, HERO_CODES, SCENARIO_IDS } from "./ids.generated.ts";
import type { GameRow } from "./report-schema.ts";
import worker from "./worker.ts";

const MIGRATIONS = readdirSync(path.join(import.meta.dirname, "migrations")).sort().map((name) => readFileSync(path.join(import.meta.dirname, "migrations", name), "utf8"));

export const WEB_ORIGIN = "https://web.example";
export const HOST = "https://stats.example";

class FakeStatement implements D1Statement {
  readonly db: DatabaseSync;
  readonly sql: string;
  readonly values: (string | number | null)[];

  constructor(db: DatabaseSync, sql: string, values: (string | number | null)[] = []) {
    this.db = db;
    this.sql = sql;
    this.values = values;
  }

  bind(...values: (string | number | null)[]): D1Statement {
    return new FakeStatement(this.db, this.sql, values);
  }

  async first<T>(): Promise<T | null> {
    const row = this.db.prepare(this.sql).get(...this.values);
    return row ? ({ ...row } as T) : null;
  }

  async all<T>(): Promise<{ results: T[] }> {
    return { results: this.db.prepare(this.sql).all(...this.values).map((row) => ({ ...row }) as T) };
  }

  async run(): Promise<{ meta: { changes: number } }> {
    return { meta: { changes: Number(this.db.prepare(this.sql).run(...this.values).changes) } };
  }
}

export class FakeD1 implements D1Db {
  readonly sqlite = new DatabaseSync(":memory:");

  constructor() {
    for (const migration of MIGRATIONS) this.sqlite.exec(migration);
  }

  prepare(sql: string): D1Statement {
    return new FakeStatement(this.sqlite, sql);
  }

  async batch(statements: D1Statement[]): Promise<unknown[]> {
    this.sqlite.exec("BEGIN");
    try {
      const results: unknown[] = [];
      for (const statement of statements) results.push(await statement.run());
      this.sqlite.exec("COMMIT");
      return results;
    } catch (error) {
      this.sqlite.exec("ROLLBACK");
      throw error;
    }
  }

  rows<T>(sql: string): T[] {
    return this.sqlite.prepare(sql).all().map((row) => ({ ...row }) as T);
  }

  /** The name and type of every column of every table: what the schema test reads. */
  columns(): { table: string; column: string }[] {
    const tables = this.rows<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'");
    return tables.flatMap(({ name }) => this.rows<{ name: string }>(`PRAGMA table_info(${name})`).map((column) => ({ table: name, column: column.name })));
  }
}

export interface Kit {
  env: Env;
  db: FakeD1;
}

export function makeKit(): Kit {
  const db = new FakeD1();
  return { env: { DB: db, WEB_ORIGIN }, db };
}

export const first = (ids: ReadonlySet<string>, at = 0): string => [...ids][at] ?? "";

/** The hash of a run id, as the app makes it. */
export async function runHash(id: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(id));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** A row that passes the check, with `over` changed. `run` is a hash of `id`. */
export async function gameRow(id: string, over: Partial<GameRow> = {}): Promise<GameRow> {
  return {
    run: await runHash(id),
    scenarioId: first(SCENARIO_IDS),
    kind: "standalone",
    difficulty: "Normal",
    modeCard: null,
    heroes: [[first(HERO_CODES, 0), first(HERO_CODES, 1), first(HERO_CODES, 2)]],
    prebuilt: [false],
    result: "won",
    lossCause: null,
    rounds: 7,
    score: 120,
    threats: [38],
    minutes: 45,
    day: new Date(Date.now() - 86_400_000).toISOString().slice(0, 10),
    engineVersion: 3,
    heroesDestroyed: 0,
    enemiesDestroyed: { [first(ENEMY_NAMES)]: 2 },
    feats: [first(FEAT_IDS)],
    ...over,
  };
}

export interface Reply {
  status: number;
  headers: Headers;
  json: unknown;
  at(path: string): unknown;
}

function walk(value: unknown, path: string): unknown {
  let at = value;
  for (const key of path.split(".")) {
    if (typeof at !== "object" || at === null) return undefined;
    at = (at as Record<string, unknown>)[key];
  }
  return at;
}

export async function send(env: Env, method: string, route: string, options: { json?: unknown; body?: string; headers?: Record<string, string> } = {}): Promise<Reply> {
  const headers = new Headers(options.headers);
  if (options.json !== undefined) headers.set("content-type", "application/json");
  const body = method === "GET" || method === "HEAD" ? null : options.json !== undefined ? JSON.stringify(options.json) : (options.body ?? null);
  const response = await worker.fetch(new Request(`${HOST}${route}`, { method, headers, body }), env);
  const text = await response.text();
  const json: unknown = (response.headers.get("content-type") ?? "").includes("json") ? JSON.parse(text) : null;
  return { status: response.status, headers: response.headers, json, at: (path) => walk(json, path) };
}
