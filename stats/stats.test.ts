// The stats server's routes, the row check and the Ingest entrypoint (docs/architecture.md, Statistics).
import { describe, expect, it, vi } from "vitest";

import { Ingest } from "./ingest.ts";
import { ENEMY_NAMES, FEAT_IDS, HERO_CODES, SCENARIO_IDS } from "./ids.generated.ts";
import { MAX_BATCH } from "./limits.ts";
import { dayOf, readRow } from "./report-schema.ts";
import { weekOf } from "./routes-signal.ts";
import { flagsFor } from "../src/screens/stats/signal";
import { first, gameRow, makeKit, send, WEB_ORIGIN } from "./test-kit.ts";
import worker from "./worker.ts";

const games = (kit: ReturnType<typeof makeKit>) => kit.db.rows<{ run: string; verified: number }>("SELECT run, verified FROM games ORDER BY run");

describe("POST /report", () => {
  it("stores a row unverified, with its heroes, enemies and feats", async () => {
    const kit = makeKit();
    const row = await gameRow("run-1");
    const reply = await send(kit.env, "POST", "/report", { json: { rows: [row] } });
    expect(reply.status).toBe(200);
    expect(reply.json).toEqual({ stored: 1, replaced: 0, ignored: 0, rejected: 0 });
    expect(games(kit)).toEqual([{ run: row.run, verified: 0 }]);
    expect(kit.db.rows("SELECT * FROM game_heroes")).toHaveLength(3);
    expect(kit.db.rows("SELECT * FROM game_enemies")).toHaveLength(1);
    expect(kit.db.rows("SELECT * FROM game_feats")).toHaveLength(1);
    expect(kit.db.rows<{ decks: string; seat1: string }>("SELECT decks, seat1 FROM games")[0]?.decks).toBe("own");
  });

  it("ignores a hash the database holds, sent again or in the same batch", async () => {
    const kit = makeKit();
    const row = await gameRow("run-1");
    await send(kit.env, "POST", "/report", { json: { rows: [row] } });
    const again = await send(kit.env, "POST", "/report", { json: { rows: [row, row] } });
    expect(again.json).toEqual({ stored: 0, replaced: 0, ignored: 2, rejected: 0 });
    expect(games(kit)).toHaveLength(1);
    expect(kit.db.rows("SELECT * FROM game_heroes")).toHaveLength(3);
  });

  it.each([
    ["an unknown scenario", { scenarioId: "no-such-quest" }],
    ["an unknown hero", { heroes: [["no-such-hero"]] }],
    ["an unknown enemy", { enemiesDestroyed: { "No Such Orc": 1 } }],
    ["an unknown feat", { feats: ["no-such-feat"] }],
    ["a loss cause that is a sentence", { lossCause: "Threat reached 50" }],
    ["an unknown difficulty", { difficulty: "Impossible" }],
    ["a day in the future", { day: dayOf(Date.now() + 2 * 86_400_000) }],
    ["a day before the project", { day: "2019-12-31" }],
    ["a day that does not exist", { day: "2026-02-30" }],
    ["minutes that are not rounded to five", { minutes: 47 }],
    ["rounds beyond the bound", { rounds: 5000 }],
    ["a threat beyond the bound", { threats: [900] }],
    ["a hash that is not a hash", { run: "run-1" }],
    ["a seat count that does not match", { prebuilt: [false, false] }],
    ["a hero in two seats", { heroes: [[first(HERO_CODES)], [first(HERO_CODES)]], prebuilt: [false, false], threats: [1, 2] }],
    ["a feat twice", { feats: [first(FEAT_IDS), first(FEAT_IDS)] }],
  ])("refuses a row with %s", async (_name, over) => {
    const kit = makeKit();
    const reply = await send(kit.env, "POST", "/report", { json: { rows: [await gameRow("run-1", over as never)] } });
    expect(reply.status).toBe(400);
    expect(games(kit)).toEqual([]);
  });

  it("refuses a field the row does not have, so no text rides along", async () => {
    const kit = makeKit();
    const row = { ...(await gameRow("run-1")), note: "hello" };
    expect((await send(kit.env, "POST", "/report", { json: { rows: [row] } })).status).toBe(400);
  });

  it("stores the valid rows of a batch and counts the rest as rejected", async () => {
    const kit = makeKit();
    const reply = await send(kit.env, "POST", "/report", { json: { rows: [await gameRow("a"), await gameRow("b", { scenarioId: "nope" })] } });
    expect(reply.json).toEqual({ stored: 1, replaced: 0, ignored: 0, rejected: 1 });
  });

  it("refuses a batch over the cap whole, and a body over the byte limit", async () => {
    const kit = makeKit();
    const rows = await Promise.all(Array.from({ length: MAX_BATCH + 1 }, (_, at) => gameRow(`run-${at}`)));
    expect((await send(kit.env, "POST", "/report", { json: { rows } })).status).toBe(413);
    expect(games(kit)).toEqual([]);
    expect((await send(kit.env, "POST", "/report", { body: "x".repeat(300 * 1024), headers: { "content-length": String(300 * 1024) } })).status).toBe(413);
    expect((await send(kit.env, "POST", "/report", { json: { rows: "none" } })).status).toBe(400);
    expect((await send(kit.env, "POST", "/report", { body: "not json" })).status).toBe(400);
  });
});

