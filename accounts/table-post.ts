// The Discord post of a public table (docs/architecture.md, Accounts, Public tables). The room server writes a room's row through `RoomDesk`; when the row is a public table that the host chose to announce and it
// waits for a player, the bot posts it in `#tables` with the invite link. The post is never deleted for a table (user instruction, 2026-12-16): the bot edits it to the table's last state (full, started, over, closed;
// an open table that frees its seat is edited back to open) and its Join button goes when the seat cannot be taken. A table is posted once (`rooms.post_state`: 0 not yet, 1 the post may change, 2 its last state is
// written; `post_view` is the state it shows), so a table that frees a seat again makes no second post. The game's post for watchers is the same machine on its own columns (spectate-post.ts, `SLOTS`). A post's ids
// stay in the row while the row stays, so the account's deletion can still take down a post that carries its display name (PRIVACY.md); that deletion (`retirePostsOf`) is the one delete of a table's post, and a post just made for a row that is already gone (the account's deletion took it) is deleted too (`settleStray`). No call is made
// while the bot or its channel is not configured, and a failed call is not an error of the row's write: the table is listed either way.
import type { BotEditOutcome, BotTable, BotTableState, Env } from "./env.ts";
import { inviteLink } from "./invite-link.ts";
import { ROOM_ROW_MS } from "./limits.ts";
import { purgeRooms } from "./store-rooms.ts";
import { tellOpened } from "./table-tell.ts";

/** `post_state` / `spectate_state`: not yet posted, the post may change, its last state is written. */
export const POST_NONE = 0;
export const POST_STANDING = 1;
export const POST_DONE = 2;

/** The columns of one post of a table: the table's own, and the game's for watchers. */
export interface Slot {
  state: string;
  channel: string;
  message: string;
  view: string;
}
export const TABLE_SLOT: Slot = { state: "post_state", channel: "post_channel_id", message: "post_message_id", view: "post_view" };
export const SPECTATE_SLOT: Slot = { state: "spectate_state", channel: "spectate_channel_id", message: "spectate_message_id", view: "spectate_view" };

/** The table as D1 holds it now, not as the write that started this work saw it: writes run their posts side by side, so an older write's decision would be stale. */
export interface RoomPost {
  code: string;
  state: string;
  is_public: number;
  announce: number;
  host_connected: number;
  spectators: number;
  scenario_id: string;
  difficulty: string | null;
  starting_resources: number | null;
  host_name: string | null;
  guest_name: string | null;
  post_state: number;
  post_channel_id: string | null;
  post_message_id: string | null;
  post_view: string | null;
  spectate_state: number;
  spectate_channel_id: string | null;
  spectate_message_id: string | null;
  spectate_view: string | null;
}

export const readPost = (env: Env, code: string): Promise<RoomPost | null> =>
  env.DB.prepare(
    "SELECT rooms.code, rooms.state, rooms.is_public, rooms.announce, rooms.host_connected, rooms.spectators, rooms.scenario_id, rooms.difficulty, rooms.starting_resources, rooms.post_state, rooms.post_channel_id, rooms.post_message_id, rooms.post_view, rooms.spectate_state, rooms.spectate_channel_id, rooms.spectate_message_id, rooms.spectate_view, host.display_name AS host_name, guest.display_name AS guest_name FROM rooms LEFT JOIN room_seats AS host_seat ON host_seat.room_code = rooms.code AND host_seat.seat = 0 LEFT JOIN profiles AS host ON host.account_id = host_seat.account_id LEFT JOIN room_seats AS guest_seat ON guest_seat.room_code = rooms.code AND guest_seat.seat = 1 LEFT JOIN profiles AS guest ON guest.account_id = guest_seat.account_id WHERE rooms.code = ?",
  )
    .bind(code)
    .first<RoomPost>();

/** The ids and state of one post in a room's read. */
export function slotOf(room: RoomPost, slot: Slot): { state: number; channelId: string | null; messageId: string | null; view: string | null } {
  const columns = room as unknown as Record<string, number | string | null>;
  return { state: Number(columns[slot.state]), channelId: columns[slot.channel] as string | null, messageId: columns[slot.message] as string | null, view: columns[slot.view] as string | null };
}

/** Moves a slot's state from one of the values to another and says whether this call moved it: two writes at once make one post. */
export async function claimSlot(env: Env, code: string, slot: Slot, from: number[], to: number): Promise<boolean> {
  const done = await env.DB.prepare(`UPDATE rooms SET ${slot.state} = ? WHERE code = ? AND ${slot.state} IN (${from.join(", ")})`).bind(to, code).run();
  return done.meta.changes > 0;
}

/** Drops the ids of a post and marks its last state written: the message is deleted or is gone, so no edit follows. */
export async function closeSlot(env: Env, code: string, slot: Slot, messageId: string | null): Promise<void> {
  await env.DB.prepare(`UPDATE rooms SET ${slot.state} = ${POST_DONE}, ${slot.channel} = NULL, ${slot.message} = NULL WHERE code = ? AND ${slot.message} IS ?`).bind(code, messageId).run();
}

