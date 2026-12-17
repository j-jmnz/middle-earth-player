// PRIVACY.md and SECURITY.md state a few numbers and names that the account server's code owns: the account server's address, the provider scopes, how long the safety copy, a session, the
// sign-in's label and the automatic upload's interval last. This test reads each from its file and fails when a doc says another, so a change to the code names the doc that must follow
// (docs/architecture.md, Accounts). It also keeps the docs from saying again that the app has no accounts or no server. The Statistics section is held the same way (docs/architecture.md, Statistics): the fields of
// a game row the policy lists are the row schema's fields, the signal's fields are the route's, and the floor and the intervals it states are the code's.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { GRANT_MS, RATES, SAFETY_COPY_MS, SESSION_MS } from "../../accounts/limits.ts";
import { FLOOR, MINUTES_STEP } from "../../stats/limits.ts";
import { gameRowSchema } from "../../stats/report-schema.ts";
import { REPORT_INTERVAL_MS, SIGNAL_DELAY_MS } from "../../src/screens/stats/timing.ts";
import { ROOT } from "./tracked.ts";

const read = (file: string): string => readFileSync(path.join(ROOT, file), "utf8");
const privacy = read("PRIVACY.md");
const security = read("SECURITY.md");

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** How a duration is written in the policy. A duration that is not here fails: add its words, and change the paragraph that states it. */
const WORDS = new Map<number, string>([
  [5 * MINUTE, "five minutes"],
  [15 * MINUTE, "fifteen minutes"],
  [30 * MINUTE, "half an hour"],
  [7 * DAY, "seven days"],
  [90 * DAY, "90 days"],
]);

function words(ms: number, what: string): string {
  const text = WORDS.get(ms);
  if (!text) throw new Error(`PRIVACY.md has no words for ${what} of ${ms} ms: add them to WORDS and to the policy`);
  return text;
}

// The constant lives in a file that imports the app's screens, so its number is read from the source.
function autoInterval(): number {
  const match = /export const AUTO_INTERVAL_MS = (\d+) \* 60 \* 1000;/.exec(read("src/screens/account/auto.ts"));
  if (!match) throw new Error("AUTO_INTERVAL_MS is no longer written as minutes * 60 * 1000 in auto.ts: update this test");
  return Number(match[1]) * MINUTE;
}

describe("the privacy policy and the account server's code", () => {
  it("states the post and public-copy rates `RATES` holds", () => {
    expect(privacy).toContain(`At most ${RATES.post.max} posts an hour`);
    expect(security).toContain(`At most ${RATES.post.max} posts an hour`);
    expect(security).toContain(`(${RATES.share.max} an hour)`);
  });

  it("names the account server's host, as the client's one constant has it", () => {
    const host = /ACCOUNT_HOST = "([^"]+)"/.exec(read("src/screens/account/host.ts"))?.[1];
    expect(host).toMatch(/^https:\/\/[a-z.]+$/);
    expect(privacy).toContain(host ?? "");
    expect(security).toContain(new URL(host ?? "").hostname);
  });

  it("states the scopes the server asks for", () => {
    const providers = read("accounts/providers.ts");
    expect(providers).toContain('provider === "google" ? "openid email" : "identify"');
    expect(privacy).toContain("`openid` and `email` scopes");
    expect(privacy).toContain("`identify`");
    expect(security).toContain("`openid email`");
    expect(security).toContain("`identify`");
  });

  it("states how long the safety copy, a session, the sign-in's label and an automatic upload's wait last", () => {
    expect(privacy).toContain(`for ${words(SAFETY_COPY_MS, "the safety copy")} (\`SAFETY_COPY_MS\` in \`accounts/limits.ts\`)`);
    expect(privacy).toContain(`a session lasts ${words(SESSION_MS, "a session")}`);
    expect(privacy).toContain(`at most ${words(GRANT_MS, "the label's wait")}, that label waits`);
    expect(privacy).toContain(`at most once in ${words(autoInterval(), "the automatic upload's interval")}`);
  });

  it("keeps the request logs off in both targets, as the policy says", () => {
    const toml = read("accounts/wrangler.toml");
    expect(toml.match(/observability\]\s*\nenabled = false/g)).toHaveLength(2);
    expect(privacy).toContain("turns the server's request logs off (`accounts/wrangler.toml`)");
  });

  it("stores no email, name or picture: no table of any migration has a column for one", () => {
    const files = readdirSync(path.join(ROOT, "accounts/migrations")).filter((name) => name.endsWith(".sql"));
    expect(files.length).toBeGreaterThan(1);
    for (const file of files) {
      const sql = readFileSync(path.join(ROOT, "accounts/migrations", file), "utf8").replace(/--[^\n]*/g, "");
      expect(sql, file).not.toMatch(/\b(email|name|picture|avatar|username|ip|address)\b/i);
    }
  });

  it("says the short-lived rows hold no readable email or name, and that the label waits encrypted in one", () => {
    expect(privacy).toContain("which hold no email or name that can be read (the sign-in's label, described below, waits in one of them encrypted)");
    expect(privacy).toContain("that label waits in a row encrypted with a key only the Worker holds");
    expect(read("accounts/store-pending.ts")).toContain("label_sealed");
  });
});

