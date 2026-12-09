// The app does not ship before its server (docs/architecture.md, Accounts; docs/releasing.md, Account server): `ACCOUNT_SERVER_LIVE` in src/screens/account/host.ts is true only when
// accounts/wrangler.toml holds real ids for the production target. The same change that fills the ids sets it.
import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { copiedFromTest, unfilled } from "../accounts/config.ts";

const ROOT = path.join(import.meta.dirname, "..", "..");
const HOST = readFileSync(path.join(ROOT, "src/screens/account/host.ts"), "utf8");
const TOML = readFileSync(path.join(ROOT, "accounts/wrangler.toml"), "utf8");

/** The value of `ACCOUNT_SERVER_LIVE` in the host file's source, or null when it is not a plain `true` or `false`. */
export function liveIn(source: string): boolean | null {
  const match = /^export const ACCOUNT_SERVER_LIVE = (true|false);$/m.exec(source);
  return match ? match[1] === "true" : null;
}

/** What stops the app from claiming the server is live: nothing when it is not; when it is, the production ids still to fill and any id production shares with the test target. */
export function liveProblems(live: boolean, toml: string): string[] {
  if (!live) return [];
  return [...unfilled(toml, "production").map((name) => `${name} in accounts/wrangler.toml (production) is still a placeholder`), ...copiedFromTest(toml)];
}

describe("ACCOUNT_SERVER_LIVE", () => {
  it("is a plain constant in the host file", () => {
    expect(liveIn(HOST)).not.toBeNull();
  });

  it("is true only when the production target of accounts/wrangler.toml holds real ids", () => {
    expect(liveProblems(liveIn(HOST) === true, TOML)).toEqual([]);
  });
});

describe("the check's own reading", () => {
  const placeholder = 'GOOGLE_CLIENT_ID = "set-the-google-client-id"\nDISCORD_CLIENT_ID = "set-the-discord-id"\n[[env.production.d1_databases]]\ndatabase_id = "00000000-0000-0000-0000-000000000000"\n';
  const filled = '[env.production.vars]\nGOOGLE_CLIENT_ID = "123.apps.googleusercontent.com"\nDISCORD_CLIENT_ID = "456"\n[[env.production.d1_databases]]\ndatabase_id = "1b2c3d4e-0000-4000-8000-123456789abc"\n';

  it("reads both values of the constant", () => {
    expect(liveIn("export const ACCOUNT_SERVER_LIVE = true;")).toBe(true);
    expect(liveIn("export const ACCOUNT_SERVER_LIVE = false;")).toBe(false);
    expect(liveIn("export const ACCOUNT_SERVER_LIVE = Boolean(1);")).toBeNull();
  });

  it("fails when the constant is true and the production target still holds a placeholder", () => {
    const toml = `[vars]\nGOOGLE_CLIENT_ID = "set-the-test-id"\n[env.production]\n${placeholder}`;
    expect(liveProblems(true, toml).length).toBeGreaterThan(0);
  });

  it("passes when the constant is false whatever the file holds, and when it is true with the ids filled", () => {
    expect(liveProblems(false, placeholder)).toEqual([]);
    expect(liveProblems(true, `[env.production]\n${filled}`)).toEqual([]);
  });

  it("fails when the constant is true and production holds an id of the test target", () => {
    const toml = `[vars]\nGOOGLE_CLIENT_ID = "123.apps.googleusercontent.com"\nDISCORD_CLIENT_ID = "456"\n[[d1_databases]]\ndatabase_id = "1b2c3d4e-0000-4000-8000-123456789abc"\n[env.production]\n${filled}`;
    expect(liveProblems(true, toml).length).toBeGreaterThan(0);
    expect(liveProblems(false, toml)).toEqual([]);
  });
});
