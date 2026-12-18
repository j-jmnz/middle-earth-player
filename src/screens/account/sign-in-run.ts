// The sign-in, as plain async functions over an `AccountIo` (docs/architecture.md, Accounts; the way phone-backup-run.ts runs over `PhoneIo`). Each returns the sentence to show, or null
// when there is nothing to say, and moves the session store (session.ts) as the page should draw it. The server's half is accounts/routes-signin.ts and routes-session.ts: the sign-in
// opens the provider's page by way of the server with the hash of a verifier, the browser comes back with a claim, and the verifier and the claim together collect the session.
import { collectGrant, endOnServer, joinAccounts, makeLink, NO_SESSION, removeAccount, whoAmI, type ApiResult } from "./api";
import type { Grant } from "./answers";
import { accountOrigin } from "./host";
import { forgetLivePosts } from "./live-posts";
import type { AccountIo } from "./io";
import type { Provider } from "./facts";
import type { SessionState } from "./session";
import type { Stored } from "./stored";
import { wordsNow } from "../../ui/words";
import { failed, providerAdded, providerTaken, refusalText, said, type Say } from "./words";

const base64url = (bytes: Uint8Array): string => {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

/** The state the stored record stands for: signed in when it holds a token and what the page shows, signed out otherwise. */
export function stateOf(stored: Stored): SessionState {
  if (stored.token && stored.label && stored.provider && stored.expiresAt !== null) return { kind: "signed-in", label: stored.label, provider: stored.provider, providers: stored.providers, expiresAt: stored.expiresAt };
  return { kind: "signed-out" };
}

const setState = (io: AccountIo, state: SessionState): void => io.session.getState().set(state);

async function settle(io: AccountIo): Promise<void> {
  setState(io, stateOf(await io.tokens.read()));
}

/** Reads the device's record into the store when the Saves page opens. A session whose time has passed ends here, with no call. Nothing is sent. */
export async function loadSession(io: AccountIo): Promise<void> {
  const stored = await io.tokens.read();
  if (stored.token && stored.expiresAt !== null && stored.expiresAt <= io.now()) {
    forgetLivePosts();
    await io.tokens.merge(NO_SESSION);
    setState(io, { kind: "ended" });
    return;
  }
  setState(io, stateOf(stored));
}

/** Asks the server who is signed in and takes its providers and end time. A 401 ends the session (api.ts). */
export async function refreshSession(io: AccountIo): Promise<void> {
  const answer = await whoAmI(io);
  if (!answer.ok) return;
  await io.tokens.merge({ providers: answer.value.providers, expiresAt: answer.value.expiresAt });
  await settle(io);
}

// A verifier of 32 random bytes (RFC 7636) and its S256 challenge, or null when this device has no random source or hash.
async function makePkce(io: AccountIo): Promise<{ verifier: string; challenge: string } | null> {
  try {
    const verifier = base64url(io.random(32));
    return { verifier, challenge: base64url(await io.sha256(verifier)) };
  } catch {
    return null;
  }
}

/**
 * Where the browser comes back to (accounts/return-place.ts): `saves` (the Saves page, the default), `briefing:<scenario id>` or `room:<room code>`. The desktop's sign-in has no address to return to (the player types the code its page shows),
 * so it sends no place.
 */
export type ReturnPlace = "saves" | "lobby" | `briefing:${string}` | `room:${string}`;

async function begin(io: AccountIo, provider: Provider, adding: boolean, link: string | null, place: ReturnPlace = "saves"): Promise<Say | null> {
  const pkce = await makePkce(io);
  if (!pkce) return failed("This device cannot start a sign-in: it has no secure random source.");
  await io.pending.keep({ verifier: pkce.verifier, provider, returnKind: io.returnKind, adding, startedAt: io.now() });
  setState(io, { kind: "signing-in", provider, returnKind: io.returnKind, adding });
  const query = new URLSearchParams({ challenge: pkce.challenge, return: io.returnKind });
  if (link !== null) query.set("link", link);
  if (place !== "saves" && io.returnKind !== "poll") query.set("place", place);
  try {
    await io.open(`${accountOrigin()}/sign-in/${provider}?${query}`);
    return null;
  } catch {
    await io.pending.take();
    await settle(io);
    return failed("The browser could not be opened.");
  }
}

/** Opens the provider's sign-in. Nothing is said while the browser is open; the page reads the session store. */
export const signIn = (io: AccountIo, provider: Provider, place: ReturnPlace = "saves"): Promise<Say | null> => begin(io, provider, false, null, place);

/** Adds the other provider to the account that is signed in: the server's one-use link code, then the same sign-in with it. */
export async function addProvider(io: AccountIo, provider: Provider): Promise<Say | null> {
  const link = await makeLink(io);
  if (!link.ok) return failed(refusalText(link.refusal.reason, link.refusal.retryAfter));
  return begin(io, provider, true, link.value.code);
}

// The record after a grant: a session keeps the token and the label (and no sync state), a link keeps the providers, a conflict keeps nothing until the player answers.
async function keep(io: AccountIo, grant: Grant): Promise<Say | null> {
  if (grant.kind === "conflict") {
    setState(io, { kind: "joining", ticket: grant.ticket, expiresAt: grant.expiresAt, label: grant.label, provider: grant.provider, providers: grant.providers, mine: grant.mine, other: grant.other });
    // The join row says what it asks (settings/online-save/join.tsx), so no sentence is added under it.
    return null;
  }
  try {
    // A new session starts from no sync state: the revision and the marker of an earlier account's online save would read as this account's.
    if (grant.kind === "session") forgetLivePosts();
    if (grant.kind === "session") await io.tokens.merge({ ...NO_SESSION, token: grant.token, expiresAt: grant.expiresAt, label: grant.label, provider: grant.provider, providers: grant.providers });
    else await io.tokens.merge({ providers: grant.providers });
  } catch {
    await settle(io);
    return failed("This device cannot keep the sign-in. The browser may block its storage.");
  }
  await settle(io);
  return said(grant.kind === "session" ? wordsNow().acctSignedIn : providerAdded(grant.provider));
}

// Whether a failed collection leaves the sign-in waiting: a wrong code, a network that failed and a rate limit can be tried again; anything else ends it.
const retryable = (result: Extract<ApiResult<Grant>, { ok: false }>): boolean => ["not_ready", "offline", "timeout", "rate_limited"].includes(result.refusal.reason);

/**
 * Finishes the sign-in with the claim the browser handed back (the address's `claim`, or the code the player typed). The sign-in that waits is read, not taken: a wrong code leaves it for
 * another try, and the server deletes the grant itself after a few wrong ones, so the player starts again.
 */
export async function finishSignIn(io: AccountIo, claim: string): Promise<Say | null> {
  const pending = await io.pending.peek();
  if (!pending) {
    await settle(io);
    return failed(wordsNow().acctNoSignInWaiting);
  }
  const result = await collectGrant(io, pending.verifier, claim);
  if (!result.ok) {
    if (!retryable(result)) {
      await io.pending.take();
      await settle(io);
    }
    // A 409 on a collection is a link the account cannot take (it has a sign-in of that provider already), not an online save that changed.
    return failed(result.refusal.reason === "conflict" ? providerTaken(pending.provider) : refusalText(result.refusal.reason, result.refusal.retryAfter));
  }
  await io.pending.take();
  return keep(io, result.value);
}

/** Drops a sign-in that waits, or a join the player does not answer, and goes back to what the device holds. */
export async function cancelSignIn(io: AccountIo): Promise<Say> {
  await io.pending.take();
  await settle(io);
  return said(wordsNow().acctSignInCancelled);
}

/** The player's answer to a join: which online save stays. The server moves the identity and deletes the other account. */
export async function join(io: AccountIo, ticket: string, keepSave: "mine" | "theirs"): Promise<Say> {
  const result = await joinAccounts(io, ticket, keepSave);
  if (!result.ok) {
    if (result.refusal.reason === "not_found") await settle(io);
    return failed(refusalText(result.refusal.reason, result.refusal.retryAfter));
  }
  await io.tokens.merge({ providers: result.value.providers });
  await settle(io);
  return said(wordsNow().acctJoined);
}

/** Signs out: the server forgets the session if it can be reached, and the device forgets everything either way. The saves on the device and the online save stay. */
export async function signOut(io: AccountIo): Promise<Say> {
  await endOnServer(io);
  forgetLivePosts();
  await io.tokens.clear();
  setState(io, { kind: "signed-out" });
  return said(wordsNow().acctSignedOut);
}

/** Deletes the account and the online save on the server, then everything the device kept. The device keeps its own saves. A failed call changes nothing. */
export async function deleteAccount(io: AccountIo): Promise<Say> {
  const result = await removeAccount(io);
  if (!result.ok) return failed(refusalText(result.refusal.reason, result.refusal.retryAfter));
  forgetLivePosts();
  await io.tokens.clear();
  setState(io, { kind: "signed-out" });
  return said(wordsNow().acctDeleted);
}
