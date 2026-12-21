// The Discord post of a game that spectators can watch (docs/architecture.md, Accounts, Public tables). When the game of a public table starts (the row's state is `playing`), the table has Spectators on and the host
// chose Announce on Discord, the bot posts it in the spectate channel with the two players' display names and the table's link and a Watch button. The post is never deleted for a game (user instruction, 2026-12-16):
// when watching ends (the game ends, the table closes, or the table stops being public with Spectators and Announce on) the bot edits it to "The game is over." or "This table is closed." and the Watch button goes.
// It has its own columns (`spectate_state`: 0 not yet, 1 the post may change, 2 its last state is written; `spectate_view`: playing, over or closed), for it stands beside the table's own post (table-post.ts), so a game
// is posted once and a retry or a reconnect posts nothing twice. A table is in `playing` only once, and Play again makes a new table with its own row. No call is made while the bot or its channel is not configured,
// and a failed call is not an error of the row's write.
import type { BotSpectate, BotSpectateState, Env } from "./env.ts";
import { inviteLink } from "./invite-link.ts";
import type { RoomWrite } from "./store-rooms.ts";
import { POST_DONE, resourcesOf, POST_NONE, POST_STANDING, claimSlot, readPost, reconcileTable, settleStray, showView, slotOf, SPECTATE_SLOT, type RoomPost } from "./table-post.ts";

/** The names of the two seats, the host's first, or null while a seat has no name. */
const namesOf = (room: RoomPost): [string, string] | null => (room.host_name && room.guest_name ? [room.host_name, room.guest_name] : null);

const gameOf = (env: Env, room: RoomPost, names: [string, string]): BotSpectate => ({ scenarioId: room.scenario_id, difficulty: room.difficulty, ...resourcesOf(room), names, link: inviteLink(env.WEB_ORIGIN, room.code) });

/** After a row was written: the table post's work goes first (a game that starts edits it), then the game's post is posted or edited. */
export async function syncPosts(env: Env, row: RoomWrite): Promise<void> {
  await reconcileTable(env, row.code).catch(() => undefined);
  await syncSpectate(env, row);
}

/** Brings the game's post to the table as D1 holds it now (the write that started this work may be stale: writes run their posts side by side). */
export async function syncSpectate(env: Env, row: RoomWrite): Promise<void> {
  if (!env.BOT) return;
  const room = await readPost(env, row.code);
  if (!room) return;
  const post = slotOf(room, SPECTATE_SLOT);
  // Watching: a public table with Announce on, the game on and Spectators on. A post that stands when this stops is edited to its end and is not made again.
  const watching = room.is_public === 1 && room.announce === 1 && room.state === "playing" && room.spectators === 1;
  const names = namesOf(room);
  if (post.state === POST_NONE) {
    if (!watching || !names || !(await claimSlot(env, row.code, SPECTATE_SLOT, [POST_NONE], POST_STANDING))) return;
    await env.DB.prepare("UPDATE rooms SET spectate_view = 'playing' WHERE code = ? AND spectate_state = 1").bind(row.code).run();
    const game = gameOf(env, room, names);
    const answer = await env.BOT.postSpectate(game).catch(() => null);
    if (answer?.ok) {
      const kept = await env.DB.prepare("UPDATE rooms SET spectate_channel_id = ?, spectate_message_id = ? WHERE code = ? AND spectate_state = 1").bind(answer.channelId, answer.messageId, row.code).run();
      // The post was made for a game that has no standing post any more: with the row there it is edited to its end at once, with the row gone it is deleted (`settleStray`); it is never tracked.
      if (kept.meta.changes === 0) await settleStray(env, row.code, answer, () => env.BOT!.editSpectate({ channelId: answer.channelId, messageId: answer.messageId, state: "closed", game }));
      else await syncSpectate(env, row);
      return;
    }
    // A bot with no channel is off for good; a failed call tries again at the table's next write.
    await env.DB.prepare("UPDATE rooms SET spectate_state = ?, spectate_view = NULL WHERE code = ? AND spectate_state = 1").bind(answer && answer.reason === "not-configured" ? POST_DONE : POST_NONE, row.code).run();
    return;
  }
  if (post.state !== POST_STANDING || post.channelId === null || post.messageId === null || !names || watching) return;
  const to: BotSpectateState = room.state === "closed" ? "over" : "closed";
  if (post.view === to) return;
  const target = { channelId: post.channelId, messageId: post.messageId };
  await showView(env, row.code, SPECTATE_SLOT, target, post.view, to, true, () => env.BOT!.editSpectate({ ...target, state: to, game: gameOf(env, room, names) }));
}
