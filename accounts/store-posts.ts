// The account's live posts in the Discord server (migrations/0006_feat_posts.sql): one row for each feat or printed achievement, where the bot's message is. A second post of the same item replaces
// the row's message (a compare-and-set, `putPost`); the account's deletion removes the rows (store-accounts.ts, `accountRows`).
import type { D1Db, D1Statement } from "./env.ts";

export interface PostRow {
  /** The feat's id or the printed achievement's id. */
  id: string;
  channelId: string;
  messageId: string;
  postedAt: number;
}

type Raw = { item_id: string; channel_id: string; message_id: string; posted_at: number };
const rowOf = (raw: Raw): PostRow => ({ id: raw.item_id, channelId: raw.channel_id, messageId: raw.message_id, postedAt: raw.posted_at });

export async function getPost(db: D1Db, accountId: string, itemId: string): Promise<PostRow | null> {
  const raw = await db.prepare("SELECT item_id, channel_id, message_id, posted_at FROM feat_posts WHERE account_id = ? AND item_id = ?").bind(accountId, itemId).first<Raw>();
  return raw ? rowOf(raw) : null;
}

/** Every live post of the account, the earliest first. */
export async function listPosts(db: D1Db, accountId: string): Promise<PostRow[]> {
  const rows = await db.prepare("SELECT item_id, channel_id, message_id, posted_at FROM feat_posts WHERE account_id = ? ORDER BY posted_at, item_id").bind(accountId).all<Raw>();
  return rows.results.map(rowOf);
}

/** Where a live post is. */
export type Place = { channelId: string; messageId: string };

/**
 * Records the post if the account's row of the item still is `expected` (null: there is none yet): a compare-and-set, so of two requests that both read the same row and both made a message only one
 * writes, and the other's message is the orphan its caller removes. The insert selects from `accounts`, so an account deleted meanwhile takes no row. False when nothing was written.
 */
export async function putPost(db: D1Db, accountId: string, post: PostRow, expected: Place | null): Promise<boolean> {
  const result = expected
    ? await db
        .prepare("UPDATE feat_posts SET channel_id = ?, message_id = ?, posted_at = ? WHERE account_id = ? AND item_id = ? AND channel_id = ? AND message_id = ?")
        .bind(post.channelId, post.messageId, post.postedAt, accountId, post.id, expected.channelId, expected.messageId)
        .run()
    : await db
        .prepare("INSERT INTO feat_posts (account_id, item_id, channel_id, message_id, posted_at) SELECT id, ?, ?, ?, ? FROM accounts WHERE id = ? ON CONFLICT (account_id, item_id) DO NOTHING")
        .bind(post.id, post.channelId, post.messageId, post.postedAt, accountId)
        .run();
  return result.meta.changes > 0;
}

/** Whether the account still exists. */
export async function accountExists(db: D1Db, accountId: string): Promise<boolean> {
  return (await db.prepare("SELECT 1 AS one FROM accounts WHERE id = ?").bind(accountId).first<{ one: number }>()) !== null;
}

export async function deletePost(db: D1Db, accountId: string, itemId: string): Promise<void> {
  await db.prepare("DELETE FROM feat_posts WHERE account_id = ? AND item_id = ?").bind(accountId, itemId).run();
}

/** The posts of `from` whose item `into` has posted too: when `from` is joined into `into` the post of `into` stays, so these messages would have no row to remove them. */
export async function shadowedPosts(db: D1Db, from: string, into: string): Promise<{ channelId: string; messageId: string }[]> {
  const rows = await db
    .prepare("SELECT p.channel_id, p.message_id FROM feat_posts p WHERE p.account_id = ? AND EXISTS (SELECT 1 FROM feat_posts q WHERE q.account_id = ? AND q.item_id = p.item_id)")
    .bind(from, into)
    .all<{ channel_id: string; message_id: string }>();
  return rows.results.map((row) => ({ channelId: row.channel_id, messageId: row.message_id }));
}

/** The statement that moves the posts of an account that is about to be joined into another to it; an item the other already posted keeps the other's row. */
export function foldPosts(db: D1Db, from: string, into: string): D1Statement {
  return db
    .prepare("INSERT OR IGNORE INTO feat_posts (account_id, item_id, channel_id, message_id, posted_at) SELECT ?, item_id, channel_id, message_id, posted_at FROM feat_posts WHERE account_id = ?")
    .bind(into, from);
}

/** Every message the account has posted: what the account's deletion asks the bot to delete. */
export async function allMessages(db: D1Db, accountId: string): Promise<{ channelId: string; messageId: string }[]> {
  return (await listPosts(db, accountId)).map((post) => ({ channelId: post.channelId, messageId: post.messageId }));
}