/** Asks the bot to delete a message and says whether it is gone (or never was). Only the account's deletion and a moderator's name reset call it. */
export async function takePost(env: Env, channelId: string | null, messageId: string | null): Promise<boolean> {
  if (channelId === null || messageId === null) return true;
  if (!env.BOT) return false;
  const answer = await env.BOT.remove({ channelId, messageId }).catch(() => null);
  return answer?.ok === true;
}

/**
 * A post that was made for a row with no standing post any more. When the row is gone (the account was deleted, or the room's row ran out), the post cannot be found again and may carry a deleted account's display name: it is
 * deleted, the one permitted delete next to `retirePostsOf`. When the row stays (a second write ended the post), `edit` says how it ended. Nothing tracks the message either way.
 */
export async function settleStray(env: Env, code: string, post: { channelId: string; messageId: string }, edit: () => Promise<unknown>): Promise<void> {
  const row = await env.DB.prepare("SELECT 1 AS present FROM rooms WHERE code = ?").bind(code).first<{ present: number }>();
  if (row) await edit().catch(() => undefined);
  else await takePost(env, post.channelId, post.messageId);
}

/** Edits a standing post from one view to another and keeps the row in step. The view moves first (two writes at once make one edit); a failed edit gives it back, so the next write tries again. A message Discord no longer has is logged and the post is done. */
export async function showView(env: Env, code: string, slot: Slot, post: { channelId: string; messageId: string }, from: string | null, to: string, final: boolean, send: () => Promise<BotEditOutcome>): Promise<void> {
  const moved = await env.DB.prepare(`UPDATE rooms SET ${slot.view} = ? WHERE code = ? AND ${slot.state} = ${POST_STANDING} AND ${slot.view} IS ?`).bind(to, code, from).run();
  if (moved.meta.changes === 0) return;
  const answer = await send().catch(() => null);
  if (answer?.ok) {
    if (final) await env.DB.prepare(`UPDATE rooms SET ${slot.state} = ${POST_DONE} WHERE code = ? AND ${slot.state} = ${POST_STANDING}`).bind(code).run();
    return;
  }
  if (answer && (answer.reason === "gone" || answer.reason === "unknown-id")) {
    console.error(`The post of table ${code.slice(0, 8)} cannot be edited (${answer.reason}): ${answer.message}`);
    await closeSlot(env, code, slot, post.messageId);
    return;
  }
  await env.DB.prepare(`UPDATE rooms SET ${slot.view} = ? WHERE code = ? AND ${slot.view} = ?`).bind(from, code, to).run();
}

export const TABLE_FINAL = ["over", "closed"];

/** The state a table post shows for a table as D1 holds it now: its last one when the row is closed, the table's own otherwise. */
export function tableView(room: RoomPost, announced: boolean, shown: string | null): string {
  if (!announced) return "closed";
  if (room.state === "closed") return shown === "started" ? "over" : "closed";
  if (room.state === "playing") return "started";
  return room.state === "full" ? "full" : "open";
}

/** The house rule number of a table for a bot call: a field only for a table that deals one, so a table as printed sends the call it always sent. */
export const resourcesOf = (room: Pick<RoomPost, "starting_resources">): { startingResources?: number } => (room.starting_resources === null ? {} : { startingResources: room.starting_resources });

/** What the bot needs to edit or post a table: null while the host's name is not known. */
export function tableInput(env: Env, room: RoomPost): BotTable | null {
  if (room.host_name === null) return null;
  return { scenarioId: room.scenario_id, difficulty: room.difficulty, ...resourcesOf(room), hostName: room.host_name, spectators: room.spectators === 1, link: inviteLink(env.WEB_ORIGIN, room.code) };
}

/**
 * Brings the table's post to the table as D1 holds it now: posts a table that newly waits for a player, and edits a post that stands to the state the table is in. A state that cannot come after another (a game
 * started, then the seat frees) is not written. Run after each write and after a post was made (the table may have changed while the bot answered).
 */
