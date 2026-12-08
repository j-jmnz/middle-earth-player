// The two browser routes of a sign-in: `GET /sign-in/<provider>` sends the browser to the provider with a one-use state, and `GET /callback/<provider>` checks the state, trades the code
// for the player's identity, finds or makes the account (a link only records the identity) and leaves a one-use grant under the app's PKCE challenge. The browser then goes back to the app by the `return` kind; no
// token, no grant and no label is in that address: the app collects them with `POST /session` and its verifier (routes-session.ts).
import type { Call } from "./auth.ts";
import { webOrigin } from "./cors.ts";
import { APP_RETURN, type Env } from "./env.ts";
import { randomId, seal, shortCode } from "./encode.ts";
import { fail, goBackPage, redirect } from "./http.ts";
import { authorizeUrl, credentialsOf, exchange, type Provider } from "./providers.ts";
import { findOrMakeAccount, takeLink } from "./store-accounts.ts";
import { createState, isReturnKind, putGrant, takeState, type Grant, type ReturnKind } from "./store-pending.ts";

/** A PKCE challenge: the base64url of a SHA-256 (RFC 7636, S256), 43 characters. */
const CHALLENGE = /^[A-Za-z0-9_-]{43}$/;

/**
 * Where the browser goes back to: the web app's Saves page, the app's scheme, or the page that shows the short code. A fixed set: no address comes from the request. `claim` is the code
 * of a finished sign-in, which the app sends with its verifier (routes-session.ts); none for a sign-in that was refused or failed.
 */
function backTo(env: Env, kind: ReturnKind, claim: string | null): Response {
  if (kind === "poll") return goBackPage(claim);
  const to = kind === "app" ? APP_RETURN : `${webOrigin(env)}/settings/saves`;
  return redirect(claim ? `${to}?claim=${claim}` : to);
}

export async function signIn({ env, url, now }: Call, provider: Provider): Promise<Response> {
  const challenge = url.searchParams.get("challenge") ?? "";
  const kind = url.searchParams.get("return");
  const code = url.searchParams.get("link");
  const credentials = credentialsOf(env, provider);
  if (!credentials || !env.GRANT_KEY) return fail(503, "unavailable", `Signing in with ${provider} is not set up on this server`);
  if (!CHALLENGE.test(challenge)) return fail(400, "bad_request", "challenge is the base64url SHA-256 of the verifier");
  if (!isReturnKind(kind)) return fail(400, "bad_request", "return is web, app or poll");
  if (kind === "web" && !webOrigin(env)) return fail(503, "unavailable", "The web app's origin is not set on this server");
  const linkAccountId = code === null ? null : await takeLink(env.DB, code, now);
  if (code !== null && !linkAccountId) return fail(400, "bad_request", "The link code is unknown, used or expired");
  const state = await createState(env.DB, { provider, challenge, returnKind: kind, linkAccountId }, now);
  if (!state) return fail(503, "unavailable", "Too many sign-ins are waiting: try again in a few minutes");
  return redirect(authorizeUrl(provider, credentials.id, `${url.origin}/callback/${provider}`, state));
}

export async function callback({ env, url, now }: Call, provider: Provider): Promise<Response> {
  const credentials = credentialsOf(env, provider);
  const state = url.searchParams.get("state");
  if (!credentials || !env.GRANT_KEY) return fail(503, "unavailable", `Signing in with ${provider} is not set up on this server`);
  // The state is spent by this read, whatever comes next: a replayed callback finds nothing.
  const pending = state ? await takeState(env.DB, state, now) : null;
  if (!pending || pending.provider !== provider) return fail(400, "bad_request", "The sign-in is unknown, already used or expired");
  const code = url.searchParams.get("code");
  // The player said no at the provider, or the provider failed: the app collects no grant and stays signed out.
  if (url.searchParams.has("error") || !code) return backTo(env, pending.returnKind, null);
  const identity = await exchange(provider, credentials, code, `${url.origin}/callback/${provider}`, now);
  if (!identity) return backTo(env, pending.returnKind, null);

  // A link adds nothing here: whoever finishes this callback may not be the person who asked for the link, so the identity is added only when the app collects the grant with its
  // verifier and claim (routes-session.ts). Nothing about another account is looked up or prepared either.
  const grant: Omit<Grant, "labelSealed"> = pending.linkAccountId
    ? { kind: "link", provider, accountId: pending.linkAccountId, providerId: identity.providerId }
    : { kind: "session", provider, accountId: await findOrMakeAccount(env.DB, provider, identity.providerId, now), providerId: null };
  // A long random claim goes in the address back to the web app or the phone; the desktop's page shows a short one for the player to type.
  const claim = pending.returnKind === "poll" ? shortCode() : randomId(32);
  await putGrant(env.DB, pending.challenge, { ...grant, labelSealed: await seal(env.GRANT_KEY, identity.label) }, claim, now);
  return backTo(env, pending.returnKind, claim);
}
