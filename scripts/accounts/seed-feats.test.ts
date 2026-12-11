// The seed script for trying feat sharing on one account (scripts/accounts/seed-feats.sql) runs on the real migrations and names only ids the account server accepts.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";

import { FEAT_FORMS, PRINTED_IDS } from "../../accounts/share-ids.generated.ts";

const MIGRATIONS_DIR = path.join(import.meta.dirname, "../../accounts/migrations");
const SEED = readFileSync(path.join(import.meta.dirname, "seed-feats.sql"), "utf8");

describe("the feats seed script", () => {
  it("adds its rows to the account of the Discord id it names, and only to it", () => {
    const db = new DatabaseSync(":memory:");
    for (const name of readdirSync(MIGRATIONS_DIR).sort()) db.exec(readFileSync(path.join(MIGRATIONS_DIR, name), "utf8"));
    db.exec("INSERT INTO accounts VALUES ('mine', 0), ('other', 0)");
    db.exec("INSERT INTO identities VALUES ('discord', '42', 'mine'), ('discord', '43', 'other')");
    db.exec(SEED.replaceAll("YOUR_DISCORD_USER_ID", "42"));
    const feats = db.prepare("SELECT account_id, feat_id FROM feats").all() as { account_id: string; feat_id: string }[];
    const printed = db.prepare("SELECT account_id, printed_id FROM printed_ticks").all() as { account_id: string; printed_id: string }[];
    expect(feats.length).toBeGreaterThan(0);
    expect(printed.length).toBeGreaterThan(0);
    expect(new Set([...feats, ...printed].map((row) => row.account_id))).toEqual(new Set(["mine"]));
    expect(feats.filter((row) => !(row.feat_id in FEAT_FORMS))).toEqual([]);
    expect(printed.filter((row) => !PRINTED_IDS.has(row.printed_id))).toEqual([]);
  });

  it("holds no compound SELECT, which D1 refuses past a few terms", () => {
    expect(SEED.replaceAll(/--.*$/gm, "")).not.toMatch(/\b(UNION|INTERSECT|EXCEPT)\b/i);
  });
});