describe("the Ingest entrypoint", () => {
  it("stores verified rows, and a verified row replaces an unverified one with its children", async () => {
    const kit = makeKit();
    const unverified = await gameRow("run-1", { feats: [first(FEAT_IDS)], enemiesDestroyed: { [first(ENEMY_NAMES)]: 2 } });
    await send(kit.env, "POST", "/report", { json: { rows: [unverified] } });
    const verified = { ...unverified, feats: [first(FEAT_IDS, 1)], enemiesDestroyed: { [first(ENEMY_NAMES, 1)]: 3 }, rounds: 9 };
    const outcome = await new Ingest({}, kit.env).ingest([verified]);
    expect(outcome).toEqual({ stored: 0, replaced: 1, ignored: 0, rejected: 0 });
    expect(games(kit)).toEqual([{ run: unverified.run, verified: 1 }]);
    expect(kit.db.rows<{ rounds: number }>("SELECT rounds FROM games")[0]?.rounds).toBe(9);
    expect(kit.db.rows<{ id: string }>("SELECT id FROM game_feats")).toEqual([{ id: first(FEAT_IDS, 1) }]);
    expect(kit.db.rows<{ name: string }>("SELECT name FROM game_enemies")).toEqual([{ name: first(ENEMY_NAMES, 1) }]);
  });

  it("never lets an unverified row replace a verified one, and ignores a verified row sent twice", async () => {
    const kit = makeKit();
    const row = await gameRow("run-1");
    await new Ingest({}, kit.env).ingest([row]);
    const unverified = await send(kit.env, "POST", "/report", { json: { rows: [{ ...row, rounds: 1 }] } });
    expect(unverified.json).toEqual({ stored: 0, replaced: 0, ignored: 1, rejected: 0 });
    expect(await new Ingest({}, kit.env).ingest([row])).toEqual({ stored: 0, replaced: 0, ignored: 1, rejected: 0 });
    expect(kit.db.rows<{ rounds: number; verified: number }>("SELECT rounds, verified FROM games")).toEqual([{ rounds: 7, verified: 1 }]);
  });

  it("replaces a held row with a later one of the same key and trust: a game taken back by Undo and finished again keeps its last result", async () => {
    const kit = makeKit();
    const first1 = await gameRow("run-1", { result: "lost", lossCause: "threat", rounds: 5, feats: [first(FEAT_IDS)], enemiesDestroyed: { [first(ENEMY_NAMES)]: 2 } });
    const last = { ...first1, result: "won" as const, lossCause: null, rounds: 11, feats: [first(FEAT_IDS, 1)], enemiesDestroyed: { [first(ENEMY_NAMES, 1)]: 4 } };
    for (const [path, rows] of [["unverified", [first1, last]], ["verified", [first1, last]]] as const) {
      const fresh = makeKit();
      const outcomes = [];
      for (const one of rows) outcomes.push(path === "verified" ? await new Ingest({}, fresh.env).ingest([one]) : (await send(fresh.env, "POST", "/report", { json: { rows: [one] } })).json);
      expect(outcomes).toEqual([{ stored: 1, replaced: 0, ignored: 0, rejected: 0 }, { stored: 0, replaced: 1, ignored: 0, rejected: 0 }]);
      expect(games(fresh)).toEqual([{ run: first1.run, verified: path === "verified" ? 1 : 0 }]);
      expect(fresh.db.rows<{ rounds: number; result: string }>("SELECT rounds, result FROM games")).toEqual([{ rounds: 11, result: "won" }]);
      expect(fresh.db.rows<{ id: string }>("SELECT id FROM game_feats")).toEqual([{ id: first(FEAT_IDS, 1) }]);
      expect(fresh.db.rows<{ name: string; count: number }>("SELECT name, count FROM game_enemies")).toEqual([{ name: first(ENEMY_NAMES, 1), count: 4 }]);
    }
    // The row sent again, unchanged, writes nothing.
    expect(await new Ingest({}, kit.env).ingest([last, last])).toMatchObject({ stored: 1, ignored: 1 });
    expect(await new Ingest({}, kit.env).ingest([last])).toEqual({ stored: 0, replaced: 0, ignored: 1, rejected: 0 });
  });

  it("runs every row through the same check and refuses a call over the cap", async () => {
    const kit = makeKit();
    expect(await new Ingest({}, kit.env).ingest([await gameRow("a", { scenarioId: "nope" }), await gameRow("b")])).toEqual({ stored: 1, replaced: 0, ignored: 0, rejected: 1 });
    const many = await Promise.all(Array.from({ length: MAX_BATCH + 1 }, (_, at) => gameRow(`run-${at}`)));
    expect(await new Ingest({}, kit.env).ingest(many)).toEqual({ stored: 0, replaced: 0, ignored: 0, rejected: MAX_BATCH + 1 });
    expect(games(kit)).toHaveLength(1);
  });

  it("is reached by no route", async () => {
    const kit = makeKit();
    const row = await gameRow("run-1");
    for (const route of ["/ingest", "/Ingest", "/ingest/ingest", "/rpc"]) for (const method of ["GET", "POST"]) expect((await send(kit.env, method, route, { json: { rows: [row] } })).status).toBe(404);
    expect(games(kit)).toEqual([]);
  });
});

