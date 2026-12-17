// Two signed-in players for a local run (docs/development.md, Playing a table live): an account, a display name and a session for each, written into the account server's LOCAL D1 database that `wrangler dev` serves. It never
// touches a deployed database (`--local`), and the server code has no sign-in bypass: the app is given each token as a signed-in device holds it, and the server checks it as it checks any session.
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import path from "node:path";

import { nameKey } from "../../accounts/name-rules.ts";

const ACCOUNTS = path.resolve(import.meta.dirname, "..", "..", "accounts");
const DATABASE = "ringsplayer-accounts-test";
const DAY_MS = 86_400_000;

export type LocalPlayer = { name: string; token: string; expiresAt: number };

const quote = (text: string): string => `'${text.replace(/'/g, "''")}'`;

/** Writes the players into the local database and returns each one's session token. A name that exists already is replaced and its seats at tables are dropped, so a run can start again. `discord` says for each name whether the account gets a Discord sign-in
 * (a made-up Discord id, so Remind on Discord can name the account); the others have none, and a name's Discord sign-in is removed when it is not asked for. */
export function seedLocalPlayers(names: readonly string[], now: number = Date.now(), discord: readonly boolean[] = []): LocalPlayer[] {
  const players = names.map((name) => ({ name, token: randomBytes(32).toString("base64url"), expiresAt: now + 7 * DAY_MS }));
  const statements = players.flatMap((player, at) => {
    const id = createHash("sha256").update(`local:${player.name}`).digest("hex").slice(0, 32);
    const publicId = createHash("sha256").update(`public:${player.name}`).digest("base64url").slice(0, 22);
    const hash = createHash("sha256").update(player.token).digest("hex");
    return [
      `DELETE FROM room_seats WHERE account_id = ${quote(id)}`,
      `DELETE FROM room_tickets WHERE account_id = ${quote(id)}`,
      `DELETE FROM rates WHERE key LIKE ${quote(`${id}:%`)}`,
      `DELETE FROM blocks WHERE blocker_id = ${quote(id)} OR blocked_id = ${quote(id)}`,
      `DELETE FROM sessions WHERE account_id = ${quote(id)}`,
      `DELETE FROM identities WHERE account_id = ${quote(id)}`,
      `DELETE FROM reminders WHERE sender_id = ${quote(id)}`,
      `DELETE FROM profiles WHERE account_id = ${quote(id)}`,
      `INSERT OR IGNORE INTO accounts (id, created_at) VALUES (${quote(id)}, ${now})`,
      `INSERT INTO profiles (account_id, public_id, display_name, name_key, name_changed_at) VALUES (${quote(id)}, ${quote(publicId)}, ${quote(player.name)}, ${quote(nameKey(player.name))}, NULL)`,
      ...(discord[at] === true ? [`INSERT INTO identities (provider, provider_id, account_id) VALUES ('discord', ${quote(String(BigInt(`0x${id.slice(0, 12)}`) + 1_000_000_000_000_000_000n))}, ${quote(id)})`] : []),
      `INSERT INTO sessions (token_hash, account_id, created_at, expires_at) VALUES (${quote(hash)}, ${quote(id)}, ${now}, ${player.expiresAt})`,
    ];
  });
  execFileSync("pnpm", ["exec", "wrangler", "d1", "execute", DATABASE, "--local", "--command", statements.join("; ")], { cwd: ACCOUNTS, stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "1" } });
  return players;
}
