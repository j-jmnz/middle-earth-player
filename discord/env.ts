// The Worker's bindings: the secrets set with `wrangler secret put` and the variables in wrangler.toml
// (docs/discord-issues.md, Deploy the Worker).
export interface Env {
  DISCORD_PUBLIC_KEY: string;
  DISCORD_APPLICATION_ID: string;
  DISCORD_BOT_TOKEN: string;
  GITHUB_TOKEN: string;
  /** The secret the repository's webhook signs its deliveries with. */
  GITHUB_WEBHOOK_SECRET: string;
  /** The channel that gets the release announcements; unset, no announcement is posted. */
  RELEASES_CHANNEL_ID?: string;
  /** A role the announcement mentions, for players who want a ping; unset, it pings no one. */
  RELEASES_ROLE_ID?: string;
  /** `owner/name` of the repository the issues go to. */
  GITHUB_REPO: string;
  /**
   * The login of the account that owns GITHUB_TOKEN, so the author of every issue the bot makes. The bot follows the
   * marker of an issue this account wrote and of no other; unset, it follows none.
   */
  GITHUB_ISSUE_AUTHOR?: string;
  /** The one Discord server the bot answers commands from; unset, it answers none. */
  GUILD_ID?: string;
  /** The channel (`#feats`) the bot posts the players' feat cards in; unset, it refuses a post (docs/discord-issues.md, Feats). */
  FEATS_CHANNEL_ID?: string;
  /** The channel (`#tables`) the bot posts open public tables in; unset, a table is not posted. */
  TABLES_CHANNEL_ID?: string;
  /** The channel the bot posts the games that spectators can watch in; unset, a game is not posted (docs/discord-issues.md, Set the spectate channel). */
  SPECTATE_CHANNEL_ID?: string;
  /** A role that post mentions; unset, it pings no one. */
  SPECTATE_ROLE_ID?: string;
  /** The channel that gets the fault reports of online tables; unset, a report is not posted. */
  FAULT_REPORTS_CHANNEL_ID?: string;
  /** The private channel that gets the chat reports with their buttons (`#moderation`); unset, a report is only stored (docs/discord-issues.md, Moderate chat). */
  MODERATION_CHANNEL_ID?: string;
  /** The account server's address (a variable in wrangler.toml), where `/feats` reads a member's feats; unset, `/feats` says it is not set up. */
  ACCOUNTS_URL?: string;
  /** The key of that read, the same value as the account server's `FEATS_READ_KEY` (a secret). */
  ACCOUNTS_READ_KEY?: string;
  /** The key of the moderator's calls (`POST /bot/moderate`), the same value as the account server's `MODERATION_KEY` (a secret). */
  ACCOUNTS_MODERATION_KEY?: string;
}

/** The part of the Worker's execution context the bot uses: work that goes on after the response is sent. */
export interface Context {
  waitUntil(promise: Promise<unknown>): void;
}

export const DISCORD_API = "https://discord.com/api/v10";
// Discord asks every bot for a User-Agent that names it (https://docs.discord.com/developers/reference).
const USER_AGENT = "DiscordBot (https://ringsplayer.app, 1.0)";
// The longest the bot waits on a rate limit that answered 429 before it gives up with the refusal.
const MAX_WAIT_MS = 5000;

/** A refusal from the Discord API, with its status. */
export class DiscordError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** What a Discord call sends besides its method and route. `bot: false` leaves the bot's token off a call an interaction's own token authorises. */
export type DiscordInit = { body?: BodyInit; headers?: Record<string, string>; bot?: boolean };

