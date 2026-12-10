// The account's copy of the feats (migrations/0005_feats.sql): the union of what its devices sent, each with the earliest date. A row is only added or moved earlier; the account's deletion
// (store-accounts.ts, `accountRows`) is the only thing that removes one. The reads at the end are what a later reader of the table (the Discord post, `/feats`) calls.
import type { D1Db, D1Statement } from "./env.ts";

export interface FeatRow {
  id: string;
  earnedAt: number;
}

/**
 * Adds the rows to the account (the earlier date wins, an existing row is never replaced by a later one) and records the time of the request. The insert selects from `accounts`, so an
 * account deleted meanwhile takes no row. Returns false when the account is gone.
 */
export async function mergeFeats(db: D1Db, accountId: string, rows: readonly FeatRow[], now: number): Promise<boolean> {
  const statements: D1Statement[] = rows.map((row) =>
    db
      .prepare("INSERT INTO feats (account_id, feat_id, earned_at) SELECT id, ?, ? FROM accounts WHERE id = ? ON CONFLICT (account_id, feat_id) DO UPDATE SET earned_at = MIN(earned_at, excluded.earned_at)")
      .bind(row.id, row.earnedAt, accountId),
  );
  statements.push(db.prepare("INSERT INTO feat_syncs (account_id, synced_at) SELECT id, ? FROM accounts WHERE id = ? ON CONFLICT (account_id) DO UPDATE SET synced_at = excluded.synced_at").bind(now, accountId));
  const results = (await db.batch(statements)) as { meta: { changes: number } }[];
  return (results.at(-1)?.meta.changes ?? 0) > 0;
}

/** Every feat the account holds with its earliest date, in the order they were first earned. */
export async function listFeats(db: D1Db, accountId: string): Promise<FeatRow[]> {
  const rows = await db.prepare("SELECT feat_id, earned_at FROM feats WHERE account_id = ? ORDER BY earned_at, feat_id").bind(accountId).all<{ feat_id: string; earned_at: number }>();
  return rows.results.map((row) => ({ id: row.feat_id, earnedAt: row.earned_at }));
}

/** When a device last sent this account something (a save or feat rows), in the server's clock, or null when none ever did. */
export async function lastUpload(db: D1Db, accountId: string): Promise<number | null> {
  const row = await db
    .prepare("SELECT MAX(COALESCE((SELECT uploaded_at FROM saves WHERE account_id = ?1), 0), COALESCE((SELECT synced_at FROM feat_syncs WHERE account_id = ?1), 0)) AS at")
    .bind(accountId)
    .first<{ at: number | null }>();
  return row?.at ? row.at : null;
}

/** The statement that folds the feats of an account that is about to be joined into another into it, keeping the earlier date. */
export function foldFeats(db: D1Db, from: string, into: string): D1Statement {
  return db
    .prepare("INSERT INTO feats (account_id, feat_id, earned_at) SELECT ?, feat_id, earned_at FROM feats WHERE account_id = ? ON CONFLICT (account_id, feat_id) DO UPDATE SET earned_at = MIN(feats.earned_at, excluded.earned_at)")
    .bind(into, from);
}
