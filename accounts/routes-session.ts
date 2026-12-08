// The session routes: `POST /session` trades the app's PKCE verifier for the result of a callback, `GET /session` says who is signed in, `POST /session/link` makes the one-use code
// that adds a second provider, and `DELETE /session` signs out.
import { limited, signedIn, type Call } from "./auth.ts";
import { sha256url, unseal } from "./encode.ts";
import { fail, json, readObject } from "./http.ts";
import { createLink, createSession, deleteSession, providersOf } from "./store-accounts.ts";
import { createJoin, takeGrant } from "./store-pending.ts";
import { readFacts } from "./store-saves.ts";

/** A PKCE verifier (RFC 7636): 43 to 128 characters of the unreserved set. */
const VERIFIER = /^[A-Za-z0-9_-]{43,128}$/;

/**
 * The grant is collected only with the verifier and the claim: the code the callback handed to the browser that finished the sign-in (in the address back to the app, or on the page of the
 * `poll` kind). A verifier alone, which a person who started the sign-in for someone else holds, gets nothing. The answer's `kind` is:
 * `session` (a token for the account), `linked` (the identity was added to the account of the session that asked for the link code; no token) or `conflict` (the identity has an
 * account of its own; nothing is joined: the answer holds both accounts' saves and a `ticket` for `POST /account/join`). Until the callback has run, for a verifier no sign-in made and for a claim that is missing or wrong
 * (it counts against the grant), the answer is the same 404 `not_ready`, so a poll learns nothing about other sign-ins.
 */
export async function createFromGrant({ env, request, now }: Call): Promise<Response> {
  const body = await readObject(request);
  const verifier = typeof body?.["verifier"] === "string" ? body["verifier"] : "";
  if (!VERIFIER.test(verifier)) return fail(400, "bad_request", "verifier is 43 to 128 characters of A-Z a-z 0-9 - _");
  const claim = typeof body?.["claim"] === "string" ? body["claim"].slice(0, 128) : "";
  const grant = await takeGrant(env.DB, await sha256url(verifier), claim, now);
  if (!grant) return fail(404, "not_ready", "No sign-in has finished for this verifier");
  const label = env.GRANT_KEY ? await unseal(env.GRANT_KEY, grant.labelSealed) : null;
  if (label === null) return fail(503, "unavailable", "The sign-in cannot be read: sign in again");
  const providers = await providersOf(env.DB, grant.accountId);
  if (grant.kind === "session") {
    const session = await createSession(env.DB, grant.accountId, now);
    return json({ kind: "session", token: session.token, expiresAt: session.expiresAt, label, provider: grant.provider, providers });
  }
  if (grant.kind === "linked" || !grant.otherAccountId) return json({ kind: "linked", label, provider: grant.provider, providers });
  const join = await createJoin(env.DB, grant.accountId, grant.otherAccountId, now);
  const [mine, other] = await Promise.all([readFacts(env.DB, grant.accountId, now), readFacts(env.DB, grant.otherAccountId, now)]);
  return json({ kind: "conflict", ticket: join.ticket, expiresAt: join.expiresAt, label, provider: grant.provider, providers, mine, other });
}

export const whoAmI = signedIn(async ({ env, session }) => json({ providers: await providersOf(env.DB, session.accountId), expiresAt: session.expiresAt }));

export const makeLink = signedIn(async (call) => {
  const refused = await limited(call, "link");
  if (refused) return refused;
  return json(await createLink(call.env.DB, call.session.accountId, call.now));
});

export const signOut = signedIn(async ({ env, session }) => {
  await deleteSession(env.DB, session.tokenHash);
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
});
