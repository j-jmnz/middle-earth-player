// What the account server's tests share: D1 over node:sqlite (the real migration runs on it), an R2 bucket in memory, the two providers answered by a stub, and a driver for a whole
// sign-in. Not part of the Worker.
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import path from "node:path";

import { vi } from "vitest";

import type { OwnerStats } from "../stats/owner-types.ts";

import { base64url, sha256url } from "./encode.ts";
import type { BotChatReport, BotEditOutcome, BotSpectateEdit, BotTableEdit, BotTellOpen, BotTellOpenOutcome, BotChatReportOutcome, BotMessage, BotPostOutcome, BotRemind, BotRemindOutcome, BotRemoveOutcome, BotReportOutcome, BotService, BotShare, BotSpectate, BotSpectateOutcome, BotTable, BotTableOutcome, D1Db, D1Statement, Env, R2Bucket, StatsOutcome, StatsService } from "./env.ts";
import worker from "./worker.ts";

const MIGRATIONS = readdirSync(path.join(import.meta.dirname, "migrations")).sort().map((name) => readFileSync(path.join(import.meta.dirname, "migrations", name), "utf8"));

export const WEB_ORIGIN = "https://web.example";
export const HOST = "https://account.example";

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

  /** Every row of every table, as text: what the tests search for an email or a label. */
  dump(): string {
    const tables = this.sqlite.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[];
    return tables.map(({ name }) => JSON.stringify(this.sqlite.prepare(`SELECT * FROM ${name}`).all())).join("\n");
  }

  rows<T>(sql: string): T[] {
    return this.sqlite.prepare(sql).all().map((row) => ({ ...row }) as T);
  }
}

export class FakeR2 implements R2Bucket {
  readonly files = new Map<string, Uint8Array>();

  async get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer> } | null> {
    const bytes = this.files.get(key);
    return bytes ? { arrayBuffer: async () => bytes.slice().buffer } : null;
  }

  async put(key: string, value: ArrayBuffer | Uint8Array): Promise<void> {
    this.files.set(key, new Uint8Array(value instanceof Uint8Array ? value : new Uint8Array(value)).slice());
  }

  async delete(keys: string | string[]): Promise<void> {
    for (const key of Array.isArray(keys) ? keys : [keys]) this.files.delete(key);
  }

  /** Two keys to a page, so a listing that needs a second page is tested. */
  async list(options: { prefix: string; cursor?: string }): Promise<{ objects: { key: string }[]; truncated: boolean; cursor?: string }> {
    const keys = [...this.files.keys()].filter((key) => key.startsWith(options.prefix)).sort();
    const start = options.cursor ? Number(options.cursor) : 0;
    const page = keys.slice(start, start + 2);
    const truncated = start + 2 < keys.length;
    return { objects: page.map((key) => ({ key })), truncated, ...(truncated ? { cursor: String(start + 2) } : {}) };
  }
}

/** The bot Worker's binding, answered in memory: it records each call and gives the next message id. `answer` decides the outcome of a post (a member by default); `down` makes every call throw. */
export class FakeBot implements BotService {
  posts: { discordId: string; request: BotShare; existing: BotMessage | null }[] = [];
  removed: BotMessage[] = [];
  answer: (input: { discordId: string; existing: BotMessage | null }) => BotPostOutcome | null = () => null;
  failRemove = false;
  down = false;
  /** When set, a post waits for it before it answers: a test holds two requests in flight at once. */
  gate: Promise<void> | null = null;
  private count = 0;

  async post(input: { discordId: string; request: BotShare; existing: BotMessage | null }): Promise<BotPostOutcome> {
    if (this.down) throw new Error("the bot is down");
    this.posts.push(input);
    if (this.gate) await this.gate;
    const refused = this.answer(input);
    if (refused) return refused;
    if (input.existing) return { ok: true, replaced: true, guildId: "guild", channelId: input.existing.channelId, messageId: input.existing.messageId };
    this.count += 1;
    return { ok: true, replaced: false, guildId: "guild", channelId: "feats", messageId: `message-${this.count}` };
  }

  async remove(post: BotMessage): Promise<BotRemoveOutcome> {
    if (this.down) throw new Error("the bot is down");
    if (this.failRemove) return { ok: false, message: "Discord refused" };
    this.removed.push(post);
    return { ok: true };
  }

