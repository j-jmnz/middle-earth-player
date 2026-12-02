// A restore keeps the web app's own row when the file has none (web-row-keep.ts), over the same in-memory databases as the restore's own test.
import { migrate } from "drizzle-orm/expo-sqlite/migrator";
import { describe, expect, it, vi } from "vitest";

import migrations from "../../../../drizzle/migrations";
import { drizzleOf, openMemory } from "../../../../test/harness/sqlite-async";
import { DEFAULT_WEB_PREFS, WEB_KEY, type WebPrefs } from "../../browser/prefs";
import { keepWebRow, restoreKeepingWebRow } from "./web-row-keep";

vi.mock("expo-sqlite", async () => ({ deserializeDatabaseAsync: (await import("../../../../test/harness/sqlite-async")).deserializeDatabaseAsync }));
vi.mock("drizzle-orm/expo-sqlite", async () => ({ drizzle: (await import("../../../../test/harness/sqlite-async")).drizzleOf }));

const ANSWERED: WebPrefs = { installNotNow: true, androidNotNow: true, backedUpAt: 1_765_000_000_000 };

async function database(web: WebPrefs | null) {
  const client = openMemory();
  const db = drizzleOf(client);
  await migrate(db as never, migrations as never);
  if (web) client.raw.prepare("INSERT INTO settings (key, value) VALUES (?, ?)").run(WEB_KEY, JSON.stringify(web));
  return { client, db };
}

const webRow = (client: ReturnType<typeof openMemory>): unknown => {
  const row = client.raw.prepare("SELECT value FROM settings WHERE key = ?").get(WEB_KEY) as { value: string } | undefined;
  return row ? JSON.parse(row.value) : null;
};

describe("keepWebRow", () => {
  it("writes the row when the settings hold none, and leaves one that is there", async () => {
    const { client, db } = await database(null);
    expect(keepWebRow(db as never, ANSWERED)).toBe(true);
    expect(webRow(client)).toEqual(ANSWERED);
    expect(keepWebRow(db as never, DEFAULT_WEB_PREFS)).toBe(false);
    expect(webRow(client)).toEqual(ANSWERED);
  });
});

describe("restoreKeepingWebRow", () => {
  it("keeps the answers when the file is from the Android app or the desktop app, which have no web row", async () => {
    const live = await database(ANSWERED);
    const file = await database(null);
    expect((await restoreKeepingWebRow(live.db as never, await file.client.serializeAsync(), ANSWERED)).ok).toBe(true);
    expect(webRow(live.client)).toEqual(ANSWERED);
  });

  it("lets a file that has a web row win", async () => {
    const live = await database(ANSWERED);
    const theirs: WebPrefs = { installNotNow: false, androidNotNow: false, backedUpAt: 5 };
    const file = await database(theirs);
    expect((await restoreKeepingWebRow(live.db as never, await file.client.serializeAsync(), ANSWERED)).ok).toBe(true);
    expect(webRow(live.client)).toEqual(theirs);
  });

  it("writes nothing for a file that is refused", async () => {
    const live = await database(null);
    const result = await restoreKeepingWebRow(live.db as never, new Uint8Array([1, 2, 3]), ANSWERED);
    expect(result.ok).toBe(false);
    expect(webRow(live.client)).toBeNull();
  });
});
