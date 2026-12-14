// The online save: `GET /save` (its facts), `PUT /save` (replace it), `GET /save/file` and `GET /save/previous` (the file and the safety copy). Each call needs a session.
import { limited, signedIn, type SignedIn } from "./auth.ts";
import { MAX_SAVE_BYTES } from "./limits.ts";
import { shareGames } from "./save-games.ts";
import { declaredLength, fail, json, readCapped } from "./http.ts";
import { startsAsSqlite } from "./sqlite.ts";
import { putSave, readFacts, readFile, type UploadMeta } from "./store-saves.ts";

const CLIENT = /^[A-Za-z0-9 ._-]{1,32}$/;
const APP_VERSION = /^[A-Za-z0-9._+-]{1,32}$/;

export const getFacts = signedIn(async ({ env, session, now }) => json({ save: await readFacts(env.DB, session.accountId, now) }));

interface Query {
  /** The revision the device last synced with, null when it never did. */
  base: string | null;
  meta: UploadMeta;
}

function readQuery({ url, now }: SignedIn): Query | Response {
  const params = url.searchParams;
  const base = params.get("base");
  const changedAt = Number(params.get("changedAt"));
  const client = params.get("client") ?? "";
  const appVersion = params.get("appVersion") ?? "";
  if (!base || base.length > 100) return fail(400, "bad_request", "base is the revision the device last synced with, or none");
  if (!Number.isInteger(changedAt) || changedAt < 0) return fail(400, "bad_request", "changedAt is the device's time of last change, in milliseconds since 1970");
  if (!CLIENT.test(client) || !APP_VERSION.test(appVersion)) return fail(400, "bad_request", "client and appVersion are short plain text");
  return { base: base === "none" ? null : base, meta: { changedAt: Math.min(changedAt, now), client, appVersion } };
}

/**
 * Replaces the online save with the request body, a backup file. The query names `base` (the revision the device last synced with, or `none`), `changedAt` (the device's time of last
 * change; a time ahead of the server's clock is clamped to it), `client` and `appVersion`. A device that asked the player whether to replace online changes names the revision the question showed as `base`, so an online save that changed after the question is a 409 with the current facts, like any other revision.
 */
export const putFile = signedIn(async (call) => {
  const refused = await limited(call, "upload");
  if (refused) return refused;
  const query = readQuery(call);
  if (query instanceof Response) return query;
  // The length is declared first, so a missing or too large one is refused before a byte is read; the stream is then read with the same cap.
  const declared = declaredLength(call.request);
  if (declared === null) return fail(411, "bad_request", "The request needs a content-length");
  if (declared > MAX_SAVE_BYTES) return fail(413, "too_large", `The save is over ${MAX_SAVE_BYTES} bytes`);
  const read = await readCapped(call.request, MAX_SAVE_BYTES);
  if (!read) return fail(413, "too_large", `The save is over ${MAX_SAVE_BYTES} bytes`);
  const bytes = read;
  if (!startsAsSqlite(bytes.subarray(0, 16))) return fail(422, "not_a_backup", "The file is not a backup: it does not start as a SQLite database");
  const result = await putSave(call.env, call.session.accountId, bytes, query.meta, query.base, false, call.now);
  if (!result.ok && result.gone) return fail(401, "unauthorized", "Sign in again: the account was deleted");
  if (!result.ok) return fail(409, "conflict", "The online save is at another revision: ask the player which to keep", { save: result.current });
  // The answer is decided: the games of the file stored are read after it goes (save-games.ts), and nothing of that work reaches it.
  call.after(shareGames(call.env, bytes));
  return json({ save: result.save });
});

function download(which: "current" | "previous") {
  return signedIn(async (call) => {
    const refused = await limited(call, "download");
    if (refused) return refused;
    const file = await readFile(call.env, call.session.accountId, which, call.now);
    if (!file) return fail(404, "not_found", which === "current" ? "There is no online save" : "There is no safety copy");
    const headers = {
      "content-type": "application/octet-stream",
      "cache-control": "no-store",
      "x-revision": file.revision,
      "x-changed-at": String(file.changedAt),
      "x-client": file.client,
      "x-app-version": file.appVersion,
    };
    return new Response(file.bytes, { status: 200, headers });
  });
}

export const getFile = download("current");
export const getPrevious = download("previous");
