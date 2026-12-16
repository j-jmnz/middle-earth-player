// The Discord post of a game that spectators can watch (docs/architecture.md, Accounts, Public tables). When the game of a public table starts (the row's state is `playing`), the table has Spectators on and the host
// chose Announce on Discord, the bot posts it in the spectate channel with the two players' display names and the table's link; the post is deleted when the game ends or the table closes. It shares `rooms.post_state`
// and the post's id columns with the table's own post (table-post.ts): 3 is a post that stands and 4 is a post that was removed, so a game is posted once and a retry or a reconnect posts nothing twice. A table
// is in `playing` only once, and Play again makes a new table with its own row. No call is made while the bot or its channel is not configured, and a failed call is not an error of the row's write.
import type { Env } from "./env.ts";
import { inviteLink } from "./invite-link.ts";
import type { RoomWrite } from "./store-rooms.ts";

/** `rooms.post_state` of a spectate post that stands, and of one that was removed (0, 1 and 2 are the table post's). */
export const SPECTATE_STANDING = 3;
export const SPECTATE_DONE = 4;

interface Standing {
  post_state: number;
  post_channel_id: string | null;
  post_message_id: string | null;
}

const standing = (env: Env, code: string): Promise<Standing | null> => env.DB.prepare("SELECT post_state, post_channel_id, post_message_id FROM rooms WHERE code = ?").bind(code).first<Standing>();

/** The names of the two seats, the host's first, or null while a seat has no name. */
async function namesOf(env: Env, code: string): Promise<[string, string] | null> {
  const seats = await env.DB.prepare("SELECT profiles.display_name AS name FROM room_seats LEFT JOIN profiles ON profiles.account_id = room_seats.account_id WHERE room_seats.room_code = ? ORDER BY room_seats.seat").bind(code).all<{ name: string | null }>();
  const [host, guest] = seats.results;
  return host?.name && guest?.name && seats.results.length === 2 ? [host.name, guest.name] : null;
}

/** Moves `post_state` from one of the values to another and says whether this call moved it: two writes at once make one post. */
async function claim(env: Env, code: string, from: number[], to: number): Promise<boolean> {
  const done = await env.DB.prepare(`UPDATE rooms SET post_state = ? WHERE code = ? AND post_state IN (${from.join(", ")})`).bind(to, code).run();
  return done.meta.changes > 0;
}

async function take(env: Env, channelId: string | null, messageId: string | null): Promise<void> {
  if (!env.BOT || channelId === null || messageId === null) return;
  await env.BOT.remove({ channelId, messageId }).catch(() => undefined);
}

/** After a row was written: posts the game when it starts, and deletes the post when the table is no longer in play. */
export async function syncSpectate(env: Env, row: RoomWrite): Promise<void> {
  if (!env.BOT || !row.isPublic || !row.announce) return;
  const post = await standing(env, row.code);
  if (!post) return;
  if (row.state === "playing" && row.options.spectators && (post.post_state === 0 || post.post_state === 2)) {
    const names = await namesOf(env, row.code);
    if (!names || !(await claim(env, row.code, [0, 2], SPECTATE_STANDING))) return;
    const answer = await env.BOT.postSpectate({ scenarioId: row.scenarioId, difficulty: row.difficulty, names, link: inviteLink(env.WEB_ORIGIN, row.code) }).catch(() => null);
    if (answer?.ok) {
      // The table may have closed while the post was made (a second write moved the state on with no ids to delete): the post is then deleted at once.
      const kept = await env.DB.prepare("UPDATE rooms SET post_channel_id = ?, post_message_id = ? WHERE code = ? AND post_state = ?").bind(answer.channelId, answer.messageId, row.code, SPECTATE_STANDING).run();
      if (kept.meta.changes === 0) await take(env, answer.channelId, answer.messageId);
      return;
    }
    // A bot with no channel is off for good; a failed call tries again at the table's next write.
    await claim(env, row.code, [SPECTATE_STANDING], answer && answer.reason === "not-configured" ? SPECTATE_DONE : 2);
    return;
  }
  if (row.state !== "playing" && post.post_state === SPECTATE_STANDING && (await claim(env, row.code, [SPECTATE_STANDING], SPECTATE_DONE))) {
    await take(env, post.post_channel_id, post.post_message_id);
    await env.DB.prepare("UPDATE rooms SET post_channel_id = NULL, post_message_id = NULL WHERE code = ?").bind(row.code).run();
  }
}
