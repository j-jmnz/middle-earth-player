// What the catalog says of a fan-made publisher's release (docs/brief.md, Fan-made content). The catalog is read-only while the app runs, so a result is kept for the handle.
import { eq, max } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import { cards } from "../../catalog/schema";

type Db<TRun> = BaseSQLiteDatabase<"sync", TRun>;

const releases = new WeakMap<object, Map<string, string | null>>();

/** The version of a publisher's release the catalog holds: the newest version any of its cards was read from, or null when it has none. */
export function releaseOf<TRun>(catalog: Db<TRun>, publisher: string): string | null {
  let held = releases.get(catalog);
  if (!held) {
    held = new Map();
    releases.set(catalog, held);
  }
  if (!held.has(publisher)) held.set(publisher, catalog.select({ version: max(cards.originVersion) }).from(cards).where(eq(cards.origin, publisher)).get()?.version ?? null);
  return held.get(publisher) ?? null;
}
