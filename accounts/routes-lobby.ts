// The public tables' list and the invite page's preview (docs/architecture.md, Accounts, Public tables; docs/plans/online-multiplayer.md, 10). `GET /rooms/public` is for a signed-in player and is the lobby's one read: the
// app asks it every few seconds while the lobby shows. `GET /rooms/preview?code=` has no sign-in, for the invite page of a phone's browser: it answers the scenario, difficulty, host name and heroes of a room that is not
// closed, and nothing else. Both read the table of rooms (store-lobby.ts) and never name an account.
import { limited, signedIn, type Call } from "./auth.ts";
import { fail, json } from "./http.ts";
import { RATES } from "./limits.ts";
import { countRequest } from "./rates.ts";
import { isRoomCode } from "./room-code.ts";
import { banHash } from "./store-chat.ts";
import { listPublic, previewOf } from "./store-lobby.ts";

/**
 * `{ now, tables: [{ code, state, scenarioId, difficulty, startingResources?, host: { publicId, displayName }, guest, heroes, threat, options, engine, createdAt, updatedAt }] }`: `now` is the server's clock, so "waits 4 min" does not depend on the device's. */
export const getPublic = signedIn(async (call) => {
  const refused = await limited(call, "lobby");
  if (refused) return refused;
  return json({ now: call.now, tables: await listPublic(call.env.DB, call.session.accountId, call.now, call.url.searchParams.get("resources") === "1") });
});

/** The count of the caller: a keyed hash of its address (`CF-Connecting-IP`) under the moderation key, kept in `rates` for the minute. Null when the request names no address or the Worker holds no key. */
async function callerKey(call: Call): Promise<string | null> {
  const address = call.request.headers.get("cf-connecting-ip");
  const key = call.env.BAN_KEY;
  return address && key ? `preview-${await banHash(key, "address", address)}` : null;
}

async function overPreviewRate(call: Call, code: string): Promise<Response | null> {
  const caller = await callerKey(call);
  // The caller's own count comes first, so one client that floods the preview is refused before it uses up the count of all callers.
  const counts: (readonly [string, "previewAll" | "previewCaller" | "previewCode"])[] = [...(caller ? ([[caller, "previewCaller"]] as const) : []), ["preview-all", "previewAll"], [`preview-${code}`, "previewCode"]];
  for (const [key, kind] of counts) {
    const rate = await countRequest(call.env.DB, key, kind, call.now);
    if (rate.ok) continue;
    const response = fail(429, "rate_limited", `At most ${RATES[kind].max} previews in each window: try again later`);
    response.headers.set("retry-after", String(rate.retryAfter));
    return response;
  }
  return null;
}

/** `{ scenarioId, difficulty, hostName, heroes, threat }`, or 404 `not_found` for a code that names no room or a closed one. The code is 128 random bits, so a count for all previews and one for each code bound a guess. */
export async function getPreview(call: Call): Promise<Response> {
  const code = call.url.searchParams.get("code");
  if (!isRoomCode(code)) return fail(400, "bad_request", "code is the room code");
  const refused = await overPreviewRate(call, code);
  if (refused) return refused;
  const preview = await previewOf(call.env.DB, code, call.url.searchParams.get("resources") === "1");
  return preview ? json(preview) : fail(404, "not_found", "No such table");
}
