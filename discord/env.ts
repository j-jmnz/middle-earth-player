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
  /** The account server's address (a variable in wrangler.toml), where `/feats` reads a member's feats; unset, `/feats` says it is not set up. */
  ACCOUNTS_URL?: string;
  /** The key of that read, the same value as the account server's `FEATS_READ_KEY` (a secret). */
  ACCOUNTS_READ_KEY?: string;
}

/** The part of the Worker's execution context the bot uses: work that goes on after the response is sent. */
export interface Context {
  waitUntil(promise: Promise<unknown>): void;
}

export const DISCORD_API = "https://discord.com/api/v10";

/** A refusal from the Discord API, with its status. */
export class DiscordError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** A Discord REST call as the bot. Returns the parsed JSON, or null on a 404. */
export async function discord<T>(env: Env, method: string, route: string, body?: unknown): Promise<T | null> {
  const response = await fetch(`${DISCORD_API}${route}`, {
    method,
    headers: { authorization: `Bot ${env.DISCORD_BOT_TOKEN}`, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new DiscordError(response.status, `Discord ${method} ${route} answered ${response.status}: ${await response.text()}`);
  return response.status === 204 ? null : ((await response.json()) as T);
}

/** Edits the reply the bot deferred for an interaction. Interaction webhooks take the interaction's token, not the bot's. */
export async function editReply(env: Env, interactionToken: string, content: string): Promise<void> {
  const response = await fetch(`${DISCORD_API}/webhooks/${env.DISCORD_APPLICATION_ID}/${interactionToken}/messages/@original`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
  });
  if (!response.ok) throw new Error(`Discord edit of the reply answered ${response.status}: ${await response.text()}`);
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