/** The one door to the Discord REST API: the User-Agent Discord asks for, and one retry of a 429 after the wait Discord names, when that wait is short. Returns the response whatever its status. */
export async function discordFetch(env: Env, method: string, route: string, init: DiscordInit = {}): Promise<Response> {
  const headers: Record<string, string> = { "user-agent": USER_AGENT, ...init.headers };
  if (init.bot !== false) headers["authorization"] = `Bot ${env.DISCORD_BOT_TOKEN}`;
  for (let attempt = 0; ; attempt += 1) {
    const response = await fetch(`${DISCORD_API}${route}`, { method, headers, body: init.body });
    if (response.status !== 429 || attempt > 0) return response;
    const wait = Number(response.headers.get("retry-after") ?? "") * 1000;
    if (!Number.isFinite(wait) || wait > MAX_WAIT_MS) return response;
    await new Promise((resolve) => setTimeout(resolve, wait));
  }
}

/** Throws a DiscordError for a response that is not a success; `what` names the call in the message. */
export async function checkDiscord(response: Response, what: string): Promise<Response> {
  if (!response.ok) throw new DiscordError(response.status, `Discord ${what} answered ${response.status}: ${await response.text()}`);
  return response;
}

/** A Discord REST call as the bot, with a JSON body. Returns the parsed JSON, or null on a 404. */
export async function discord<T>(env: Env, method: string, route: string, body?: unknown): Promise<T | null> {
  const response = await discordFetch(env, method, route, { body: body === undefined ? undefined : JSON.stringify(body), headers: { "content-type": "application/json" } });
  if (response.status === 404) return null;
  await checkDiscord(response, `${method} ${route}`);
  return response.status === 204 ? null : ((await response.json()) as T);
}

/** The name the server shows for a member: the nickname, else the display name, else the username. */
export function memberName(member: { nick?: string | null; user?: { username?: string; global_name?: string | null } }): string {
  return member.nick ?? member.user?.global_name ?? member.user?.username ?? "";
}

/** What a reply holds: text, embeds and components (an empty list takes the earlier ones away), and the file names of its attachments. */
export type ReplyBody = { content?: string; embeds?: unknown[]; components?: unknown[]; attachments?: { id: number; filename: string }[] };

/**
 * Replaces the reply the bot deferred for an interaction (https://docs.discord.com/developers/interactions/receiving-and-responding). The interaction's token, not the bot's, authorises it, for 15 minutes.
 * Every mention is off. With `file`, the body goes as `payload_json` beside the file, as a message with an attachment does.
 */
export async function editOriginal(env: Env, interactionToken: string, body: ReplyBody, file?: { name: string; bytes: Uint8Array }): Promise<void> {
  const payload = { content: "", embeds: [], components: [], ...body, allowed_mentions: { parse: [] } };
  const route = `/webhooks/${env.DISCORD_APPLICATION_ID}/${interactionToken}/messages/@original`;
  let response: Response;
  if (file) {
    const form = new FormData();
    form.set("payload_json", JSON.stringify(payload));
    form.set("files[0]", new Blob([file.bytes as Uint8Array<ArrayBuffer>], { type: "image/png" }), file.name);
    response = await discordFetch(env, "PATCH", route, { body: form, bot: false });
  } else {
    response = await discordFetch(env, "PATCH", route, { body: JSON.stringify(payload), headers: { "content-type": "application/json" }, bot: false });
  }
  await checkDiscord(response, "the edit of the reply");
}

/** A refusal from the GitHub API, with its status for the moderator's message. */
export class GitHubError extends Error {
  readonly status: number;

  constructor(status: number, detail: string) {
    super(`GitHub answered ${status}: ${detail}`);
    this.status = status;
  }
}

/** A GitHub REST call with the bot's token. Returns the parsed JSON, or null on a 404. */
export async function github<T>(env: Env, method: string, route: string, body?: unknown): Promise<T | null> {
  const response = await fetch(`https://api.github.com${route}`, {
    method,
    headers: {
      authorization: `Bearer ${env.GITHUB_TOKEN}`,
      accept: "application/vnd.github+json",
      "content-type": "application/json",
      "user-agent": "middle-earth-player-discord-issues",
      "x-github-api-version": "2022-11-28",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new GitHubError(response.status, await response.text());
  return (await response.json()) as T;
}
