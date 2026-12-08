// The online save: `GET /save` (its facts), `PUT /save` (replace it), `GET /save/file` and `GET /save/previous` (the file and the safety copy). Each call needs a session.
import { limited, signedIn, type SignedIn } from "./auth.ts";
import { CLOCK_SKEW_MS, MAX_SAVE_BYTES } from "./limits.ts";
import { fail, json } from "./http.ts";
import { startsAsSqlite } from "./sqlite.ts";
import { putSave, readFacts, readFile, type UploadMeta } from "./store-saves.ts";

const CLIENT = /^[A-Za-z0-9 ._-]{1,32}$/;
const APP_VERSION = /^[A-Za-z0-9._+-]{1,32}$/;

export const getFacts = signedIn(async ({ env, session, now }) => json({ save: await readFacts(env.DB, session.accountId, now) }));

interface Query {
  /** The revision the device last synced with, null when it never did. */
  base: string | null;
  replace: boolean;
  meta: UploadMeta;
}

function readQuery({ url, now }: SignedIn): Query | Response {
  const params = url.searchParams;
  const base = params.get("base");
  const changedAt = Number(params.get("changedAt"));
  const client = params.get("client") ?? "";
  const appVersion = params.get("appVersion") ?? "";
  if (!base || base.length > 100) return fail(400, "bad_request", "base is the revision the device last synced with, or none");
  if (!Number.isInteger(changedAt) || changedAt < 0 || changedAt > now + CLOCK_SKEW_MS) return fail(400, "bad_request", "changedAt is the device's time of last change, in milliseconds since 1970");
  if (!CLIENT.test(client) || !APP_VERSION.test(appVersion)) return fail(400, "bad_request", "client and appVersion are short plain text");
  return { base: base === "none" ? null : base, replace: params.get("replace") === "1", meta: { changedAt, client, appVersion } };
}

/**
 * Replaces the online save with the request body, a backup file. The query names `base` (the revision the device last synced with, or `none`), `changedAt` (the device's time of last
 * change), `client`, `appVersion` and, when the player chose to replace online changes the device never had, `replace=1`. Another revision online is a 409 with the current facts.
 */
export const putFile = signedIn(async (call) => {
  const refused = await limited(call, "upload");
  if (refused) return refused;
  const query = readQuery(call);
  if (query instanceof Response) return query;
  const declared = Number(call.request.headers.get("content-length") ?? "0");
  if (declared > MAX_SAVE_BYTES) return fail(413, "too_large", `The save is over ${MAX_SAVE_BYTES} bytes`);
  const bytes = await call.request.arrayBuffer();
  if (bytes.byteLength > MAX_SAVE_BYTES) return fail(413, "too_large", `The save is over ${MAX_SAVE_BYTES} bytes`);
  if (!startsAsSqlite(new Uint8Array(bytes, 0, Math.min(bytes.byteLength, 16)))) return fail(422, "not_a_backup", "The file is not a backup: it does not start as a SQLite database");
  const result = await putSave(call.env, call.session.accountId, bytes, query.meta, query.base, query.replace, call.now);
  if (!result.ok) return fail(409, "conflict", "The online save is at another revision: ask the player which to keep", { save: result.current });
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
