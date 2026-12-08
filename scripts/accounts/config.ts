// What `pnpm accounts deploy` (deploy.ts) reads from `accounts/wrangler.toml`, and the Wrangler commands it runs. Pure, so deploy.test.ts runs it. The Wrangler release is the web app's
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

/** The arguments after `wrangler` that apply the migrations of `accounts/migrations` to the target's D1 database, which Wrangler tracks, so a migration is applied once. */
export const migrateArgs = (target: Target): string[] => ["d1", "migrations", "apply", DB_BINDING, "--remote", ...(target === "production" ? ["--env", "production"] : [])];
