// What a post to the project's Discord server sends (docs/architecture.md, Accounts; docs/design-system-feats.md, The share sheet): ids and numbers only, never the card's words or a picture, so a changed app cannot make the
// bot post other content. `SharePost` is kept beside a card's `ShareFields` and holds the ids the card's names came from; `postRequest` turns it into the body of `POST /feats/post`. Leaf of src/campaign/feats/share.
import type { ShareDay } from "./fields.ts";
import type { Look } from "./ops.ts";

/** The game a feat of one game was earned in, by ids: the scenario, the heroes' card codes for each seat, the difficulty, the rounds and, only for a game that used a house rule number, the resources each hero started with (a server from before it ignores the field), and whether it was dealt from a progression (the same). */
export type PostGame = { scenarioId: string; seats: string[][]; difficulty: "Easy" | "Normal" | "Nightmare" | null; rounds: number | null; startingResources?: 1 | 2 | 3; progression?: true };

/** What identifies the shared item: the feat's id or the printed achievement's id, the day, and the game when the card has one. */
export type SharePost = { kind: "feat" | "printed"; id: string; earnedOn: ShareDay; game: PostGame | null };

/** The body of `POST /feats/post` (accounts/routes-post.ts, readShare). `look` is the share sheet's Look choice: the bot draws that look; a server from before it ignores the field and posts the Dark card. */
export type PostRequest = { kind: "feat" | "printed"; id: string; earnedOn: ShareDay; look: Look; game?: PostGame };

// The server takes one or two seats of one to four heroes.
const MAX_SEATS = 2;
const MAX_HEROES = 4;

/** Whether a post sends its game. `withGame` is the share sheet's Show the game switch: off sends no game. A game the server would refuse for its shape is left out, so the post still goes, with no game rows. */
export function sendsGame(post: SharePost, withGame: boolean): boolean {
  const { game } = post;
  return withGame && game !== null && game.seats.length >= 1 && game.seats.length <= MAX_SEATS && game.seats.every((seat) => seat.length >= 1 && seat.length <= MAX_HEROES);
}

/** The request of a share in a `look`, with its game when `sendsGame` says so. */
export function postRequest(post: SharePost, withGame: boolean, look: Look): PostRequest {
  const { kind, id, earnedOn, game } = post;
  return sendsGame(post, withGame) && game ? { kind, id, earnedOn, look, game } : { kind, id, earnedOn, look };
}

/** Why a post or a remove did not go, as the share sheet words it (src/screens/feats/share/discord-words.ts). The server's reasons are accounts/routes-post.ts, `Reason`; `offline` and `outdated` are the app's own. */
export type PostWhy = "not-signed-in" | "no-discord" | "not-member" | "rate-limited" | "unavailable" | "offline" | "channel-unset" | "outdated";

// The one shape of address the app opens for a post: a message of a channel of a server on discord.com, by ids (desktop/policy.ts, `isDiscordPost`, allows the same shape).
const POST_URL = /^https:\/\/discord\.com\/channels\/\d{5,25}\/\d{5,25}\/\d{5,25}$/;

/** The address of a post as the server gave it, or null when it gave none or one that is not a post on Discord. */
export const postLink = (value: unknown): string | null => (typeof value === "string" && POST_URL.test(value) ? value : null);

/** What a post or a remove did: it went (`replaced` when it took the place of an earlier post; `url` is the post's address on Discord, null from a server that gives none), or why not (`retryAfter` is the seconds a rate limit asks the player to wait). */
export type PostOutcome = { kind: "posted"; replaced: boolean; url: string | null } | { kind: "removed" } | { kind: "refused"; why: PostWhy; retryAfter?: number };
