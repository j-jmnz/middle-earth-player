// Posting a feat to the project's Discord server (docs/architecture.md, Accounts): `POST /feats/post`, `DELETE /feats/post?id=` and `GET /feats/posts`. The app sends ids and numbers only: the feat or printed
// achievement, the scenario, the heroes' card codes for each seat, the difficulty, the rounds and the day. The server checks the session, the linked Discord id, every id against the lists the data build writes
// (share-ids.generated.ts), the limits and the bot's answer on the membership, then asks the bot's Worker (the `BOT` service binding) to draw the card and post it. No text and no picture of the player's is in the
// path, so a changed app cannot make the bot post other words. The server cannot prove a feat was earned: it was earned on the device.
//
// Every answer to a post or a remove is `{ result, ... }`: `posted`, `replaced` or `removed` with the live post (a post that went also has its address on Discord, `post.url`), or `refused` with a `reason` the app reads and a `message` for a person.
import { sessionIfAny, type Call } from "./auth.ts";
import type { BotMessage, BotShare } from "./env.ts";
import { json, readObject } from "./http.ts";
import { RATES, type RateKind } from "./limits.ts";
import { countRequest } from "./rates.ts";
import { FEAT_FORMS, HERO_CODES, PRINTED_IDS, SCENARIO_IDS } from "./share-ids.generated.ts";
import { accountExists, deletePost, getPost, listPosts, putPost } from "./store-posts.ts";
import type { SessionRow } from "./store-accounts.ts";

export type Reason = "not-signed-in" | "no-discord" | "not-member" | "unknown-id" | "bad-request" | "rate-limited" | "channel-unset" | "unavailable";

const STATUS: Record<Reason, number> = { "not-signed-in": 401, "no-discord": 403, "not-member": 403, "unknown-id": 400, "bad-request": 400, "rate-limited": 429, "channel-unset": 503, unavailable: 503 };
const WORDS: Record<Reason, string> = {
  "not-signed-in": "Sign in again: the session is missing, ended or expired",
  "no-discord": "Link a Discord sign-in to the account to post",
  "not-member": "The linked Discord account is not a member of the project's server",
  "unknown-id": "The feat, scenario or hero is not one this server knows: update the app or the server",
  "bad-request": "The request is not a post of a feat",
  "rate-limited": `At most ${RATES.post.max} posts an hour: try again later`,
  "channel-unset": "The project's server has no feats channel set up yet",
  unavailable: "The post could not be made: try again later",
};

function refused(reason: Reason, extra?: { message?: string; retryAfter?: number }): Response {
  const response = json({ result: "refused", reason, message: extra?.message ?? WORDS[reason] }, STATUS[reason]);
  if (extra?.retryAfter !== undefined) response.headers.set("retry-after", String(extra.retryAfter));
  return response;
}

/** The live session of the request, or the refusal to answer. */
async function who(call: Call): Promise<SessionRow | Response> {
  return (await sessionIfAny(call)) ?? refused("not-signed-in");
}

/** Counts the request against the account's rate of `kind`: the refusal to answer when the account has used it up. */
async function overRate(call: Call, accountId: string, kind: RateKind): Promise<Response | null> {
  const rate = await countRequest(call.env.DB, accountId, kind, call.now);
  return rate.ok ? null : refused("rate-limited", { message: `At most ${RATES[kind].max} requests of this kind an hour: try again later`, retryAfter: rate.retryAfter });
}

const DIFFICULTIES: ReadonlySet<unknown> = new Set(["Easy", "Normal", "Nightmare"]);
const MAX_SEATS = 2;
const MAX_HEROES = 4;
const MAX_ROUNDS = 999;
const FIRST_YEAR = 2020;
const DAY_MS = 24 * 60 * 60 * 1000;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const isInt = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value);

