// The backup file the web app smoke restores (smoke-backup.ts): the app's own restore accepts it, it holds the `duo` fixture's save and the picture settings the first launch leaves, and it is the
// same bytes on each run, made under plain Node with the loader the smoke runs with (node-src.ts).
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import path from "node:path";

import { migrate } from "drizzle-orm/expo-sqlite/migrator";
import { describe, expect, it, vi } from "vitest";

import migrations from "../../drizzle/migrations";
import { fixtureSave } from "../../src/campaign/fixtures";
import { CATALOG_VERSION } from "../../src/catalog/version";
import { readSave } from "../../src/screens/data/campaign-store";
import { restoreBackup } from "../../src/screens/settings/web/backup-db";
import { deserializeDatabaseAsync, drizzleOf, openMemory } from "../../test/harness/sqlite-async";
import { smokeBackup } from "./smoke-backup";
import { BACKUP_NAME, FIXTURE, SAVE } from "./smoke-backup-name";

vi.mock("expo-sqlite", async () => ({ deserializeDatabaseAsync: (await import("../../test/harness/sqlite-async")).deserializeDatabaseAsync }));
vi.mock("drizzle-orm/expo-sqlite", async () => ({ drizzle: (await import("../../test/harness/sqlite-async")).drizzleOf }));

const ROOT = path.resolve(import.meta.dirname, "..", "..");

describe("the smoke's backup file", () => {
  it("is a file the app's Restore accepts, and brings in the duo fixture's save and the settings of a first launch that was answered", async () => {
    const client = openMemory();
    const live = drizzleOf(client);
    await migrate(live as never, migrations as never);
    const result = await restoreBackup(live as never, smokeBackup());
    expect(result).toEqual({ ok: true });
    const save = readSave(live as never, SAVE);
    expect(save).toMatchObject(fixtureSave(FIXTURE, SAVE, CATALOG_VERSION));
    expect(save?.active?.intents.length).toBeGreaterThan(0);
    const rows = client.raw.prepare("SELECT key, value FROM settings").all() as { key: string; value: string }[];
    expect(rows.map((row) => [row.key, JSON.parse(row.value)])).toEqual([["pictures", { mode: "play", which: "official", asked: true, entries: [] }]]);
    expect(BACKUP_NAME).toMatch(/\.backup$/);
    await deserializeDatabaseAsync(smokeBackup()).then((copy) => copy.closeAsync());
  });

  it("is made under plain Node with the loader the smoke runs with, the same bytes each time", () => {
    // The `require` of a JSON file is what Playwright does at start-up: the loader must leave it alone.
    const code = `import { createHash } from "node:crypto"; import { createRequire } from "node:module"; createRequire(import.meta.url)("./package.json"); import { smokeBackup } from "./scripts/webapp/smoke-backup.ts"; process.stdout.write(createHash("sha256").update(smokeBackup()).digest("hex"));`;
    const make = () => spawnSync(process.execPath, ["--import", "./scripts/webapp/node-src.ts", "--disable-warning=ExperimentalWarning", "--input-type=module", "-e", code], { cwd: ROOT, encoding: "utf8" });
    // One process: its bytes against this process's are two makes already, and each start loads the app's save writer (seconds on a CI runner).
    const made = make();
    expect(made.stderr).toBe("");
    expect(made.stdout).toMatch(/^[0-9a-f]{64}$/);
    expect(createHash("sha256").update(smokeBackup()).digest("hex")).toBe(made.stdout);
  }, 60_000);
});
