// The browser routes of a sign-in: `GET /sign-in/<provider>` sends the browser to the provider with a sealed state (nothing is stored yet), and `GET /callback/<provider>` checks the state, trades the code
// for the player's identity and leaves a one-use grant under the app's PKCE challenge (no account is made yet, and a link adds nothing). The browser then goes back to the app by the `return` kind; no
// token, no grant and no label is in that address: the app collects them with `POST /session` and its verifier (routes-session.ts). Before a code or a claim goes to an app (the `poll` and `app`
// kinds), a page says what the sign-in permits and `POST /continue` gives it (`proceed`).
import type { Call } from "./auth.ts";
import { webOrigin } from "./cors.ts";
import { APP_SCHEME, type Env } from "./env.ts";
import { randomId, seal, shortCode } from "./encode.ts";
import { readCapped, redirect } from "./http.ts";
import { codePage, confirmPage, errorPage, PAGE_LINES } from "./pages.ts";
import { isOwnerState, ownerCallback } from "./routes-owner.ts";
import { authorizeUrl, credentialsOf, exchange, type Provider } from "./providers.ts";
import { placeRoute, readPlace, type Place } from "./return-place.ts";
import { takeLink } from "./store-accounts.ts";
import { isReturnKind, openGo, openState, putGrant, sealGo, sealState, spendState, type Grant, type ReturnKind } from "./store-pending.ts";

/** A PKCE challenge: the base64url of a SHA-256 (RFC 7636, S256), 43 characters. */
const CHALLENGE = /^[A-Za-z0-9_-]{43}$/;

/**
 * Where the browser goes back to: the web app's origin or the app's scheme with the route of the sign-in's place (the Saves page when it has none), or the page that shows the short code. The address is built from
 * the fixed origin and scheme and a route that `placeRoute` made from validated parts: no address comes from the request. `claim` is the code of a finished sign-in, which the app sends with its verifier
 * (routes-session.ts); none for a sign-in that was refused or failed.
 */
function backTo(env: Env, kind: ReturnKind, claim: string | null, place: Place | null): Response {
  if (kind === "poll") return codePage(claim);
  const to = `${kind === "app" ? APP_SCHEME : `${webOrigin(env)}/`}${placeRoute(place)}`;
  return redirect(claim ? `${to}?claim=${claim}` : to);
}

export async function signIn({ env, url, now }: Call, provider: Provider): Promise<Response> {
  const challenge = url.searchParams.get("challenge") ?? "";
  const kind = url.searchParams.get("return");
  const code = url.searchParams.get("link");
  const credentials = credentialsOf(env, provider);
  if (!credentials || !env.GRANT_KEY) return errorPage(503, PAGE_LINES.unavailable);
  if (!CHALLENGE.test(challenge)) return errorPage(400, PAGE_LINES.invalid);
  if (!isReturnKind(kind)) return errorPage(400, PAGE_LINES.invalid);
  if (kind === "web" && !webOrigin(env)) return errorPage(503, PAGE_LINES.unavailable);
  const linkAccountId = code === null ? null : await takeLink(env.DB, code, now);
  if (code !== null && !linkAccountId) return errorPage(400, PAGE_LINES.expired);
  // A place from outside the list is no place: the browser goes back to the Saves page, as a sign-in without `place` does.
  const place = kind === "poll" ? null : readPlace(url.searchParams.get("place"));
  const state = await sealState(env.GRANT_KEY, { provider, challenge, returnKind: kind, linkAccountId, place }, now);
  return redirect(authorizeUrl(provider, credentials.id, `${url.origin}/callback/${provider}`, state));
}

export async function callback(call: Call, provider: Provider): Promise<Response> {
  const { env, url, now } = call;
  const credentials = credentialsOf(env, provider);
  const state = url.searchParams.get("state");
  if (!credentials || !env.GRANT_KEY) return errorPage(503, PAGE_LINES.unavailable);
  // The owner's statistics page signs in through this same Discord callback with a state of its own kind (routes-owner.ts).
  if (provider === "discord" && state && (await isOwnerState(env, state, now))) return ownerCallback(call, state);
  const pending = state ? await openState(env.GRANT_KEY, state, now) : null;
  if (!state || !pending || pending.provider !== provider) return errorPage(400, PAGE_LINES.expired);
  // The state is spent before anything is asked of the provider, in one insert that only one callback wins: a state gives at most one exchange of a code, however many callbacks name it.
  if (!(await spendState(env.DB, state, now))) return errorPage(400, PAGE_LINES.expired);
  const code = url.searchParams.get("code");
  // The player said no at the provider, or the provider failed: the app collects no grant and stays signed out.
  if (url.searchParams.has("error") || !code) return backTo(env, pending.returnKind, null, pending.place);
  const identity = await exchange(provider, credentials, code, `${url.origin}/callback/${provider}`, now);
  if (!identity) return backTo(env, pending.returnKind, null, pending.place);

  // Nothing about an account is made or changed here: whoever finishes this callback may not be the person who asked for the sign-in, so an account is found or made, and a link adds its
  // identity, only when the app collects the grant with its verifier and claim (routes-session.ts). A sign-in that nobody collects leaves one expiring grant and no account.
  const grant: Omit<Grant, "labelSealed"> = { kind: pending.linkAccountId ? "link" : "session", provider, accountId: pending.linkAccountId ?? "", providerId: identity.providerId };
  // A long random claim goes in the address back to the web app or the phone; the desktop's page shows a short one for the player to type.
  const claim = pending.returnKind === "poll" ? shortCode() : randomId(32);
  if (!(await putGrant(env.DB, pending.challenge, { ...grant, labelSealed: await seal(env.GRANT_KEY, identity.label) }, claim, now))) return errorPage(409, PAGE_LINES.finished);
  if (pending.returnKind === "web") return backTo(env, "web", claim, pending.place);
  // The phone's link and the desktop's code give the sign-in to an app. A person can be sent here by another, so the page asks first, and the claim is in the page only as a sealed value.
  const value = await sealGo(env.GRANT_KEY, pending.returnKind, claim, pending.place, now);
  return confirmPage({ value, kind: pending.returnKind, provider, link: grant.kind === "link" });
}

/** The Continue button of the confirm page: `POST /continue` with the sealed value gives the claim to the app (the redirect) or to the person (the code page). A link to this route alone does nothing. */
export async function proceed({ env, request, now }: Call): Promise<Response> {
  const body = await readCapped(request, 2048);
  const value = body ? new URLSearchParams(new TextDecoder().decode(body)).get("value") : null;
  const go = value && env.GRANT_KEY ? await openGo(env.GRANT_KEY, value, now) : null;
  if (!go) return errorPage(400, PAGE_LINES.expired);
  return go.kind === "poll" ? codePage(go.claim) : redirect(`${APP_SCHEME}${placeRoute(go.place)}?claim=${go.claim}`, 303);
}