/** The day the player's calendar read, when it is a real date in the years of the app and not later than a day after the server's clock (a player ahead of the server's zone). */
function dayOf(value: unknown, now: number): BotShare["earnedOn"] | null {
  if (!isObject(value)) return null;
  const { year, month, day } = value;
  if (!isInt(year) || !isInt(month) || !isInt(day) || year < FIRST_YEAR || month < 1 || month > 12 || day < 1) return null;
  const at = Date.UTC(year, month - 1, day);
  // `Date.UTC` rolls a day past the month's end into the next month: such a day is not one.
  if (new Date(at).getUTCMonth() !== month - 1 || at > now + DAY_MS) return null;
  return { year, month, day };
}

type Game = NonNullable<BotShare["game"]>;

/** The game of a request: the game, or null for none, or a reason when it is not one. */
function gameOf(value: unknown): Game | null | Reason {
  if (value === undefined || value === null) return null;
  if (!isObject(value)) return "bad-request";
  const { scenarioId, seats, difficulty, rounds, startingResources, progression } = value;
  if (typeof scenarioId !== "string" || !Array.isArray(seats) || seats.length < 1 || seats.length > MAX_SEATS) return "bad-request";
  if (difficulty !== null && difficulty !== undefined && !DIFFICULTIES.has(difficulty)) return "bad-request";
  if (rounds !== null && rounds !== undefined && (!isInt(rounds) || rounds < 0 || rounds > MAX_ROUNDS)) return "bad-request";
  // The resources each hero started with, sent only by a game that used a house rule number: a number from 1 to 3 on a game of Easy or Normal, and never the number the difficulty prints (1 on Easy): the app keeps no number for a game as printed.
  if (startingResources !== undefined && (!isInt(startingResources) || startingResources < 1 || startingResources > 3 || (difficulty !== "Easy" && difficulty !== "Normal") || (difficulty === "Easy" && startingResources === 1))) return "bad-request";
  // The mark of a game dealt from a progression, sent only by such a game.
  if (progression !== undefined && progression !== true) return "bad-request";
  const heroes: string[][] = [];
  for (const seat of seats as unknown[]) {
    if (!Array.isArray(seat) || seat.length < 1 || seat.length > MAX_HEROES || seat.some((code) => typeof code !== "string")) return "bad-request";
    heroes.push(seat as string[]);
  }
  if (!SCENARIO_IDS.has(scenarioId) || heroes.some((seat) => seat.some((code) => !HERO_CODES.has(code)))) return "unknown-id";
  return { scenarioId, seats: heroes, difficulty: (difficulty as string | null | undefined) ?? null, rounds: (rounds as number | null | undefined) ?? null, ...(startingResources === undefined ? {} : { startingResources: startingResources as number }), ...(progression === undefined ? {} : { progression: true as const }) };
}

/**
 * The share a body names, rebuilt from the checked parts, or the reason it is refused. A printed achievement and a feat of many games take no game, whatever the body holds (docs/brief.md, Feats). A game is
 * read for a feat of one game only; one that does not pass makes the request refused.
 */
export function readShare(body: Record<string, unknown> | null, now: number): BotShare | Reason {
  if (!body) return "bad-request";
  const { kind, id } = body;
  if ((kind !== "feat" && kind !== "printed") || typeof id !== "string") return "bad-request";
  const known = kind === "feat" ? Object.prototype.hasOwnProperty.call(FEAT_FORMS, id) : PRINTED_IDS.has(id);
  const earnedOn = dayOf(body["earnedOn"], now);
  if (!earnedOn) return "bad-request";
  // A request with no look is from an app that has none to choose (it posted the Dark card); any other value is not a look.
  const look = body["look"];
  if (look !== undefined && look !== "light" && look !== "dark") return "bad-request";
  if (!known) return "unknown-id";
  const wantsGame = kind === "feat" && FEAT_FORMS[id] === "game";
  const game = wantsGame ? gameOf(body["game"]) : null;
  if (typeof game === "string") return game;
  return { kind, id, earnedOn, look: look ?? "dark", game };
}

/** A Discord id is a snowflake: digits only. */
const SNOWFLAKE = /^\d{5,25}$/;

