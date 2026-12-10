// Posts a player's feat to `#feats` and takes it back (docs/discord-issues.md, Feats). The account server asks through the Worker's RPC entrypoint (rpc.ts) with ids only: this file checks that the player
// is a member of the server, makes the card from its own lists and assets, and posts it as the bot with every mention turned off. The bot token never leaves this Worker.
import { DiscordError, type Env } from "./env.ts";
import { renderCard, type CardAssets } from "./card-render.ts";
import { CARD_FILE, contentOf, embedOf, fieldsOf, type PostRequest } from "./feat-card.ts";

const DISCORD_API = "https://discord.com/api/v10";
// Discord asks every bot for a User-Agent that names it (https://docs.discord.com/developers/reference).
const USER_AGENT = "DiscordBot (https://ringsplayer.app, 1.0)";
// The longest the bot waits on a rate limit that answered 429 before it gives up with the refusal.
const MAX_WAIT_MS = 5000;

/** Where a live post is: the account server keeps it for the replace and the remove. */
export type Existing = { channelId: string; messageId: string };
export type PostInput = { discordId: string; request: PostRequest; existing: Existing | null };

export type Refusal = "not-member" | "channel-unset" | "unknown-id" | "unavailable";
export type PostOutcome = { ok: true; replaced: boolean; channelId: string; messageId: string } | { ok: false; reason: Refusal; message: string };
export type RemoveOutcome = { ok: true } | { ok: false; message: string };

type Member = { nick?: string | null; user?: { username?: string; global_name?: string | null } };

async function send(env: Env, method: string, route: string, body?: BodyInit, headers: Record<string, string> = {}): Promise<Response> {
  for (let attempt = 0; ; attempt += 1) {
    const response = await fetch(`${DISCORD_API}${route}`, { method, headers: { authorization: `Bot ${env.DISCORD_BOT_TOKEN}`, "user-agent": USER_AGENT, ...headers }, body });
    if (response.status !== 429 || attempt > 0) return response;
    // One retry, after the wait Discord names, when that wait is short.
    const wait = Number(response.headers.get("retry-after") ?? "") * 1000;
    if (!Number.isFinite(wait) || wait > MAX_WAIT_MS) return response;
    await new Promise((resolve) => setTimeout(resolve, wait));
  }
}

async function check(response: Response, what: string): Promise<Response> {
  if (!response.ok) throw new DiscordError(response.status, `Discord ${what} answered ${response.status}: ${await response.text()}`);
  return response;
}

/** The member of the server, or null when the player is not one (404, Unknown Member). It needs no privileged intent. */
async function memberOf(env: Env, discordId: string): Promise<Member | null> {
  const response = await send(env, "GET", `/guilds/${env.GUILD_ID}/members/${discordId}`);
  if (response.status === 404) return null;
  return (await (await check(response, "the member lookup")).json()) as Member;
}

const nameOf = (member: Member): string => member.nick ?? member.user?.global_name ?? member.user?.username ?? "";

// The message: its text, one embed and the card as the one file. Every mention type is turned off, so the player's name pings no one.
function form(content: string, embed: unknown, png: Uint8Array): FormData {
  const data = new FormData();
  data.set("payload_json", JSON.stringify({ content, embeds: [embed], allowed_mentions: { parse: [] }, attachments: [{ id: 0, filename: CARD_FILE }] }));
  data.set("files[0]", new Blob([png as Uint8Array<ArrayBuffer>], { type: "image/png" }), CARD_FILE);
  return data;
}

/**
 * Posts the card, or replaces the player's earlier post of the same feat. A replace edits the message in place with the new card (the post keeps its place and sends no second notification); when that
 * message is gone (a moderator deleted it) or the channel is not the current one, the earlier post is deleted if it still is, and a new one is made.
 */
export async function postFeat(env: Env, input: PostInput, assets: () => Promise<CardAssets>): Promise<PostOutcome> {
  const channel = env.FEATS_CHANNEL_ID;
  if (!channel || !env.GUILD_ID) return { ok: false, reason: "channel-unset", message: "The bot has no #feats channel set" };
  const fields = fieldsOf(input.request);
  if (!fields) return { ok: false, reason: "unknown-id", message: "The feat, scenario or hero is not one the bot knows" };
  try {
    const member = await memberOf(env, input.discordId);
    if (!member) return { ok: false, reason: "not-member", message: "The Discord account is not a member of the server" };
    const png = await renderCard(fields, "dark", "post", await assets());
    const body = () => form(contentOf(fields, nameOf(member)), embedOf(fields), png);
    const old = input.existing;
    if (old && old.channelId === channel) {
      const edited = await send(env, "PATCH", `/channels/${old.channelId}/messages/${old.messageId}`, body());
      if (edited.ok) return { ok: true, replaced: true, channelId: old.channelId, messageId: old.messageId };
      if (edited.status !== 404) await check(edited, "the edit of the post");
    } else if (old) {
      await deleteMessage(env, old).catch(() => undefined);
    }
    const created = (await (await check(await send(env, "POST", `/channels/${channel}/messages`, body()), "the post")).json()) as { id: string };
    return { ok: true, replaced: false, channelId: channel, messageId: created.id };
  } catch (error) {
    console.error("Posting the feat failed", error);
    return { ok: false, reason: "unavailable", message: error instanceof Error ? error.message : "The post failed" };
  }
}

async function deleteMessage(env: Env, post: Existing): Promise<void> {
  const response = await send(env, "DELETE", `/channels/${post.channelId}/messages/${post.messageId}`);
  // A message that is already gone is what the caller wants.
  if (response.status !== 404) await check(response, "the delete of the post");
}

/** Deletes a post. Succeeds when it is gone, whether this call or someone else deleted it. */
export async function removePost(env: Env, post: Existing): Promise<RemoveOutcome> {
  try {
    await deleteMessage(env, post);
    return { ok: true };
  } catch (error) {
    console.error("Deleting the feat post failed", error);
    return { ok: false, message: error instanceof Error ? error.message : "The delete failed" };
  }
}

// The most messages one removeMany deletes: an account holds one post for each feat and each printed achievement, so this is above any real account.
const MAX_REMOVE = 200;

/** Deletes each message one after the other (a rate limit is read by `send`) and says how many it could not. */
export async function removePosts(env: Env, posts: Existing[]): Promise<{ failed: number }> {
  let failed = 0;
  for (const post of posts.slice(0, MAX_REMOVE)) if (!(await removePost(env, post)).ok) failed += 1;
  return { failed: failed + Math.max(0, posts.length - MAX_REMOVE) };
}