  /** Each table handed to the bot, and the next outcome: a post in `tables` by default. */
  tables: BotTable[] = [];
  tableAnswer: BotTableOutcome | null = null;

  /** Runs while a table post is made, before the bot answers: a test writes the table's next row there. */
  duringTable: (() => Promise<void>) | null = null;

  async postTable(input: BotTable): Promise<BotTableOutcome> {
    if (this.down) throw new Error("the bot is down");
    this.tables.push(input);
    await this.duringTable?.();
    return this.tableAnswer ?? { ok: true, channelId: "tables", messageId: `table-${this.tables.length}` };
  }

  /** Each edit of a table post handed to the bot, and the next outcome: edited by default. */
  tableEdits: BotTableEdit[] = [];
  editAnswer: BotEditOutcome = { ok: true };

  async editTable(input: BotTableEdit): Promise<BotEditOutcome> {
    if (this.down) throw new Error("the bot is down");
    this.tableEdits.push(input);
    return this.editAnswer;
  }

  /** Each edit of a post for watchers handed to the bot. */
  spectateEdits: BotSpectateEdit[] = [];

  async editSpectate(input: BotSpectateEdit): Promise<BotEditOutcome> {
    if (this.down) throw new Error("the bot is down");
    this.spectateEdits.push(input);
    return this.editAnswer;
  }

  /** Each game handed to the bot for the spectate channel, and the next outcome: a post in `spectate` by default. */
  spectates: BotSpectate[] = [];
  spectateAnswer: BotSpectateOutcome | null = null;

  async postSpectate(input: BotSpectate): Promise<BotSpectateOutcome> {
    if (this.down) throw new Error("the bot is down");
    this.spectates.push(input);
    return this.spectateAnswer ?? { ok: true, channelId: "spectate", messageId: `spectate-${this.spectates.length}` };
  }

  /** Each report handed to the bot; `reportAnswer` decides the outcome. */
  reports: { summary: string; json: string }[] = [];
  reportAnswer: BotReportOutcome = { ok: true };

  async postReport(input: { summary: string; json: string }): Promise<BotReportOutcome> {
    if (this.down) throw new Error("the bot is down");
    this.reports.push(input);
    return this.reportAnswer;
  }

  /** Each chat report handed to the bot; `chatReportAnswer` decides the outcome. */
  chatReports: BotChatReport[] = [];
  chatReportAnswer: BotChatReportOutcome = { ok: true };

  async postChatReport(input: BotChatReport): Promise<BotChatReportOutcome> {
    if (this.down) throw new Error("the bot is down");
    this.chatReports.push(input);
    return this.chatReportAnswer;
  }

  /** Each reminder handed to the bot, and the next outcome: sent by default. */
  reminders: BotRemind[] = [];
  remindAnswer: BotRemindOutcome = { ok: true };

  async remind(input: BotRemind): Promise<BotRemindOutcome> {
    if (this.down) throw new Error("the bot is down");
    this.reminders.push(input);
    return this.remindAnswer;
  }

  /** Each table message handed to the bot, and the outcome for a player's Discord id: sent by default. */
  tells: BotTellOpen[] = [];
  tellAnswer: (discordId: string) => BotTellOpenOutcome = () => ({ ok: true });

  async tellOpen(input: BotTellOpen): Promise<BotTellOpenOutcome> {
    if (this.down) throw new Error("the bot is down");
    this.tells.push(input);
    return this.tellAnswer(input.discordId);
  }

  async removeMany(posts: BotMessage[]): Promise<{ failed: number }> {
    if (this.down) throw new Error("the bot is down");
    this.removed.push(...posts);
    return { failed: 0 };
  }
}

/** The stats Worker's binding, answered in memory: it records each batch of rows it was handed and answers every row as stored. `down` makes every call throw. */
export class FakeStats implements StatsService {
  /** Each call's rows, in order. */
  calls: Record<string, unknown>[][] = [];
  down = false;

  async ingest(rows: Record<string, unknown>[]): Promise<StatsOutcome> {
    if (this.down) throw new Error("the stats Worker is down");
    this.calls.push(rows);
    return { stored: rows.length, replaced: 0, ignored: 0, rejected: 0 };
  }

