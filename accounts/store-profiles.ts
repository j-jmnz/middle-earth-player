// The player's public side in D1 (migrations/0008_rooms.sql): the public id every message about a player carries, and the display name. The row is made on the first read of an account, so an account that
// exists before this table does has one the first time it asks. The provider's label never comes here.
import type { D1Db } from "./env.ts";
import { randomId } from "./encode.ts";
import { NAME_CHANGE_MS } from "./limits.ts";
import { nameKey } from "./name-rules.ts";

export interface Profile {
  accountId: string;
  /** 128 random bits (base64url), made once and never changed: not derived from the account id or a provider's id. */
  publicId: string;
  /** Null until the player picks one. */
  displayName: string | null;
  /** The time the name may change again, or null when it may now. */
  nextChangeAt: number | null;
}

interface ProfileRow {
  account_id: string;
  public_id: string;
  display_name: string | null;
  name_key: string | null;
  name_changed_at: number | null;
}

const COLUMNS = "account_id, public_id, display_name, name_key, name_changed_at";

function profileOf(row: ProfileRow, now: number): Profile {
  const next = row.name_changed_at === null ? null : row.name_changed_at + NAME_CHANGE_MS;
  return { accountId: row.account_id, publicId: row.public_id, displayName: row.display_name, nextChangeAt: next !== null && next > now ? next : null };
}

/** The profile of an account, made with a new public id when there is none. Two first reads at once find the one row the first made. */
export async function readProfile(db: D1Db, accountId: string, now: number): Promise<Profile> {
  const found = await db.prepare(`SELECT ${COLUMNS} FROM profiles WHERE account_id = ?`).bind(accountId).first<ProfileRow>();
  if (found) return profileOf(found, now);
  await db.prepare("INSERT INTO profiles (account_id, public_id) VALUES (?, ?) ON CONFLICT (account_id) DO NOTHING").bind(accountId, randomId(16)).run();
  const made = await db.prepare(`SELECT ${COLUMNS} FROM profiles WHERE account_id = ?`).bind(accountId).first<ProfileRow>();
  if (!made) throw new Error("the profile was not written");
  return profileOf(made, now);
}

/** The account that holds a public id, or null. The id never leaves the account server as an account id: this mapping stays here. */
/** A player's public id: 22 characters of the URL-safe alphabet. */
export const PUBLIC_ID = /^[A-Za-z0-9_-]{22}$/;

export async function accountOfPublicId(db: D1Db, publicId: string): Promise<string | null> {
  const row = await db.prepare("SELECT account_id FROM profiles WHERE public_id = ?").bind(publicId).first<{ account_id: string }>();
  return row?.account_id ?? null;
}

export type NameResult = { ok: true; profile: Profile } | { ok: false; reason: "taken" } | { ok: false; reason: "too_soon"; nextChangeAt: number };

/**
 * Sets the name of an account. The first pick is free and starts no time; a later change is refused within `NAME_CHANGE_MS` of the last change. The name must be unique by its folded key (`nameKey`), which the
 * unique column holds, so two requests for look-alike names cannot both win. The same name again changes nothing and is not counted as a change. The caller has checked the name (`readName`).
 */
export async function setName(db: D1Db, accountId: string, name: string, now: number): Promise<NameResult> {
  const current = await readProfile(db, accountId, now);
  if (current.displayName === name) return { ok: true, profile: current };
  if (current.nextChangeAt !== null) return { ok: false, reason: "too_soon", nextChangeAt: current.nextChangeAt };
  const key = nameKey(name);
  const taken = await db.prepare("SELECT 1 AS found FROM profiles WHERE name_key = ? AND account_id <> ?").bind(key, accountId).first<{ found: number }>();
  if (taken) return { ok: false, reason: "taken" };
  let changes = 0;
  try {
    const written = await db
      .prepare("UPDATE profiles SET display_name = ?, name_changed_at = CASE WHEN name_key IS NULL THEN NULL ELSE ? END, name_key = ? WHERE account_id = ? AND (name_changed_at IS NULL OR name_changed_at <= ?)")
      .bind(name, now, key, accountId, now - NAME_CHANGE_MS)
      .run();
    changes = written.meta.changes;
  } catch (error) {
    // Another account took the key between the check and the write.
    if (error instanceof Error && /UNIQUE/i.test(error.message)) return { ok: false, reason: "taken" };
    throw error;
  }
  const after = await readProfile(db, accountId, now);
  if (changes === 0) return after.nextChangeAt !== null ? { ok: false, reason: "too_soon", nextChangeAt: after.nextChangeAt } : { ok: false, reason: "taken" };
  return { ok: true, profile: after };
}

/** A moderator's reset of a display name: the name and its folded key are cleared, so the player picks another (the next ticket answers `no_name`) and the change time starts again. False for an id no account holds. */
export async function resetName(db: D1Db, publicId: string): Promise<boolean> {
  const done = await db.prepare("UPDATE profiles SET display_name = NULL, name_key = NULL, name_changed_at = NULL WHERE public_id = ?").bind(publicId).run();
  return done.meta.changes > 0;
}