/** The address of a post on Discord, which the app offers as a link after a post, or undefined when the bot named no server (a bot from before it did) or an id is not one. */
export function postUrl(guildId: unknown, channelId: string, messageId: string): string | undefined {
  if (typeof guildId !== "string" || ![guildId, channelId, messageId].every((id) => SNOWFLAKE.test(id))) return undefined;
  return `https://discord.com/channels/${guildId}/${channelId}/${messageId}`;
}

/** The Discord id of the account's linked Discord sign-in, or null. */
async function discordIdOf(call: Call, accountId: string): Promise<string | null> {
  const row = await call.env.DB.prepare("SELECT provider_id FROM identities WHERE account_id = ? AND provider = 'discord'").bind(accountId).first<{ provider_id: string }>();
  return row?.provider_id ?? null;
}

export async function postToDiscord(call: Call): Promise<Response> {
  const session = await who(call);
  if (session instanceof Response) return session;
  const { env, now } = call;
  const limit = await overRate(call, session.accountId, "post");
  if (limit) return limit;
  const share = readShare(await readObject(call.request), now);
  if (typeof share === "string") return refused(share);
  const discordId = await discordIdOf(call, session.accountId);
  if (!discordId) return refused("no-discord");
  if (!env.BOT) return refused("unavailable");
  const earlier = await getPost(env.DB, session.accountId, share.id);
  const existing: BotMessage | null = earlier ? { channelId: earlier.channelId, messageId: earlier.messageId } : null;
  let outcome;
  try {
    outcome = await env.BOT.post({ discordId, request: share, existing });
  } catch {
    // The cause is not logged here (no request logs); the bot logs its own failures.
    return refused("unavailable");
  }
  if (!outcome.ok) return refused(outcome.reason, outcome.reason === "unavailable" ? undefined : { message: outcome.message });
  const post = { id: share.id, channelId: outcome.channelId, messageId: outcome.messageId, postedAt: now };
  const url = postUrl(outcome.guildId, post.channelId, post.messageId);
  if (await putPost(env.DB, session.accountId, post, existing)) return json({ result: outcome.replaced ? "replaced" : "posted", post: { id: post.id, postedAt: post.postedAt, ...(url ? { url } : {}) } });
  // The row is not what this request read: the account was deleted while the card was drawn, or another request of the account posted or removed the same item. The message this request made (or edited) has no
  // row that holds it, so the bot is asked to remove it, and the player is answered with what is live.
  await env.BOT.remove({ channelId: post.channelId, messageId: post.messageId }).catch(() => undefined);
  if (!(await accountExists(env.DB, session.accountId))) return refused("not-signed-in");
  const live = await getPost(env.DB, session.accountId, share.id);
  return live ? json({ result: "replaced", post: { id: live.id, postedAt: live.postedAt } }) : refused("unavailable");
}

/** Removes the player's post of the item `?id=`: the bot deletes the message and the row goes. A post that is not there is removed already, so that is the same answer. */
export async function removeFromDiscord(call: Call): Promise<Response> {
  const session = await who(call);
  if (session instanceof Response) return session;
  const { env } = call;
  const limit = await overRate(call, session.accountId, "unpost");
  if (limit) return limit;
  const id = call.url.searchParams.get("id") ?? "";
  if (id.length < 1 || id.length > 100) return refused("bad-request");
  const post = await getPost(env.DB, session.accountId, id);
  if (!post) return json({ result: "removed", id });
  if (!env.BOT) return refused("unavailable");
  try {
    const outcome = await env.BOT.remove({ channelId: post.channelId, messageId: post.messageId });
    if (!outcome.ok) return refused("unavailable");
  } catch {
    return refused("unavailable");
  }
  await deletePost(env.DB, session.accountId, id);
  return json({ result: "removed", id });
}

/** The live posts of the account: the ids and the times, which is what the app needs to show Remove post. */
export async function livePosts(call: Call): Promise<Response> {
  const session = await who(call);
  if (session instanceof Response) return session;
  const posts = await listPosts(call.env.DB, session.accountId);
  return json({ posts: posts.map((post) => ({ id: post.id, postedAt: post.postedAt })) });
}