  /** The owner's statistics: `owner` as set, a read with nothing in it otherwise. */
  owner: OwnerStats = { readAt: 0, counters: [], games: [], gamesTotal: 0, online: [], onlineTotal: 0, totals: null };

  async ownerStats(): Promise<OwnerStats> {
    if (this.down) throw new Error("the stats Worker is down");
    return this.owner;
  }

  /** Every row handed over, in order. */
  get rows(): Record<string, unknown>[] {
    return this.calls.flat();
  }
}

export interface Kit {
  env: Env;
  db: FakeD1;
  bucket: FakeR2;
  bot: FakeBot;
  stats: FakeStats;
}

export function makeKit(overrides: Partial<Env> = {}): Kit {
  const db = new FakeD1();
  const bucket = new FakeR2();
  const bot = new FakeBot();
  const stats = new FakeStats();
  const env: Env = {
    DB: db,
    SAVES: bucket,
    BOT: bot,
    STATS: stats,
    WEB_ORIGIN,
    GOOGLE_CLIENT_ID: "google-app",
    DISCORD_CLIENT_ID: "discord-app",
    GOOGLE_CLIENT_SECRET: "google-secret",
    DISCORD_CLIENT_SECRET: "discord-secret",
    GRANT_KEY: "a long test key for the grants",
    ...overrides,
  };
  return { env, db, bucket, bot, stats };
}

/** What a stub provider says about a code: the id it gives the player and the text the label shows. */
export interface Person {
  provider: "google" | "discord";
  id: string;
  label: string;
}

export interface ProviderCalls {
  urls: string[];
}

/** Answers the providers' token and user endpoints for the codes in `people`; any other request fails the test. */
export function stubProviders(people: Record<string, Person>): ProviderCalls {
  const calls: ProviderCalls = { urls: [] };
  vi.stubGlobal("fetch", async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = String(input);
    calls.urls.push(url);
    if (url === "https://oauth2.googleapis.com/token" || url === "https://discord.com/api/v10/oauth2/token") {
      const form = init.body as URLSearchParams;
      const person = people[form.get("code") ?? ""];
      if (!person) return new Response("{}", { status: 400 });
      if (url.includes("googleapis")) {
        const payload = { iss: "https://accounts.google.com", aud: form.get("client_id"), sub: person.id, email: person.label, exp: Math.floor(Date.now() / 1000) + 3600 };
        const idToken = `e30.${base64url(new TextEncoder().encode(JSON.stringify(payload)))}.sig`;
        return Response.json({ id_token: idToken, access_token: "not-used" });
      }
      return Response.json({ access_token: `at-${form.get("code")}` });
    }
    if (url === "https://discord.com/api/v10/users/@me") {
      const code = String((init.headers as Record<string, string>)["authorization"]).replace("Bearer at-", "");
      const person = people[code];
      return person ? Response.json({ id: person.id, username: "frodo-login", global_name: person.label }) : new Response("{}", { status: 401 });
    }
    throw new Error(`unexpected request to ${url}`);
  });
  return calls;
}

export interface Reply {
  status: number;
  headers: Headers;
  /** The parsed JSON of the answer, or null when it is not JSON. */
  json: unknown;
  /** The body as text (a page) or as bytes (a file). */
  text: string;
  bytes: Uint8Array;
  /** A field of the JSON by its dotted path (`save.revision`), or undefined. */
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

export async function send(env: Env, method: string, route: string, options: { token?: string; json?: unknown; body?: BodyInit; headers?: Record<string, string> } = {}): Promise<Reply> {
  const headers = new Headers(options.headers);
  if (options.token) headers.set("authorization", `Bearer ${options.token}`);
  if (options.json !== undefined) headers.set("content-type", "application/json");
  // A request from the network carries its length; a Request made here does not, so the header is set as a client sets it.
  if (options.body instanceof Uint8Array && !headers.has("content-length")) headers.set("content-length", String(options.body.byteLength));
  const request = new Request(`${HOST}${route}`, { method, headers, redirect: "manual", body: options.json !== undefined ? JSON.stringify(options.json) : (options.body ?? null) });
  // The work after the response (`waitUntil`) is awaited before the reply returns, so a test reads what it did.
  const after: Promise<unknown>[] = [];
  const response = await worker.fetch(request, env, { waitUntil: (work) => void after.push(work) });
  await Promise.all(after);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const text = new TextDecoder().decode(bytes);
  const json: unknown = (response.headers.get("content-type") ?? "").includes("json") ? JSON.parse(text) : null;
  return { status: response.status, headers: response.headers, json, text, bytes, at: (path) => walk(json, path) };
}

/** A random verifier and its challenge, as an app makes them. */
export async function pkce(): Promise<{ verifier: string; challenge: string }> {
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)));
  return { verifier, challenge: await sha256url(verifier) };
}

