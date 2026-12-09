// The online save: one row in D1 for the facts, the files in R2 under `<account id>/<revision>`. A replacement writes the new file first, then moves the row to it, so a failure
// between the two leaves the old save whole. The file a replacement displaces stays as the safety copy until SAFETY_COPY_MS passes.
import type { D1Db, Env } from "./env.ts";
import { randomId } from "./encode.ts";
import { SAFETY_COPY_MS } from "./limits.ts";
import { accountExists } from "./store-accounts.ts";

/** What the server knows about a save, as `GET /save` answers it. */
export interface SaveFacts {
  revision: string;
  /** The time of the last change on the device that made the file (ms since 1970, the device's clock). */
  changedAt: number;
  size: number;
  client: string;
  appVersion: string;
  /** When the server stored it (ms since 1970, the server's clock). */
  uploadedAt: number;
  /** The file a replacement displaced, while it is kept. */
  previous: { changedAt: number; size: number; client: string; appVersion: string; uploadedAt: number; expiresAt: number } | null;
}

export interface UploadMeta {
  changedAt: number;
  client: string;
  appVersion: string;
}

interface Row {
  revision: string;
  changed_at: number;
  size: number;
  client: string;
  app_version: string;
  uploaded_at: number;
  prev_revision: string | null;
  prev_changed_at: number | null;
  prev_size: number | null;
  prev_client: string | null;
  prev_app_version: string | null;
  prev_uploaded_at: number | null;
  prev_expires_at: number | null;
}

const fileKey = (accountId: string, revision: string): string => `${accountId}/${revision}`;

function rowOf(db: D1Db, accountId: string): Promise<Row | null> {
  return db.prepare("SELECT * FROM saves WHERE account_id = ?").bind(accountId).first<Row>();
}

/** The safety copy of a row while it is kept. */
function keptCopy(row: Row, now: number): { revision: string; facts: NonNullable<SaveFacts["previous"]> } | null {
  const { prev_revision: revision, prev_changed_at: changedAt, prev_size: size, prev_client: client, prev_app_version: appVersion, prev_uploaded_at: uploadedAt, prev_expires_at: expiresAt } = row;
  if (revision === null || changedAt === null || size === null || client === null || appVersion === null || uploadedAt === null || expiresAt === null || expiresAt <= now) return null;
  return { revision, facts: { changedAt, size, client, appVersion, uploadedAt, expiresAt } };
}

function factsOf(row: Row, now: number): SaveFacts {
  return { revision: row.revision, changedAt: row.changed_at, size: row.size, client: row.client, appVersion: row.app_version, uploadedAt: row.uploaded_at, previous: keptCopy(row, now)?.facts ?? null };
}

/** The facts of the account's online save, or null when there is none. */
export async function readFacts(db: D1Db, accountId: string, now: number): Promise<SaveFacts | null> {
  const row = await rowOf(db, accountId);
  return row ? factsOf(row, now) : null;
}

export interface SavedFile {
  bytes: ArrayBuffer;
  revision: string;
  changedAt: number;
  client: string;
  appVersion: string;
}

/** The current file, or the safety copy while it is kept. Null when there is none. */
export async function readFile(env: Env, accountId: string, which: "current" | "previous", now: number): Promise<SavedFile | null> {
  const row = await rowOf(env.DB, accountId);
  if (!row) return null;
  const copy = which === "previous" ? keptCopy(row, now) : null;
  if (which === "previous" && !copy) return null;
  const revision = copy?.revision ?? row.revision;
  const object = await env.SAVES.get(fileKey(accountId, revision));
  if (!object) return null;
  const facts = copy?.facts ?? { changedAt: row.changed_at, client: row.client, appVersion: row.app_version };
  return { bytes: await object.arrayBuffer(), revision, changedAt: facts.changedAt, client: facts.client, appVersion: facts.appVersion };
}

/** `gone`: the account was deleted while the upload ran (the file is removed, nothing is kept). */
export type PutResult = { ok: true; save: SaveFacts } | { ok: false; current: SaveFacts | null; gone?: true };

