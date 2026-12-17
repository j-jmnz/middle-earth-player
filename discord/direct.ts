// One direct message from the bot to a member (docs/discord-issues.md, Reminders and Tell me on Discord): open the member's direct message channel and post a payload in it. The bot needs no permission and no server channel for it.
// Discord refuses (50007) when the member has no server with the bot or takes no direct messages from server members, which the outcome names `dms-closed`.
import { DiscordError, checkDiscord, discordFetch, type Env } from "./env.ts";

export const SNOWFLAKE = /^\d{15,25}$/;
export const LINK = /^https?:\/\/[A-Za-z0-9.-]+(?::\d+)?\/[A-Za-z0-9\-._~/%?=&#]{1,200}$/;
/** Discord's code for "Cannot send messages to this user". */
const CLOSED = 50007;

export type DirectOutcome = { ok: true } | { ok: false; reason: "dms-closed" | "unavailable"; message: string };

/** The payload of a message: an embed with a footer and a link button; every mention is off. */
export function linkPayload(embed: { title: string; description: string; footer: string }, label: string, link: string): unknown {
  return {
    embeds: [{ title: embed.title, description: embed.description, footer: { text: embed.footer } }],
    components: [{ type: 1, components: [{ type: 2, style: 5, label, url: link }] }],
    allowed_mentions: { parse: [] },
  };
}

/** Sends the payload to the member as a direct message. `what` names the message in a log line. */
export async function directMessage(env: Env, discordId: string, payload: unknown, what: string): Promise<DirectOutcome> {
  const json = { "content-type": "application/json" };
  try {
    const channel = (await (await checkDiscord(await discordFetch(env, "POST", "/users/@me/channels", { body: JSON.stringify({ recipient_id: discordId }), headers: json }), "the direct message channel")).json()) as { id?: string };
    if (typeof channel.id !== "string" || !SNOWFLAKE.test(channel.id)) return { ok: false, reason: "unavailable", message: "Discord gave no channel" };
    await checkDiscord(await discordFetch(env, "POST", `/channels/${channel.id}/messages`, { body: JSON.stringify(payload), headers: json }), what);
    return { ok: true };
  } catch (error) {
    if (error instanceof DiscordError && error.status === 403 && error.message.includes(String(CLOSED))) return { ok: false, reason: "dms-closed", message: "The player takes no direct message from the bot" };
    console.error(`Sending ${what} failed`, error);
    return { ok: false, reason: "unavailable", message: error instanceof Error ? error.message : "The message failed" };
  }
}