export interface Flow {
  verifier: string;
  challenge: string;
  /** What the browser ends on: the callback's answer for a `web` sign-in or a refused one, and the answer of Continue for `app` and `poll`. */
  back: Reply;
  /** The confirm page the callback showed before the app got the claim (`app` and `poll`), or null. */
  confirm: Reply | null;
  /** The claim the callback handed to the browser (in the address back, or on the page), or "" when it handed none. */
  claim: string;
  /** The answer of `GET /sign-in`: the redirect to the provider. */
  start: Reply;
}

/** The sealed value a confirm page posts, or null when the reply is not one. */
export const confirmValue = (reply: Reply): string | null => /name="value" value="([A-Za-z0-9_-]+)"/.exec(reply.text)?.[1] ?? null;

/** What a browser does with the callback's answer: a confirm page is answered with its Continue button (`POST /continue`), and the claim is read from the address or the code page. */
export async function finishBrowsing(env: Env, callback: Reply): Promise<{ confirm: Reply | null; back: Reply; claim: string }> {
  const value = confirmValue(callback);
  const back = value === null ? callback : await send(env, "POST", "/continue", { body: new URLSearchParams({ value }).toString(), headers: { "content-type": "application/x-www-form-urlencoded" } });
  const location = back.headers.get("location");
  const claim = location ? (new URL(location).searchParams.get("claim") ?? "") : (/class="code">([A-Z0-9 ]+)</.exec(back.text)?.[1] ?? "");
  return { confirm: value === null ? null : callback, back, claim };
}

/** A sign-in up to the callback: the browser goes to the provider and comes back with `code`, and presses Continue where the server asks. `POST /session` with `verifier` is left to the test. */
export async function browse(env: Env, provider: "google" | "discord", code: string, options: { kind?: string; link?: string } = {}): Promise<Flow> {
  const { verifier, challenge } = await pkce();
  const link = options.link ? `&link=${options.link}` : "";
  const start = await send(env, "GET", `/sign-in/${provider}?challenge=${challenge}&return=${options.kind ?? "app"}${link}`);
  const startAt = start.headers.get("location");
  const state = startAt ? new URL(startAt).searchParams.get("state") : null;
  const callback = await send(env, "GET", `/callback/${provider}?state=${state ?? "none"}&code=${code}`);
  return { verifier, challenge, start, ...(await finishBrowsing(env, callback)) };
}

/** The body of `POST /session` for a flow: the verifier and the claim the browser was handed. */
export const collect = (flow: Flow): { verifier: string; claim: string } => ({ verifier: flow.verifier, claim: flow.claim });

/** A whole sign-in: the token and the answer of `POST /session`. */
export async function signIn(env: Env, provider: "google" | "discord", code: string): Promise<{ token: string; answer: Reply }> {
  const flow = await browse(env, provider, code);
  const answer = await send(env, "POST", "/session", { json: collect(flow) });
  return { token: String(answer.at("token")), answer };
}

/** A file that passes the upload checks: the SQLite header, then `text`. */
export function backup(text = "saves"): Uint8Array<ArrayBuffer> {
  return new TextEncoder().encode(`SQLite format 3\u0000${text}`);
}

export function upload(env: Env, token: string, file: Uint8Array<ArrayBuffer>, query: Record<string, string> = {}): Promise<Reply> {
  const params = new URLSearchParams({ base: "none", changedAt: String(Date.now() - 1000), client: "web", appVersion: "1.2.3", ...query });
  return send(env, "PUT", `/save?${params}`, { token, body: file });
}