describe("POST /signal", () => {
  const signal = { firstToday: true, firstThisWeek: false, firstThisMonth: false, firstEver: false, client: "web", version: "1.2.3" };
  const counters = (kit: ReturnType<typeof makeKit>) => kit.db.rows<{ period: string; slot: string; app: string; version: string; n: number }>("SELECT * FROM signals ORDER BY period");

  it("adds each true flag to its counter, for the kind of app and version", async () => {
    const kit = makeKit();
    const now = Date.now();
    await send(kit.env, "POST", "/signal", { json: signal });
    expect(counters(kit)).toEqual([{ period: "day", slot: dayOf(now), app: "web", version: "1.2.3", n: 1 }]);
    await send(kit.env, "POST", "/signal", { json: { ...signal, firstThisWeek: true, client: "phone" } });
    await send(kit.env, "POST", "/signal", { json: { ...signal, firstThisWeek: true, firstThisMonth: true, firstEver: true, client: "desktop", version: "1.3.0" } });
    const by = Object.fromEntries(counters(kit).map((row) => [`${row.period}/${row.app}`, row.n]));
    expect(by).toMatchObject({ "day/web": 1, "day/phone": 1, "week/phone": 1, "day/desktop": 1, "week/desktop": 1, "month/desktop": 1, "ever/desktop": 1 });
    expect(counters(kit).find((row) => row.period === "ever")?.slot).toBe("ever");
    expect(counters(kit).find((row) => row.period === "month")?.slot).toBe(dayOf(now).slice(0, 7));
    expect(counters(kit).find((row) => row.period === "week")?.slot).toBe(weekOf(now));
    expect(counters(kit).some((row) => row.period === "month" && row.app === "web")).toBe(false);
  });

  it("takes the flags of the app for the day a month starts inside a week: last signal 2026-12-31, today 2027-01-01", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.UTC(2027, 0, 1, 12));
    try {
      const kit = makeKit();
      const flags = flagsFor("2026-12-31", Date.now());
      expect(flags).toEqual({ firstToday: true, firstThisWeek: false, firstThisMonth: true, firstEver: false });
      expect((await send(kit.env, "POST", "/signal", { json: { ...flags, client: "web", version: "1.2.3" } })).status).toBe(200);
      expect(counters(kit).map((row) => `${row.period}/${row.slot}`)).toEqual(["day/2027-01-01", "month/2027-01"]);
      expect((await send(kit.env, "POST", "/signal", { json: { ...signal, firstToday: false, firstThisMonth: true } })).status).toBe(400);
    } finally {
      vi.useRealTimers();
    }
  });

  it("counts a second signal of the same kind into the same row, never a row for a device", async () => {
    const kit = makeKit();
    await send(kit.env, "POST", "/signal", { json: signal });
    await send(kit.env, "POST", "/signal", { json: signal });
    expect(counters(kit)).toHaveLength(1);
    expect(counters(kit)[0]?.n).toBe(2);
  });

  it.each([
    ["a longer first without the shorter", { firstEver: true }],
    ["an unknown kind of app", { client: "toaster" }],
    ["a version that is text", { version: "latest; drop table" }],
    ["a flag that is not a boolean", { firstToday: "yes" }],
    ["a field the signal does not have", { device: "abc" }],
  ])("refuses a signal with %s", async (_name, over) => {
    const kit = makeKit();
    expect((await send(kit.env, "POST", "/signal", { json: { ...signal, ...over } })).status).toBe(400);
    expect(counters(kit)).toEqual([]);
  });

  it("numbers the ISO weeks as the calendar does", () => {
    expect(weekOf(Date.UTC(2026, 11, 14))).toBe("2026-W51");
    expect(weekOf(Date.UTC(2027, 0, 1))).toBe("2026-W53");
    expect(weekOf(Date.UTC(2024, 0, 1))).toBe("2024-W01");
  });
});

