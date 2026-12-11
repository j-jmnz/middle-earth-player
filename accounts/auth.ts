// The bearer token of a request: `Authorization: Bearer <token>`, looked up by its hash. No cookie is read or set.
import type { Env } from "./env.ts";
import { fail } from "./http.ts";
import { RATES, type RateKind } from "./limits.ts";
import { countRequest } from "./rates.ts";
import { sessionOf, type SessionRow } from "./store-accounts.ts";

/** What a route gets: the Worker's bindings, the request, its URL, the time the request began (read once, so a request has one clock) and `after`, which runs work once the response is sent. */
export interface Call {
  env: Env;
  request: Request;
  url: URL;
  now: number;
  /** Runs work that must not make the player wait (the Worker's `waitUntil`). The work catches its own failures. */
  after(work: Promise<unknown>): void;
}

export type SignedIn = Call & { session: SessionRow };

/** The live session of the request's bearer token, or null when there is none. */
export async function sessionIfAny(call: Call): Promise<SessionRow | null> {
  const header = call.request.headers.get("authorization") ?? "";
  const token = /^Bearer (\S+)$/.exec(header)?.[1];
  return token ? sessionOf(call.env.DB, token, call.now) : null;
}

/** The live session of the request, or the 401 to answer. */
export async function authenticate(call: Call): Promise<SessionRow | Response> {
  const session = await sessionIfAny(call);
  return session ?? fail(401, "unauthorized", "Sign in again: the session is missing, ended or expired");
}

/** A route that needs a session: the handler runs with it, or the 401 is the answer. */
export function signedIn(handler: (call: SignedIn) => Promise<Response>): (call: Call) => Promise<Response> {
  return async (call) => {
    const session = await authenticate(call);
    return session instanceof Response ? session : handler({ ...call, session });
  };
}

/** The 429 to answer when the account has used up the kind of request for this window, or null while it has not. */
export async function limited(call: SignedIn, kind: RateKind): Promise<Response | null> {
  const rate = await countRequest(call.env.DB, call.session.accountId, kind, call.now);
  if (rate.ok) return null;
  const response = fail(429, "rate_limited", `At most ${RATES[kind].max} requests of this kind in each window: try again later`);
  response.headers.set("retry-after", String(rate.retryAfter));
  return response;
}
