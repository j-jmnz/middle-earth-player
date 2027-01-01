// The words of the share sheet's Discord control, its first-post question and Remove post (docs/design-system-feats.md, The share sheet). Pure, so a test reads each one. The reasons are the app's (campaign/feats/share/post.ts, `PostWhy`).
import type { PostOutcome, PostWhy } from "../../../campaign/feats/share/post.ts";
import { wordsNow, type Words } from "../../../ui/words";

export const CHANNEL = "#feats";
export const SERVER_NAME = "Middle-Earth Player";

/** The project's invite to the server (README, Get involved). It opens in the browser; the desktop's policy allows exactly this address (desktop/policy.ts, `DISCORD_INVITE`). */
export const INVITE_URL = "https://discord.gg/d3jWHRd8ZE";

/** The name the post shows: the linked Discord name when the session is Discord's, else the member's own name on the server. The bot reads the nickname the player set in the server first. */
export const nameWords = (name: string | null, w: Words = wordsNow()): string => name ?? w.ftNickname;

/** What a screen reader hears for the preview: the name and the channel, then the card ("the light post card of …"), or the box's words while it draws or when it could not be drawn. */
export function previewWords(name: string, card: string, status: "drawing" | "ready" | "error", w: Words = wordsNow()): string {
  const head = w.a11yPreview({ name, channel: w.ftInChannel({ channel: CHANNEL }) });
  if (status === "drawing") return `${head}. ${w.ftDrawing}.`;
  if (status === "error") return `${head}. ${w.ftPreviewFailed}`;
  return w.a11yPreviewCard({ head, card });
}

/** "Try again in 12 minutes." from the seconds a rate limit asks for. */
export function waitWords(seconds: number | undefined, w: Words = wordsNow()): string {
  if (seconds === undefined) return w.ftTryLater;
  return w.ftTryMinutes({ minutes: Math.max(1, Math.ceil(seconds / 60)) });
}

const whyWords = (why: Exclude<PostWhy, "rate-limited">, w: Words): string => {
  const words: Readonly<Record<Exclude<PostWhy, "rate-limited">, string>> = {
    "not-signed-in": w.ftWhyNotSignedIn,
    "no-discord": w.ftWhyNoDiscord,
    "not-member": w.ftWhyNotMember,
    unavailable: w.ftWhyUnavailable,
    offline: w.ftWhyOffline,
    "channel-unset": w.ftWhyChannelUnset,
    outdated: w.ftWhyOutdated,
  };
  return words[why];
};

/** The status line for what a post or a remove did. */
export function postedSaid(outcome: PostOutcome, w: Words = wordsNow()): string {
  if (outcome.kind === "posted") return outcome.replaced ? w.ftPostedReplaced({ channel: CHANNEL }) : w.ftPosted({ channel: CHANNEL });
  if (outcome.kind === "removed") return w.ftPostRemoved;
  if (outcome.why === "rate-limited") return w.ftRateLimited({ wait: waitWords(outcome.retryAfter, w) });
  return whyWords(outcome.why, w);
}

/** The status line for a remove that did not go: the post is still there, so the line says so. */
export function removeSaid(outcome: PostOutcome, w: Words = wordsNow()): string {
  if (outcome.kind === "removed") return w.ftPostRemoved;
  if (outcome.kind === "refused" && outcome.why === "rate-limited") return w.ftRemoveRateLimited({ wait: waitWords(outcome.retryAfter, w) });
  if (outcome.kind === "refused" && outcome.why === "offline") return w.ftRemoveOffline;
  return w.ftRemoveFailed;
}
