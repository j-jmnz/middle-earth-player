// Tell me on Discord when a public table opens (docs/architecture.md, Accounts, Tell me on Discord): when the bot posts a public table (table-post.ts, once for a table) the players who turned the switch on get one direct
// message each. The recipients come from `recipientsFor` (at most `TELL_CAP`, the player told least recently first); each is claimed before the bot is asked (`claimTell`: the day's limit and one message for a table), and
// a failure for one player never stops the others. A table the host did not announce, a private table and a table with no host name tell no one.
import type { Env } from "./env.ts";
import { inviteLink } from "./invite-link.ts";
import { claimTell, recipientsFor, releaseTell } from "./store-tell.ts";

/** What the message needs of the table: its code, scenario, difficulty, the host's account and display name. */
export interface OpenedTable {
  code: string;
  scenarioId: string;
  difficulty: string | null;
  /** The house rule number of the table, for a table that deals one. */
  startingResources?: number;
  hostName: string;
}

/** Tells the players who asked. Never rejects: the table's post does not wait on it. Returns how many messages the bot sent. */
export async function tellOpened(env: Env, table: OpenedTable, now: number): Promise<number> {
  if (!env.BOT) return 0;
  const bot = env.BOT;
  let sent = 0;
  try {
    const host = await env.DB.prepare("SELECT account_id FROM room_seats WHERE room_code = ? AND seat = 0").bind(table.code).first<{ account_id: string }>();
    if (!host) return 0;
    for (const recipient of await recipientsFor(env.DB, host.account_id, now)) {
      try {
        if (!(await claimTell(env.DB, recipient.accountId, table.code, now))) continue;
        const answer = await bot.tellOpen({ discordId: recipient.discordId, scenarioId: table.scenarioId, difficulty: table.difficulty, ...(table.startingResources === undefined ? {} : { startingResources: table.startingResources }), hostName: table.hostName, link: inviteLink(env.WEB_ORIGIN, table.code) }).catch(() => null);
        if (answer?.ok) sent += 1;
        // A player whose Discord takes no message keeps the claim, so the same player is not the first of every opening; a bot or Discord that failed gives it back.
        else if (answer?.reason !== "dms-closed") await releaseTell(env.DB, recipient.accountId, table.code);
      } catch (error) {
        console.error("Telling a player about an opened table failed", error);
      }
    }
  } catch (error) {
    console.error("Telling the players about an opened table failed", error);
  }
  return sent;
}
