// `POST /feats`: the device sends the feats it holds and gets the account's (docs/architecture.md, Accounts). The server keeps the union with the earlier date of each and deletes nothing.
// A row is `{ id, earnedAt }`. An id the server does not know (feat-ids.ts) is left out and a date is moved into the range the server accepts, so the app cannot store other text or an impossible time.
import { limited, signedIn } from "./auth.ts";
import { FEAT_IDS } from "./feat-ids.ts";
import { fail, json, readObject } from "./http.ts";
import { FEAT_EPOCH, MAX_FEAT_ROWS, MAX_FEATS_BODY } from "./limits.ts";
import { listFeats, mergeFeats, type FeatRow } from "./store-feats.ts";

/** The valid rows of a body, or null when it is not `{ feats: [{ id: string, earnedAt: integer }, ...] }` with at most MAX_FEAT_ROWS rows. */
function readRows(body: Record<string, unknown> | null, now: number): FeatRow[] | null {
  const list = body?.["feats"];
  if (!Array.isArray(list) || list.length > MAX_FEAT_ROWS) return null;
  const earliest = new Map<string, number>();
  for (const item of list as unknown[]) {
    if (typeof item !== "object" || item === null || Array.isArray(item)) return null;
    const { id, earnedAt } = item as Record<string, unknown>;
    if (typeof id !== "string" || typeof earnedAt !== "number" || !Number.isSafeInteger(earnedAt) || earnedAt < 0) return null;
    if (!FEAT_IDS.has(id)) continue;
    const at = Math.min(now, Math.max(FEAT_EPOCH, earnedAt));
    earliest.set(id, Math.min(earliest.get(id) ?? at, at));
  }
  return [...earliest].map(([id, earnedAt]) => ({ id, earnedAt }));
}

export const postFeats = signedIn(async (call) => {
  const refused = await limited(call, "feats");
  if (refused) return refused;
  const rows = readRows(await readObject(call.request, MAX_FEATS_BODY), call.now);
  if (!rows) return fail(400, "bad_request", `Send { feats: [{ id, earnedAt }] }, at most ${MAX_FEAT_ROWS} rows`);
  const db = call.env.DB;
  if (!(await mergeFeats(db, call.session.accountId, rows, call.now))) return fail(401, "unauthorized", "Sign in again: the account was deleted");
  return json({ feats: await listFeats(db, call.session.accountId) });
});
