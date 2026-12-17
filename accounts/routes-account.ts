// The account routes: `POST /account/join` confirms the join of the account an identity already had into the signed-in one, and `DELETE /account` deletes everything of the account.
import { limited, signedIn } from "./auth.ts";
import type { Env } from "./env.ts";
import { fail, json, readObject } from "./http.ts";
import { retirePostsOf } from "./table-post.ts";
import { accountRows, providersOf } from "./store-accounts.ts";
import { foldFeats, foldPrinted } from "./store-feats.ts";
import { allMessages, foldPosts, shadowedPosts } from "./store-posts.ts";
import { peekJoin, takeJoin } from "./store-pending.ts";
import { deleteFiles, putSave, readFacts, readFile } from "./store-saves.ts";

const NO_CONTENT = (): Response => new Response(null, { status: 204, headers: { "cache-control": "no-store" } });

/**
 * Joins the account named by a ticket (`POST /session`'s `conflict` answer) into the signed-in account. `keep` says whose online save stays: `mine` (the signed-in account's) or `theirs`
 * (the other account's file replaces it, and the file it replaced is the safety copy). The identity moves; so does any other identity of the other account whose provider the signed-in
 * account lacks. Its feats are folded into this account's (the earlier date of each) and its printed achievements replace this account's when `keep` is `theirs` (the chosen save's set stays), and its Discord posts too, except the ones of an item this account posted as well: those messages are deleted after the response is sent. The other account's sessions, other rows and files are deleted, so a device signed in to it is signed out.
 * The chosen save is made safe before anything of the other account goes, and the ticket is spent only after that: when an upload from another device of this account moves the online
 * save at that moment, the copy is tried again, and if it still cannot be made the answer is a 409 and nothing is deleted or spent, so the player can answer again.
 */
export const join = signedIn(async (call) => {
  const refused = await limited(call, "join");
  if (refused) return refused;
  const { env, session, now } = call;
  const body = await readObject(call.request);
  const ticket = typeof body?.["ticket"] === "string" ? body["ticket"] : "";
  const keep = body?.["keep"];
  if (!ticket || (keep !== "mine" && keep !== "theirs")) return fail(400, "bad_request", "ticket and keep (mine or theirs) are needed");
  const from = await peekJoin(env.DB, ticket, session.accountId, now);
  if (!from) return fail(404, "not_found", "The join ticket is unknown, used or expired: sign in with the provider again");
  if (keep === "theirs" && !(await copyTheirs(env, from, session.accountId, now))) return fail(409, "conflict", "The online save changed while the join was made: answer again");
  // Spending the ticket decides which of two parallel answers deletes the other account; the one that finds it spent changes nothing more.
  if ((await takeJoin(env.DB, ticket, session.accountId, now)) !== from) return fail(404, "not_found", "The join ticket is unknown, used or expired: sign in with the provider again");
  const have = new Set<string>(await providersOf(env.DB, session.accountId));
  const theirs = await env.DB.prepare("SELECT provider, provider_id FROM identities WHERE account_id = ?").bind(from).all<{ provider: string; provider_id: string }>();
  const moves = theirs.results.filter((row) => !have.has(row.provider)).map((row) => env.DB.prepare("UPDATE identities SET account_id = ? WHERE provider = ? AND provider_id = ?").bind(session.accountId, row.provider, row.provider_id));
  // The posts of the other account that this account's post of the same item shadows lose their row below, so their messages are deleted (best effort: the bot may be down).
  const shadowed = await shadowedPosts(env.DB, from, session.accountId);
  await retirePostsOf(env, from).catch(() => undefined);
  // The identities left on the other account (a provider this account has) are deleted with it.
  await env.DB.batch([foldFeats(env.DB, from, session.accountId), ...foldPrinted(env.DB, from, session.accountId, keep), foldPosts(env.DB, from, session.accountId), ...moves, ...accountRows(env.DB, from)]);
  call.after(removeMessages(env, shadowed));
  await deleteFiles(env, from);
  return json({ providers: await providersOf(env.DB, session.accountId), save: await readFacts(env.DB, session.accountId, now) });
});

const COPY_TRIES = 3;

/** Puts the other account's file over the signed-in account's online save, again when another upload moved the row in between. False when it could not be done (or the other account has a file that cannot be read twice). */
async function copyTheirs(env: Env, from: string, into: string, now: number): Promise<boolean> {
  const file = await readFile(env, from, "current", now);
  if (!file) return true;
  for (let attempt = 0; attempt < COPY_TRIES; attempt += 1) {
    const result = await putSave(env, into, file.bytes, { changedAt: file.changedAt, client: file.client, appVersion: file.appVersion }, null, true, now);
    if (result.ok) return true;
    if (result.gone) return false;
  }
  return false;
}

/** Asks the bot to delete messages it posted, once, and says nothing when it cannot: a message left in the server is the lesser harm. It runs after the response (`call.after`), for Discord's rate limits can make it longer than the app waits. It never rejects. */
async function removeMessages(env: Env, messages: { channelId: string; messageId: string }[]): Promise<void> {
  if (messages.length === 0 || !env.BOT) return;
  try {
    await env.BOT.removeMany(messages);
  } catch {
    // The bot's own log has the cause.
  }
}

/**
 * Deletes the account: its sessions, identities, rows and files, and the bot is asked to delete its Discord posts after the response is sent (the message list is read first, for the rows go). The files go before the rows,
 * so no row names a file that outlives it, and once more after, for an upload that was running.
 */
export const deleteAccount = signedIn(async ({ env, session, after }) => {
  const messages = await allMessages(env.DB, session.accountId);
  await retirePostsOf(env, session.accountId).catch(() => undefined);
  await deleteFiles(env, session.accountId);
  await env.DB.batch(accountRows(env.DB, session.accountId));
  await deleteFiles(env, session.accountId);
  after(removeMessages(env, messages));
  return NO_CONTENT();
});
