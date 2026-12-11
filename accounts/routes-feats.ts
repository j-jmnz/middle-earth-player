// `POST /feats`: the device sends the feats it holds and gets the account's (docs/architecture.md, Accounts). The server keeps the union of the feats with the earlier date of each and deletes nothing.
// A row is `{ id, earnedAt }`. An id the server does not know (feat-ids.ts) is left out and a date is moved into the range the server accepts, so the app cannot store other text or an impossible time.
// The body may also hold `printed: [{ id, tickedAt }]`, the printed achievements the player's save holds: when it is there the account's set becomes exactly that (an untick leaves), when it is absent
// (an older app, or a device whose save is not the one kept) the set stays. The answer holds both lists.
import { limited, signedIn } from "./auth.ts";
import { FEAT_IDS } from "./feat-ids.ts";
import { fail, json, readObject } from "./http.ts";
import { FEAT_EPOCH, MAX_FEAT_ROWS, MAX_FEATS_BODY, MAX_PRINTED_ROWS } from "./limits.ts";
import { PRINTED_IDS } from "./share-ids.generated.ts";
import { listFeats, listPrinted, mergeFeats, type FeatRow, type PrintedRow } from "./store-feats.ts";

/** The earliest date of each known id in a list of `{ id, <dateKey> }`, or null when the list is not that shape or holds more than `max` rows. */
function readDated(list: unknown, dateKey: string, known: ReadonlySet<string>, max: number, now: number): Map<string, number> | null {
  if (!Array.isArray(list) || list.length > max) return null;
  const earliest = new Map<string, number>();
  for (const item of list as unknown[]) {
    if (typeof item !== "object" || item === null || Array.isArray(item)) return null;
    const row = item as Record<string, unknown>;
    const id = row["id"];
    const date = row[dateKey];
    if (typeof id !== "string" || typeof date !== "number" || !Number.isSafeInteger(date) || date < 0) return null;
    if (!known.has(id)) continue;
    const at = Math.min(now, Math.max(FEAT_EPOCH, date));
    earliest.set(id, Math.min(earliest.get(id) ?? at, at));
  }
  return earliest;
}

/** The valid rows of a body, or null when it is not `{ feats: [{ id: string, earnedAt: integer }, ...] }` with at most MAX_FEAT_ROWS rows. */
function readRows(body: Record<string, unknown> | null, now: number): FeatRow[] | null {
  const earliest = readDated(body?.["feats"], "earnedAt", FEAT_IDS, MAX_FEAT_ROWS, now);
  return earliest && [...earliest].map(([id, earnedAt]) => ({ id, earnedAt }));
}

/** The printed rows of a body: undefined when `printed` is absent, null when it is not a list of `{ id, tickedAt }` with at most MAX_PRINTED_ROWS rows. */
function readPrinted(body: Record<string, unknown> | null, now: number): PrintedRow[] | null | undefined {
  if (body === null || !("printed" in body)) return undefined;
  const earliest = readDated(body["printed"], "tickedAt", PRINTED_IDS, MAX_PRINTED_ROWS, now);
  return earliest && [...earliest].map(([id, tickedAt]) => ({ id, tickedAt }));
}

export const postFeats = signedIn(async (call) => {
  const refused = await limited(call, "feats");
  if (refused) return refused;
  const body = await readObject(call.request, MAX_FEATS_BODY);
  const rows = readRows(body, call.now);
  const printed = readPrinted(body, call.now);
  if (!rows || printed === null) return fail(400, "bad_request", `Send { feats: [{ id, earnedAt }], printed?: [{ id, tickedAt }] }, at most ${MAX_FEAT_ROWS} and ${MAX_PRINTED_ROWS} rows`);
  const db = call.env.DB;
  if (!(await mergeFeats(db, call.session.accountId, rows, call.now, printed))) return fail(401, "unauthorized", "Sign in again: the account was deleted");
  return json({ feats: await listFeats(db, call.session.accountId), printed: await listPrinted(db, call.session.accountId) });
});
