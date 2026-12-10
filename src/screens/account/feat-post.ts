// Posting a feat or a printed achievement to the project's Discord server, from the share sheet (docs/architecture.md, Accounts; docs/design-system-feats.md, The share sheet). The sheet asks for nothing but a post
// or a remove, each only when the player taps it, and `GET /feats/posts` when a feat's sheet opens so Remove post shows for a live post; a signed-out device makes no request. The answer is a `PostOutcome`
// (campaign/feats/share/post.ts) that the sheet words. A 401 ends the session as every call does (api.ts). The live posts are one small store the sheet subscribes to.
import { createStore } from "zustand/vanilla";

import type { PostOutcome, PostRequest } from "../../campaign/feats/share/post.ts";
import { livePostIds, postFeat, unpostFeat, type Refusal } from "./api";
import type { AccountIo } from "./io";
import type { Stored } from "./stored";

/** Where the account stands for a post: no session, a session with no Discord linked, or a session that can try. Whether the Discord account is a member is only known from the server's answer. */
export type Standing = "signed-out" | "no-discord" | "ready";

/** The standing of a stored record at `now`. The Discord name is the label only when the session is Discord's: the label of another provider is that provider's (an email, say), which the post never shows. */
export function standingOf(stored: Stored, now: number): { standing: Standing; name: string | null } {
  if (!stored.token || (stored.expiresAt !== null && stored.expiresAt <= now)) return { standing: "signed-out", name: null };
  if (!stored.providers.includes("discord")) return { standing: "no-discord", name: null };
  return { standing: "ready", name: stored.provider === "discord" ? stored.label : null };
}

/** The live posts' ids; `null` until the first answer. */
export const livePosts = createStore<{ ids: ReadonlySet<string> | null }>()(() => ({ ids: null }));

const setIds = (ids: ReadonlySet<string> | null): void => livePosts.setState({ ids });

const asWhy = (refusal: Refusal): PostOutcome => {
  const { reason, retryAfter } = refusal;
  if (reason === "unauthorized") return { kind: "refused", why: "not-signed-in" };
  if (reason === "offline" || reason === "timeout") return { kind: "refused", why: "offline" };
  if (reason === "rate_limited") return retryAfter ? { kind: "refused", why: "rate-limited", retryAfter } : { kind: "refused", why: "rate-limited" };
  return { kind: "refused", why: "unavailable" };
};

/** Asks which posts are live, and keeps the answer. A device with no session, or none with Discord, asks nothing and holds none. A failed answer leaves what is held. */
export async function refreshLivePosts(io: AccountIo): Promise<void> {
  const { standing } = standingOf(await io.tokens.read(), io.now());
  if (standing !== "ready") return setIds(new Set());
  const answer = await livePostIds(io);
  if (answer.ok) setIds(new Set(answer.value));
}

/** Posts `request`. A post that went is live; a refusal says why. */
export async function postToDiscord(io: AccountIo, request: PostRequest): Promise<PostOutcome> {
  const answer = await postFeat(io, request);
  if (!answer.ok) return asWhy(answer.refusal);
  if (answer.value.kind === "posted") setIds(new Set([...(livePosts.getState().ids ?? []), request.id]));
  return answer.value;
}

/** Removes the post of `id`. */
export async function removeDiscordPost(io: AccountIo, id: string): Promise<PostOutcome> {
  const answer = await unpostFeat(io, id);
  if (!answer.ok) return asWhy(answer.refusal);
  if (answer.value.kind === "removed") setIds(new Set([...(livePosts.getState().ids ?? [])].filter((one) => one !== id)));
  return answer.value;
}

/** Records that the player confirmed the first post. */
export async function confirmPosting(io: AccountIo): Promise<void> {
  await io.tokens.merge({ postsConfirmed: true });
}
