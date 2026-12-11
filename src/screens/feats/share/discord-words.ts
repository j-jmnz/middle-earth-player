// The words of the share sheet's Discord control, its first-post question and Remove post (docs/design-system-feats.md, The share sheet). Pure, so a test reads each one. The reasons are the app's (campaign/feats/share/post.ts, `PostWhy`).
import type { PostOutcome, PostWhy } from "../../../campaign/feats/share/post.ts";
import { DRAWING } from "./share-words";

export const CHANNEL = "#feats";
export const SERVER_NAME = "Middle-Earth Player";

/** The project's invite to the server (README, Get involved). It opens in the browser; the desktop's policy allows exactly this address (desktop/policy.ts, `DISCORD_INVITE`). */
export const INVITE_URL = "https://discord.gg/9tY2jVy32";

export const POST_LABEL = "Post to the Discord server";
export const REPLACE_LABEL = "Replace Discord post";
export const POSTING_LABEL = "Posting";
export const SIGN_IN_LABEL = "Sign in to post to Discord";
export const LINK_LABEL = "Link Discord to post";
export const REMOVE_LABEL = "Remove post";
export const REMOVING_LABEL = "Removing";
export const INVITE_LABEL = "Get the invite";
/** The link under a post that went: it opens the post in the feats channel, in Discord or the browser. */
export const OPEN_POST_LABEL = "See the post";
export const OPEN_POST_SPOKEN = `See the post in ${CHANNEL} on Discord`;

/** What a screen reader hears when it lands on a control that sends the player to Settings. */
export const SETTINGS_HINT = "Opens Settings, Saves";

export const CONFIRM_TITLE = `Post to ${CHANNEL}?`;
export const CONFIRM_POST = `Post to ${CHANNEL}`;
export const CONFIRM_CANCEL = "Cancel";
/** Who sees the post, under its preview. */
export const CONFIRM_LINE = `Everyone on the ${SERVER_NAME} server can see it. You can remove it later.`;
/** Beside the name in the preview, where Discord writes the channel. */
export const IN_CHANNEL = `in ${CHANNEL}`;
/** The foot's line while the switch leaves the game out, so a post that holds no game says so beside the control that sends it. */
export const WITHOUT_GAME = "Without the game";

/** The name the post shows: the linked Discord name when the session is Discord's, else the member's own name on the server. The bot reads the nickname the player set in the server first. */
export const nameWords = (name: string | null): string => name ?? "Your server nickname";

/** The preview's empty box when the card could not be drawn: the post is drawn by the bot, so it goes all the same. */
export const PREVIEW_FAILED = "The card could not be drawn here. The post still goes.";

/** What a screen reader hears for the preview: the name and the channel, then the card ("the light post card of …"), or the box's words while it draws or when it could not be drawn. */
export function previewWords(name: string, card: string, status: "drawing" | "ready" | "error"): string {
  const head = `Preview: ${name} ${IN_CHANNEL}`;
  if (status === "drawing") return `${head}. ${DRAWING}.`;
  if (status === "error") return `${head}. ${PREVIEW_FAILED}`;
  return `${head}, the ${card}`;
}

/** "Try again in 12 minutes." from the seconds a rate limit asks for. */
export function waitWords(seconds: number | undefined): string {
  if (seconds === undefined) return "Try again later.";
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return `Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`;
}

const WHY_WORDS: Readonly<Record<Exclude<PostWhy, "rate-limited">, string>> = {
  "not-signed-in": "You are not signed in. Sign in in Settings, Saves.",
  "no-discord": "No Discord sign-in is linked. Add Discord in Settings, Saves.",
  "not-member": "Your Discord account is not in the server yet. Join it, then try again.",
  unavailable: "The post did not go through. Try again.",
  offline: "No connection. Try again.",
  "channel-unset": "The server has no feats channel yet. Try again later.",
  outdated: "The server does not know this one yet. Update the app, then try again.",
};

/** The status line for what a post or a remove did. */
export function postedSaid(outcome: PostOutcome): string {
  if (outcome.kind === "posted") return outcome.replaced ? `Posted in ${CHANNEL}. It replaces your earlier post.` : `Posted in ${CHANNEL}.`;
  if (outcome.kind === "removed") return "Post removed.";
  if (outcome.why === "rate-limited") return `You posted a lot in the last hour. ${waitWords(outcome.retryAfter)}`;
  return WHY_WORDS[outcome.why];
}

/** The status line for a remove that did not go: the post is still there, so the line says so. */
export function removeSaid(outcome: PostOutcome): string {
  if (outcome.kind === "removed") return "Post removed.";
  if (outcome.kind === "refused" && outcome.why === "rate-limited") return `Too many requests. ${waitWords(outcome.retryAfter)}`;
  if (outcome.kind === "refused" && outcome.why === "offline") return "No connection. The post is still there. Try again.";
  return "The post could not be removed. It is still there. Try again.";
}
