// The backup file `pnpm webapp smoke` restores on Settings, Saves to get its saved game (docs/architecture.md, Web app, Check): the app's own user.db with the e2e `duo` fixture's save in it, made the way the app makes
// one (the migrations of `drizzle/`, then `writeSave`), so the real export needs no seed route and the smoke checks the files that are deployed. It also holds the picture settings the smoke's first-launch check
// leaves ("Download as I play", question answered), since a restore replaces every setting. Nothing here is committed as bytes: the save is the fixture's, stamped with this build's engine and catalog versions,
// so the file is made again on each run. It runs under Node with `scripts/webapp/node-src.ts` loaded first (`pnpm webapp smoke` does).
import path from "node:path";

import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";

import { fixtureSave } from "../../src/campaign/fixtures.ts";
import { CATALOG_VERSION } from "../../src/catalog/version.ts";
import { writeSave } from "../../src/screens/data/campaign-store.ts";
import { writeRow } from "../../src/screens/data/settings-row.ts";
import { PICTURES_KEY } from "../../src/screens/images/web/prefs-store.ts";
import type { PicturePrefs } from "../../src/screens/images/web/state.ts";
import { FIXTURE, SAVE } from "./smoke-backup-name.ts";

const MIGRATIONS = path.resolve(import.meta.dirname, "..", "..", "drizzle");

// Fixed, so two runs make the same file.
const WRITTEN_AT = 1_700_000_000_000;
const PICTURES: PicturePrefs = { mode: "play", which: "official", asked: true, entries: [] };

/** The backup's bytes: user.db with `SAVE` and the picture settings. */
export function smokeBackup(): Uint8Array {
  const raw = new Database(":memory:");
  try {
    const db = drizzle(raw);
    migrate(db, { migrationsFolder: MIGRATIONS });
    writeSave(db, fixtureSave(FIXTURE, SAVE, CATALOG_VERSION), WRITTEN_AT);
    writeRow(db, PICTURES_KEY, PICTURES);
    return new Uint8Array(raw.serialize());
  } finally {
    raw.close();
  }
}
