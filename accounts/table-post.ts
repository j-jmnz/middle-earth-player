// The Discord post of an open public table (docs/architecture.md, Accounts, Public tables). The room server writes a room's row through `RoomDesk`; when the row is a public table that the host chose to announce and it
// waits for a player, the bot posts it in `#tables` with the invite link, and when the table fills, starts or closes the post is deleted. A table is posted once (`rooms.post_state`: 0 not yet, 1 standing, 2 done; 3 and 4 are the game's spectate post, spectate-post.ts), so a
// table that frees a seat again makes no second post. The post holds the scenario, difficulty, the host's display name, whether Spectators is on and the link; the bot words it. No call is made while the bot or its
// channel is not configured, and a failed call is not an error of the row's write: the table is listed either way.
import type { Env } from "./env.ts";
import { inviteLink } from "./invite-link.ts";
import { ROOM_ROW_MS } from "./limits.ts";
import { purgeRooms, type RoomWrite } from "./store-rooms.ts";

interface PostRow {
  post_state: number;
  post_channel_id: string | null;
  post_message_id: string | null;
  host_name: string | null;
}

const read = (env: Env, code: string): Promise<PostRow | null> =>
  env.DB.prepare(
    "SELECT rooms.post_state, rooms.post_channel_id, rooms.post_message_id, profiles.display_name AS host_name FROM rooms LEFT JOIN room_seats ON room_seats.room_code = rooms.code AND room_seats.seat = 0 LEFT JOIN profiles ON profiles.account_id = room_seats.account_id WHERE rooms.code = ?",
  )
    .bind(code)
    .first<PostRow>();

/** `rooms.post_state` of the table post: not yet posted, standing, done. The game's spectate post uses 3 and 4 (spectate-post.ts). */
export const TABLE_NONE = 0;
export const TABLE_STANDING = 1;
export const TABLE_DONE = 2;

/** Moves `post_state` from one of the values to another and says whether this call moved it: two writes at once make one post. */
export async function claimPost(env: Env, code: string, from: number[], to: number): Promise<boolean> {
  const done = await env.DB.prepare(`UPDATE rooms SET post_state = ? WHERE code = ? AND post_state IN (${from.join(", ")})`).bind(to, code).run();
  return done.meta.changes > 0;
}

/** Asks the bot to delete a message and says whether it is gone (or never was): false when the bot or Discord failed, so the caller keeps the post to try again. */
export async function takePost(env: Env, channelId: string | null, messageId: string | null): Promise<boolean> {
  if (channelId === null || messageId === null) return true;
  if (!env.BOT) return false;
  const answer = await env.BOT.remove({ channelId, messageId }).catch(() => null);
  return answer?.ok === true;
}

/** Clears the ids of one message only: a later post of the same row keeps its own. */
export async function clearPost(env: Env, code: string, messageId: string | null): Promise<void> {
  if (messageId !== null) await env.DB.prepare("UPDATE rooms SET post_channel_id = NULL, post_message_id = NULL WHERE code = ? AND post_message_id = ?").bind(code, messageId).run();
}

/** Moves a standing post to its done state and deletes the message. A failed delete gives the claim back with the ids kept, so a later write, the purge or the account's deletion tries again. */
export async function retirePost(env: Env, code: string, standing: number, done: number, channelId: string | null, messageId: string | null): Promise<void> {
  if (!(await claimPost(env, code, [standing], done))) return;
  if (await takePost(env, channelId, messageId)) await clearPost(env, code, messageId);
  else await claimPost(env, code, [done], standing);
}