describe("what the server keeps", () => {
  it("has no column that holds an account, a device or an address", () => {
    const kit = makeKit();
    const names = kit.db.columns().map(({ table, column }) => `${table}.${column}`);
    expect(names.length).toBeGreaterThan(20);
    expect(names.filter((name) => /account|device|install|user|session|token|address|(^|[._])ip([._]|$)|agent|header|locale|email/i.test(name))).toEqual([]);
  });

  it("stores no header or address of a request", async () => {
    const kit = makeKit();
    const headers = { "cf-connecting-ip": "203.0.113.77", "x-forwarded-for": "203.0.113.78", "user-agent": "SecretAgent/9", authorization: "Bearer secret-token" };
    await send(kit.env, "POST", "/report", { json: { rows: [await gameRow("run-1")] }, headers });
    await send(kit.env, "POST", "/signal", { json: { firstToday: true, firstThisWeek: false, firstThisMonth: false, firstEver: false, client: "phone", version: "1.0.0" }, headers });
    const tables = kit.db.rows<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'");
    const dump = tables.map(({ name }) => JSON.stringify(kit.db.rows(`SELECT * FROM ${name}`))).join("\n");
    for (const secret of ["203.0.113", "SecretAgent", "secret-token"]) expect(dump).not.toContain(secret);
  });
});

describe("CORS and routes", () => {
  it("answers the web app's and the desktop app's origins and refuses any other", async () => {
    const kit = makeKit();
    const web = await send(kit.env, "GET", "/totals", { headers: { origin: WEB_ORIGIN } });
    expect(web.headers.get("access-control-allow-origin")).toBe(WEB_ORIGIN);
    const desktop = await send(kit.env, "GET", "/totals", { headers: { origin: "app://middle-earth-player" } });
    expect(desktop.headers.get("access-control-allow-origin")).toBe("app://middle-earth-player");
    expect((await send(kit.env, "GET", "/totals", { headers: { origin: "https://evil.example" } })).status).toBe(403);
    expect((await send(kit.env, "POST", "/signal", { headers: { origin: "https://evil.example" }, json: {} })).status).toBe(403);
    expect((await send(kit.env, "OPTIONS", "/report", { headers: { origin: "https://evil.example" } })).status).toBe(403);
    const preflight = await send(kit.env, "OPTIONS", "/report", { headers: { origin: WEB_ORIGIN } });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-methods")).toContain("POST");
  });

  it("refuses an unknown route and a wrong method", async () => {
    const kit = makeKit();
    expect((await send(kit.env, "GET", "/nothing")).status).toBe(404);
    const wrong = await send(kit.env, "GET", "/report");
    expect(wrong.status).toBe(405);
    expect(wrong.headers.get("allow")).toBe("POST");
  });

  it("answers a failure plainly", async () => {
    const kit = makeKit();
    const broken = { ...kit.env, DB: { ...kit.env.DB, prepare: () => { throw new Error("down"); } } as never };
    const reply = await worker.fetch(new Request("https://stats.example/totals"), broken);
    expect(reply.status).toBe(500);
  });
});

describe("the row check", () => {
  it("reads a good row and refuses a day after today", async () => {
    const row = await gameRow("run-1");
    expect(readRow(row, Date.now())).toEqual(row);
    expect(readRow({ ...row, day: dayOf(Date.now()) }, Date.now())).not.toBeNull();
    expect(readRow({ ...row, day: dayOf(Date.now() + 86_400_000) }, Date.now())).toBeNull();
    expect(SCENARIO_IDS.size).toBeGreaterThan(100);
  });
});