/** The text of the policy's Statistics section. */
function statisticsSection(): string {
  const start = privacy.indexOf("\n## Statistics\n");
  const end = privacy.indexOf("\n## Network connections\n");
  if (start < 0 || end < start) throw new Error("PRIVACY.md has no Statistics section before Network connections");
  return privacy.slice(start, end);
}

/** The field names the section lists: each list line that begins with code names (`a` and `b`:), up to its colon. */
function listedFields(section: string): string[] {
  return section
    .split("\n")
    .filter((line) => line.startsWith("- `"))
    .flatMap((line) => [...(line.slice(0, line.indexOf(":")).matchAll(/`([A-Za-z]+)`/g))].map((match) => match[1] ?? ""));
}

const NUMBER_WORDS = new Map<number, string>([[5, "five"], [10, "ten"]]);
const numberWord = (value: number, what: string): string => {
  const word = NUMBER_WORDS.get(value);
  if (!word) throw new Error(`PRIVACY.md has no word for ${what} of ${value}: add it to NUMBER_WORDS and to the policy`);
  return word;
};

describe("the privacy policy and the stats server's code", () => {
  const section = statisticsSection();

  it("lists exactly the fields of the game row's schema, and no other", () => {
    const fields = Object.keys(gameRowSchema.shape).sort();
    expect(fields.length).toBeGreaterThan(10);
    expect(listedFields(section).sort()).toEqual(fields);
  });

  it("lists exactly the fields the signal route takes", () => {
    const keys = /const keys = \[([^\]]+)\]/.exec(read("stats/routes-signal.ts"))?.[1] ?? "";
    const fields = [...keys.matchAll(/"([A-Za-z]+)"/g)].map((match) => match[1] ?? "");
    expect(fields).toHaveLength(6);
    for (const field of fields) expect(section, field).toContain(`\`${field}\``);
    const named = [...section.matchAll(/`((?:first|client|version)[A-Za-z]*)`/g)].map((match) => match[1] ?? "");
    expect([...new Set(named)].sort()).toEqual([...fields].sort());
  });

  it("states the floor, the minutes' step, the report interval and the signal's delay as the code has them", () => {
    expect(section).toContain(`at least ${numberWord(FLOOR, "the floor")} games behind it (\`FLOOR\` in \`stats/limits.ts\`)`);
    expect(section).toContain(`rounded to ${numberWord(MINUTES_STEP, "the minutes' step")} minutes`);
    expect(section).toContain(`at most once in ${words(REPORT_INTERVAL_MS, "the report interval")}`);
    expect(privacy).toContain(`at most once in ${words(REPORT_INTERVAL_MS, "the report interval")}`);
    expect(SIGNAL_DELAY_MS).toBeGreaterThanOrEqual(1000);
    expect(SIGNAL_DELAY_MS).toBeLessThan(30_000);
    expect(section).toContain("a few seconds after the app opens");
  });

  it("names the stats server's host, as the client's one constant has it, and says what the decisions say", () => {
    const host = /STATS_HOST = "([^"]+)"/.exec(read("src/screens/stats/host.ts"))?.[1];
    expect(host).toMatch(/^https:\/\/[a-z.]+$/);
    expect(privacy).toContain(host ?? "");
    expect(security).toContain(new URL(host ?? "").hostname);
    expect(section).toContain("It is off until you say yes");
    expect(section).toContain("is on until you turn it off");
    expect(section).toContain("A stored row has no owner and cannot be found again to delete");
    expect(section).toContain("a signed-in player sees no sheet".replace("a signed", "A signed"));
  });

  it("keeps the request logs off and has no column that holds an account, a device or an address", () => {
    const toml = read("stats/wrangler.toml");
    expect(toml.match(/observability\]\s*\nenabled = false/g)).toHaveLength(2);
    expect(privacy).toContain("turns the server's request logs off (`stats/wrangler.toml`)");
    const files = readdirSync(path.join(ROOT, "stats/migrations")).filter((name) => name.endsWith(".sql"));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const sql = readFileSync(path.join(ROOT, "stats/migrations", file), "utf8").replace(/--[^\n]*/g, "");
      expect(sql, file).not.toMatch(/\b(account|device|install|email|ip|address|session|token)\w*\s+(TEXT|INTEGER|BLOB)/i);
    }
  });

  it("says the account server reads the online save's finished games, and not that the project does not look at the save", () => {
    expect(privacy).toContain("the account server reads the file's finished games (the `runs` table)");
    expect(privacy).not.toMatch(/this project does not look at it/);
  });
});

describe("what the docs no longer say", () => {
  it("does not say that the app has no accounts or no server", () => {
    for (const [name, text] of [["PRIVACY.md", privacy], ["SECURITY.md", security], ["README.md", read("README.md")]] as const) {
      expect(text, name).not.toMatch(/no accounts and no backend|no accounts, analytics|never on a server|No accounts, no tracking/i);
    }
  });
});