/** After a row was written: posts the table when it newly waits for a player, and deletes the post when it no longer does. */
export async function syncPost(env: Env, row: RoomWrite): Promise<void> {
  if (!env.BOT || !row.isPublic || !row.announce) return;
  const post = await read(env, row.code);
  if (!post) return;
  if (row.state === "open" && row.hostConnected && post.post_state === TABLE_NONE && post.host_name !== null) {
    if (!(await claimPost(env, row.code, [TABLE_NONE], TABLE_STANDING))) return;
    const answer = await env.BOT.postTable({ scenarioId: row.scenarioId, difficulty: row.difficulty, hostName: post.host_name, spectators: row.options.spectators, link: inviteLink(env.WEB_ORIGIN, row.code) }).catch(() => null);
    if (answer?.ok) {
      // The table may have filled or closed while the post was made (a second write moved the state on with no ids to delete): the post is then deleted at once.
      const kept = await env.DB.prepare("UPDATE rooms SET post_channel_id = ?, post_message_id = ? WHERE code = ? AND post_state = 1").bind(answer.channelId, answer.messageId, row.code).run();
      if (kept.meta.changes === 0) await takePost(env, answer.channelId, answer.messageId);
      return;
    }
    // A bot with no channel is off for good; a failed call tries again at the table's next write.
    await claimPost(env, row.code, [TABLE_STANDING], answer && answer.reason === "not-configured" ? TABLE_DONE : TABLE_NONE);
    return;
  }
  if (row.state !== "open" && post.post_state === TABLE_STANDING) await retirePost(env, row.code, TABLE_STANDING, TABLE_DONE, post.post_channel_id, post.post_message_id);
}

/** Before a room's row is deleted: deletes the table's post, or the game's, if one stands. */
export async function dropPost(env: Env, code: string): Promise<void> {
  const post = await read(env, code);
  if (post?.post_state === TABLE_STANDING || post?.post_state === 3) await takePost(env, post.post_channel_id, post.post_message_id);
}

/** Deletes the standing posts of the rooms a query names (a room row that goes without `dropPost`). */
async function dropStanding(env: Env, query: string, ...binds: (string | number)[]): Promise<void> {
  const standing = await env.DB.prepare(query).bind(...binds).all<{ post_channel_id: string | null; post_message_id: string | null }>();
  for (const post of standing.results) await takePost(env, post.post_channel_id, post.post_message_id);
}

/**
 * Takes down the posts that name an account: the table post of a table it hosts and the game's post of any table it holds a seat in (the account is deleted, or a moderator reset its name). The tables stay, so each post
 * is moved to its done state; a post that cannot be deleted keeps its ids and state for the next try.
 */
export async function retirePostsOf(env: Env, accountId: string): Promise<void> {
  const hosted = await env.DB.prepare("SELECT rooms.code AS code, post_channel_id, post_message_id FROM rooms JOIN room_seats ON room_seats.room_code = rooms.code AND room_seats.seat = 0 WHERE rooms.post_state = 1 AND room_seats.account_id = ?").bind(accountId).all<RetiredRow>();
  for (const post of hosted.results) await retirePost(env, post.code, TABLE_STANDING, TABLE_DONE, post.post_channel_id, post.post_message_id);
  const played = await env.DB.prepare("SELECT rooms.code AS code, post_channel_id, post_message_id FROM rooms WHERE post_state = 3 AND EXISTS (SELECT 1 FROM room_seats WHERE room_code = rooms.code AND account_id = ?)").bind(accountId).all<RetiredRow>();
  for (const post of played.results) await retirePost(env, post.code, 3, 4, post.post_channel_id, post.post_message_id);
}

interface RetiredRow {
  code: string;
  post_channel_id: string | null;
  post_message_id: string | null;
}

/** The daily purge's: deletes the posts of the rooms whose rows `purgeRooms` removes, then removes them. */
export async function purgeRoomsWithPosts(env: Env, now: number): Promise<void> {
  await dropStanding(env, "SELECT post_channel_id, post_message_id FROM rooms WHERE post_state IN (1, 3) AND updated_at <= ?", now - ROOM_ROW_MS).catch(() => undefined);
  await purgeRooms(env.DB, now);
}