export async function reconcileTable(env: Env, code: string): Promise<void> {
  if (!env.BOT) return;
  const room = await readPost(env, code);
  if (!room) return;
  const announced = room.is_public === 1 && room.announce === 1;
  const post = slotOf(room, TABLE_SLOT);
  const input = tableInput(env, room);
  if (post.state === POST_NONE) {
    if (!announced || room.state !== "open" || room.host_connected !== 1 || !input) return;
    if (!(await claimSlot(env, code, TABLE_SLOT, [POST_NONE], POST_STANDING))) return;
    await env.DB.prepare("UPDATE rooms SET post_view = 'open' WHERE code = ? AND post_state = 1").bind(code).run();
    const answer = await env.BOT.postTable(input).catch(() => null);
    if (answer?.ok) {
      const kept = await env.DB.prepare("UPDATE rooms SET post_channel_id = ?, post_message_id = ? WHERE code = ? AND post_state = 1").bind(answer.channelId, answer.messageId, code).run();
      // The post was made for a table that has no standing post any more: with the row there it is edited to a closed table at once, with the row gone it is deleted (`settleStray`); it is never tracked.
      if (kept.meta.changes === 0) await settleStray(env, code, answer, () => env.BOT!.editTable({ channelId: answer.channelId, messageId: answer.messageId, state: "closed", table: input }));
      else await reconcileTable(env, code);
      // The table was posted once: the players who asked to be told get their one message now (table-tell.ts).
      // A table that filled or closed while the post was made is not told about.
      if ((await readPost(env, code))?.post_view === "open") await tellOpened(env, { code, scenarioId: room.scenario_id, difficulty: room.difficulty, ...resourcesOf(room), hostName: input.hostName }, Date.now());
      return;
    }
    // A bot with no channel is off for good; a failed call tries again at the table's next write.
    await env.DB.prepare("UPDATE rooms SET post_state = ?, post_view = NULL WHERE code = ? AND post_state = 1").bind(answer && answer.reason === "not-configured" ? POST_DONE : POST_NONE, code).run();
    return;
  }
  if (post.state !== POST_STANDING || post.channelId === null || post.messageId === null || !input || post.view === null) return;
  const to = tableView(room, announced, post.view);
  if (to === post.view || (post.view === "started" && (to === "open" || to === "full"))) return;
  const target = { channelId: post.channelId, messageId: post.messageId };
  await showView(env, code, TABLE_SLOT, target, post.view, to, TABLE_FINAL.includes(to), () => env.BOT!.editTable({ ...target, state: to as BotTableState, table: input }));
}

/** The last edit of a post whose room row goes now (the room is closed for good, or its row ran out): the table's post and the game's say how the table ended. Best effort; the ids go with the row. */
export async function finishPosts(env: Env, code: string): Promise<void> {
  if (!env.BOT) return;
  const room = await readPost(env, code);
  if (!room) return;
  const post = slotOf(room, TABLE_SLOT);
  const input = tableInput(env, room);
  if (post.state === POST_STANDING && post.channelId && post.messageId && input) {
    const state = post.view === "started" ? "over" : "closed";
    await env.BOT.editTable({ channelId: post.channelId, messageId: post.messageId, state, table: input }).catch(() => undefined);
  }
  const game = slotOf(room, SPECTATE_SLOT);
  const names = room.host_name && room.guest_name ? ([room.host_name, room.guest_name] as [string, string]) : null;
  if (game.state === POST_STANDING && game.channelId && game.messageId && names) {
    await env.BOT.editSpectate({ channelId: game.channelId, messageId: game.messageId, state: "over", game: { scenarioId: room.scenario_id, difficulty: room.difficulty, ...resourcesOf(room), names, link: inviteLink(env.WEB_ORIGIN, room.code) } }).catch(() => undefined);
  }
}

/** Before a room's row is deleted: edits the table's post, and the game's, to their last state. */
export async function dropPost(env: Env, code: string): Promise<void> {
  await finishPosts(env, code);
}

interface RetiredRow {
  code: string;
  post_channel_id: string | null;
  post_message_id: string | null;
}

/**
 * Takes down the posts that name an account: the table post of a table it hosts and the game's post of any table it holds a seat in (the account is deleted, or a moderator reset its name). This is the one delete of a
 * table's post. The tables stay, so each post is moved to its done state with its ids dropped; a post that cannot be deleted keeps its ids and state for the next try. A post whose table row is gone cannot be found.
 */
export async function retirePostsOf(env: Env, accountId: string): Promise<void> {
  const hosted = await env.DB.prepare("SELECT rooms.code AS code, post_channel_id, post_message_id FROM rooms JOIN room_seats ON room_seats.room_code = rooms.code AND room_seats.seat = 0 WHERE rooms.post_message_id IS NOT NULL AND room_seats.account_id = ?").bind(accountId).all<RetiredRow>();
  for (const post of hosted.results) if (await takePost(env, post.post_channel_id, post.post_message_id)) await closeSlot(env, post.code, TABLE_SLOT, post.post_message_id);
  const played = await env.DB.prepare("SELECT rooms.code AS code, spectate_channel_id AS post_channel_id, spectate_message_id AS post_message_id FROM rooms WHERE spectate_message_id IS NOT NULL AND EXISTS (SELECT 1 FROM room_seats WHERE room_code = rooms.code AND account_id = ?)").bind(accountId).all<RetiredRow>();
  for (const post of played.results) if (await takePost(env, post.post_channel_id, post.post_message_id)) await closeSlot(env, post.code, SPECTATE_SLOT, post.post_message_id);
}

/** The daily purge's: the last edit of the posts of the rooms whose rows `purgeRooms` removes, then removes them. */
export async function purgeRoomsWithPosts(env: Env, now: number): Promise<void> {
  const stale = await env.DB.prepare("SELECT code FROM rooms WHERE (post_state = 1 OR spectate_state = 1) AND updated_at <= ?").bind(now - ROOM_ROW_MS).all<{ code: string }>().catch(() => null);
  for (const room of stale?.results ?? []) await finishPosts(env, room.code).catch(() => undefined);
  await purgeRooms(env.DB, now);
}