/**
 * Stores `bytes` as the account's online save. `base` is the revision the device last synced with (null when it never did): the save is refused with the current facts when the
 * online save is at another revision, unless `replace` says the player chose to replace it. An account with no online save takes any upload. The file is written first and the row moved
 * to it after; a file whose row did not follow (another upload won, the account was deleted meanwhile, the write failed) is deleted again, so no file outlives its account.
 */
export async function putSave(env: Env, accountId: string, bytes: ArrayBuffer | Uint8Array, meta: UploadMeta, base: string | null, replace: boolean, now: number): Promise<PutResult> {
  const db = env.DB;
  if (!(await accountExists(db, accountId))) return { ok: false, current: null, gone: true };
  const old = await rowOf(db, accountId);
  if (old && !replace && base !== old.revision) return { ok: false, current: factsOf(old, now) };
  const revision = randomId(16);
  const key = fileKey(accountId, revision);
  await env.SAVES.put(key, bytes);
  const next = [revision, meta.changedAt, bytes.byteLength, meta.client, meta.appVersion, now] as const;
  let written: { meta: { changes: number } };
  try {
    written = old
      ? await db
          .prepare(
            `UPDATE saves SET revision = ?, changed_at = ?, size = ?, client = ?, app_version = ?, uploaded_at = ?,
               prev_revision = ?, prev_changed_at = ?, prev_size = ?, prev_client = ?, prev_app_version = ?, prev_uploaded_at = ?, prev_expires_at = ?
             WHERE account_id = ? AND revision = ?`,
          )
          .bind(...next, old.revision, old.changed_at, old.size, old.client, old.app_version, old.uploaded_at, now + SAFETY_COPY_MS, accountId, old.revision)
          .run()
      : await db
          .prepare("INSERT INTO saves (revision, changed_at, size, client, app_version, uploaded_at, account_id) SELECT ?, ?, ?, ?, ?, ?, id FROM accounts WHERE id = ? ON CONFLICT (account_id) DO NOTHING")
          .bind(...next, accountId)
          .run();
  } catch (error) {
    // The write failed (an account deleted since the check breaks the row's foreign key): the file is nobody's.
    await env.SAVES.delete(key);
    throw error;
  }
  if (written.meta.changes === 0) {
    // Another upload moved the row first, or the account was deleted: this file was never the save.
    await env.SAVES.delete(key);
    if (!(await accountExists(db, accountId))) return { ok: false, current: null, gone: true };
    const current = await rowOf(db, accountId);
    return { ok: false, current: current ? factsOf(current, now) : null };
  }
  // The file two replacements back is no longer anyone's safety copy.
  if (old?.prev_revision) await env.SAVES.delete(fileKey(accountId, old.prev_revision));
  const saved = await rowOf(db, accountId);
  if (!saved) {
    // The account was deleted between the write and this read: its files were listed before this one existed.
    await env.SAVES.delete(key);
    return { ok: false, current: null, gone: true };
  }
  return { ok: true, save: factsOf(saved, now) };
}

/** Every file of an account in the bucket, including any a failed upload left. */
export async function deleteFiles(env: Env, accountId: string): Promise<void> {
  let cursor: string | undefined;
  do {
    const page = await env.SAVES.list({ prefix: `${accountId}/`, ...(cursor ? { cursor } : {}) });
    if (page.objects.length > 0) await env.SAVES.delete(page.objects.map((object) => object.key));
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
}

/** Deletes the safety copies whose time has passed, for the Worker's scheduled run. */
export async function purgeSafetyCopies(env: Env, now: number): Promise<void> {
  const rows = await env.DB.prepare("SELECT account_id, prev_revision FROM saves WHERE prev_expires_at IS NOT NULL AND prev_expires_at <= ?").bind(now).all<{ account_id: string; prev_revision: string }>();
  for (const row of rows.results) {
    await env.SAVES.delete(fileKey(row.account_id, row.prev_revision));
    await env.DB
      .prepare("UPDATE saves SET prev_revision = NULL, prev_changed_at = NULL, prev_size = NULL, prev_client = NULL, prev_app_version = NULL, prev_uploaded_at = NULL, prev_expires_at = NULL WHERE account_id = ? AND prev_revision = ?")
      .bind(row.account_id, row.prev_revision)
      .run();
  }
}
