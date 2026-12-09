// The browser routes of a sign-in: `GET /sign-in/<provider>` sends the browser to the provider with a sealed state (nothing is stored yet), and `GET /callback/<provider>` checks the state, trades the code
// for the player's identity and leaves a one-use grant under the app's PKCE challenge (no account is made yet, and a link adds nothing). The browser then goes back to the app by the `return` kind; no
// token, no grant and no label is in that address: the app collects them with `POST /session` and its verifier (routes-session.ts). Before a code or a claim goes to an app (the `poll` and `app`
// kinds), a page says what the sign-in permits and `POST /continue` gives it (`proceed`).
import type { Call } from "./auth.ts";
import { webOrigin } from "./cors.ts";
import { APP_RETURN, type Env } from "./env.ts";
import { randomId, seal, shortCode, unseal } from "./encode.ts";
import { GRANT_MS } from "./limits.ts";
import { fail, readCapped, redirect } from "./http.ts";
import { codePage, confirmPage } from "./pages.ts";
import { authorizeUrl, credentialsOf, exchange, type Provider } from "./providers.ts";
import { takeLink } from "./store-accounts.ts";
import { isReturnKind, openState, putGrant, sealState, spendState, type Grant, type ReturnKind } from "./store-pending.ts";

/** A PKCE challenge: the base64url of a SHA-256 (RFC 7636, S256), 43 characters. */
const CHALLENGE = /^[A-Za-z0-9_-]{43}$/;

/**
 * Where the browser goes back to: the web app's Saves page, the app's scheme, or the page that shows the short code. A fixed set: no address comes from the request. `claim` is the code
 * of a finished sign-in, which the app sends with its verifier (routes-session.ts); none for a sign-in that was refused or failed.
 */
function backTo(env: Env, kind: ReturnKind, claim: string | null): Response {
  if (kind === "poll") return codePage(claim);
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
  const state = await sealState(env.GRANT_KEY, { provider, challenge, returnKind: kind, linkAccountId }, now);
  return redirect(authorizeUrl(provider, credentials.id, `${url.origin}/callback/${provider}`, state));
}

export async function callback({ env, url, now }: Call, provider: Provider): Promise<Response> {
  const credentials = credentialsOf(env, provider);
  const state = url.searchParams.get("state");
  if (!credentials || !env.GRANT_KEY) return fail(503, "unavailable", `Signing in with ${provider} is not set up on this server`);
  const pending = state ? await openState(env.DB, env.GRANT_KEY, state, now) : null;
  if (!state || !pending || pending.provider !== provider) return fail(400, "bad_request", "The sign-in is unknown, already used or expired");
  const code = url.searchParams.get("code");
  // The player said no at the provider, or the provider failed: the app collects no grant and stays signed out.
  if (url.searchParams.has("error") || !code) return backTo(env, pending.returnKind, null);
  const identity = await exchange(provider, credentials, code, `${url.origin}/callback/${provider}`, now);
  if (!identity) return backTo(env, pending.returnKind, null);
  // The provider proved an identity: the state is spent now, so the same address cannot make a second grant. Until here the sign-in held no row.
  await spendState(env.DB, state, now);

  // Nothing about an account is made or changed here: whoever finishes this callback may not be the person who asked for the sign-in, so an account is found or made, and a link adds its
  // identity, only when the app collects the grant with its verifier and claim (routes-session.ts). A sign-in that nobody collects leaves one expiring grant and no account.
  const grant: Omit<Grant, "labelSealed"> = { kind: pending.linkAccountId ? "link" : "session", provider, accountId: pending.linkAccountId ?? "", providerId: identity.providerId };
  // A long random claim goes in the address back to the web app or the phone; the desktop's page shows a short one for the player to type.
  const claim = pending.returnKind === "poll" ? shortCode() : randomId(32);
  if (!(await putGrant(env.DB, pending.challenge, { ...grant, labelSealed: await seal(env.GRANT_KEY, identity.label) }, claim, now))) return fail(409, "conflict", "A sign-in for this challenge has finished already: start again");
  if (pending.returnKind === "web") return backTo(env, "web", claim);
  // The phone's link and the desktop's code give the sign-in to an app. A person can be sent here by another, so the page asks first, and the claim is in the page only as a sealed value.
  const value = await seal(env.GRANT_KEY, JSON.stringify({ t: "go", k: pending.returnKind, c: claim, e: now + GRANT_MS }));
  return confirmPage({ value, kind: pending.returnKind, provider, link: grant.kind === "link" });
}

/** The Continue button of the confirm page: `POST /continue` with the sealed value gives the claim to the app (the redirect) or to the person (the code page). A link to this route alone does nothing. */
export async function proceed({ env, request, now }: Call): Promise<Response> {
  const body = await readCapped(request, 2048);
  const value = body ? new URLSearchParams(new TextDecoder().decode(body)).get("value") : null;
  const text = value && env.GRANT_KEY ? await unseal(env.GRANT_KEY, value) : null;
  let row: unknown = null;
  try {
    row = text === null ? null : JSON.parse(text);
  } catch {
    row = null;
  }
  const { t, k, c, e } = typeof row === "object" && row !== null ? (row as Record<string, unknown>) : {};
  if (t !== "go" || (k !== "app" && k !== "poll") || typeof c !== "string" || typeof e !== "number" || e <= now) return fail(400, "bad_request", "The sign-in page is unknown or expired: start the sign-in again");
  return k === "poll" ? codePage(c) : redirect(`${APP_RETURN}?claim=${c}`, 303);
}
