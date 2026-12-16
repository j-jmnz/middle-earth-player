// Posts an open public table to `#tables` and takes the post back (docs/architecture.md, Accounts, Public tables). The account server asks through the Worker's RPC entrypoint (rpc.ts) with the scenario id, difficulty, the
// host's display name, whether Spectators is on and the invite link, and this file words the post from its own lists: an embed with the table, one line that says when the post goes, and a link button that opens the invite link.
// Every mention is turned off, so a display name pings no one. Unset `TABLES_CHANNEL_ID`, nothing is posted. The post is deleted with `removePost` (feat-post.ts) when the table fills, starts or closes.
import { checkDiscord, discordFetch, type Env } from "./env.ts";
import { SCENARIO_NAMES } from "./share-names.generated.ts";

export type TableInput = { scenarioId: string; difficulty: string | null; hostName: string; spectators: boolean; link: string };
export type TableOutcome = { ok: true; channelId: string; messageId: string } | { ok: false; reason: "not-configured" | "unknown-id" | "unavailable"; message: string };

export const LINK = /^https?:\/\/[A-Za-z0-9.-]+(?::\d+)?\/[A-Za-z0-9\-._~/%?=&#]{1,200}$/;
export const POST_NOTE = "The post is removed when the table fills or closes.";
export const JOIN_LABEL = "Join the table";

/** The message of a table: the embed's title and text, and the link button. Plain, so a test reads it. */
export function tableMessage(scenarioName: string, input: TableInput): { title: string; description: string; footer: string } {
  const level = input.difficulty ? ` ${input.difficulty} difficulty.` : "";
  const watch = input.spectators ? " Spectators can watch." : "";
  return { title: `Open table: ${scenarioName}`, description: `${input.hostName} waits for a second player.${level}${watch}`, footer: POST_NOTE };
}

export async function postTable(env: Env, input: TableInput): Promise<TableOutcome> {
  const channel = env.TABLES_CHANNEL_ID;
  if (!channel) return { ok: false, reason: "not-configured", message: "The bot has no tables channel set" };
  const scenario = Object.prototype.hasOwnProperty.call(SCENARIO_NAMES, input.scenarioId) ? SCENARIO_NAMES[input.scenarioId] : undefined;
  if (!scenario || !LINK.test(input.link)) return { ok: false, reason: "unknown-id", message: "The scenario or the link is not one the bot knows" };
  const text = tableMessage(scenario[0], input);
  const payload = {
    embeds: [{ title: text.title, description: text.description, footer: { text: text.footer } }],
    components: [{ type: 1, components: [{ type: 2, style: 5, label: JOIN_LABEL, url: input.link }] }],
    allowed_mentions: { parse: [] },
  };
  return postEmbed(env, channel, payload, "the table post");
}

/** Posts a payload to a channel and answers with its message, or why not. */
export async function postEmbed(env: Env, channel: string, payload: unknown, what: string): Promise<TableOutcome> {
  try {
    const response = await checkDiscord(await discordFetch(env, "POST", `/channels/${channel}/messages`, { body: JSON.stringify(payload), headers: { "content-type": "application/json" } }), what);
    return { ok: true, channelId: channel, messageId: ((await response.json()) as { id: string }).id };
  } catch (error) {
    console.error(`Posting ${what} failed`, error);
    return { ok: false, reason: "unavailable", message: error instanceof Error ? error.message : "The post failed" };
  }
}
