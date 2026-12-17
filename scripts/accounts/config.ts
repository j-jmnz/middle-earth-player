// What `pnpm accounts deploy` (deploy.ts) reads from `accounts/wrangler.toml`, and the Wrangler commands it runs. Pure, so config.test.ts runs it. The Wrangler release is the web app's
// (scripts/webapp/wrangler.ts): one pinned version for every deploy.
import type { Target } from "../webapp/wrangler.ts";

/** The D1 binding the migrations are applied through (accounts/env.ts, `DB`). */
export const DB_BINDING = "DB";

const PLACEHOLDER_ID = "00000000-0000-0000-0000-000000000000";

/** The part of `wrangler.toml` that is a target's own: the production environment's tables follow the first `[env.production` header, the test target's come before it. */
export function targetPart(toml: string, target: Target): string {
  const at = toml.search(/^\[\[?env\.production/m);
  if (at < 0) return target === "test" ? toml : "";
  return target === "test" ? toml.slice(0, at) : toml.slice(at);
}

/** What the user has not filled in yet for a target: the database id and the OAuth app ids. A real deploy of a target that lists any is refused. */
export function unfilled(toml: string, target: Target): string[] {
  const part = targetPart(toml, target);
  const found: string[] = [];
  if (part.includes(`database_id = "${PLACEHOLDER_ID}"`)) found.push("the D1 database_id (wrangler d1 create)");
  for (const name of ["GOOGLE_CLIENT_ID", "DISCORD_CLIENT_ID"]) if (new RegExp(`^${name}\\s*=\\s*"set-the-`, "m").test(part)) found.push(name);
  if (target === "test" && /^WEB_ORIGIN\s*=\s*"[^"]*\.example\./m.test(part)) found.push("WEB_ORIGIN");
  return found;
}

const PAIRS = ["database_id", "database_name", "bucket_name", "GOOGLE_CLIENT_ID", "DISCORD_CLIENT_ID"] as const;
const valueOf = (part: string, key: string): string | undefined => new RegExp(`^\\s*${key}\\s*=\\s*"([^"]*)"`, "m").exec(part)?.[1];

/** The names a production target shares with the test target: a database, a bucket or an OAuth app the owner copied across. Production then holds the test data or the test app's users. A placeholder shared by both is not a copy. */
export function copiedFromTest(toml: string): string[] {
  const test = targetPart(toml, "test");
  const production = targetPart(toml, "production");
  const found: string[] = [];
  for (const key of PAIRS) {
    const value = valueOf(production, key);
    if (value && value !== PLACEHOLDER_ID && value === valueOf(test, key)) found.push(`${key} of the production target is the test target's (${value})`);
  }
  return found;
}

/** The host the production Worker answers on (the custom domain in `wrangler.toml`), or undefined when none is named. */
export function productionHost(toml: string): string | undefined {
  return /pattern\s*=\s*"([^"]+)"/.exec(targetPart(toml, "production"))?.[1];
}

/** The Worker secrets the sign-in needs (named in `accounts/wrangler.toml`'s header). */
export const WORKER_SECRETS = ["GOOGLE_CLIENT_SECRET", "DISCORD_CLIENT_SECRET", "GRANT_KEY"] as const;

/** The Worker secrets that a `wrangler secret list --format json` answer does not name. */
export function missingSecrets(listJson: string): string[] {
  const parsed: unknown = JSON.parse(listJson);
  const names = new Set(Array.isArray(parsed) ? parsed.map((row) => (typeof row === "object" && row !== null && "name" in row ? String(row.name) : "")) : []);
  return WORKER_SECRETS.filter((name) => !names.has(name));
}

/** What a server that is up answers to `GET /session` with no token: 401. Any other answer (a 5xx, Cloudflare's 404 or 522 for a name with no Worker) means it is not the account server. */
export const answersAsServer = (status: number): boolean => status === 401;

/** The arguments after `wrangler` that apply the migrations of `accounts/migrations` to the target's D1 database, which Wrangler tracks, so a migration is applied once. */
export const migrateArgs = (target: Target): string[] => ["d1", "migrations", "apply", DB_BINDING, "--remote", ...(target === "production" ? ["--env", "production"] : [])];

/**
 * The configuration text with the target's `STATS` service binding removed (the `[[services]]` or `[[env.production.services]]` table whose `binding` is `STATS`), or the text unchanged when the target has none.
 * A deploy of a binding to a Worker that does not exist fails, and the account server reads no games without the binding (accounts/save-games.ts), so a target whose stats Worker is not deployed takes this text.
 */
export function withoutStatsBinding(toml: string, target: Target): string {
  const header = target === "production" ? "[[env.production.services]]" : "[[services]]";
  const lines = toml.split("\n");
  const out: string[] = [];
  let at = 0;
  while (at < lines.length) {
    const line = lines[at] ?? "";
    let end = at + 1;
    while (line.trim() === header && end < lines.length && lines[end]?.trim() !== "" && !/^\s*\[/.test(lines[end] ?? "")) end += 1;
    if (line.trim() === header && lines.slice(at, end).some((row) => /^\s*binding\s*=\s*"STATS"/.test(row))) at = end;
    else {
      out.push(line);
      at += 1;
    }
  }
  return out.join("\n");
}
