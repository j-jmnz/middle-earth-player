// The games of an online save (save-games.ts): a `user.db` built with the app's own migrations is uploaded through the account server, and the rows handed to the stats Worker are checked. A change to the `runs`
// table of the app fails here first: the columns the reader names are held equal to the app's schema.
import { createHash } from "node:crypto";

import { getTableColumns } from "drizzle-orm";
import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { runs as runsTable, feats as featsTable } from "../src/screens/data/user-schema.ts";
import { Ingest } from "../stats/ingest.ts";
import { DIFFICULTIES, ENEMY_NAMES, FEAT_IDS, HERO_CODES, MODE_CARDS, SCENARIO_IDS } from "../stats/ids.generated.ts";
import { MAX_BATCH } from "../stats/limits.ts";
import { gameRowSchema } from "../stats/report-schema.ts";
import { makeKit as makeStatsKit } from "../stats/test-kit.ts";
import type { StatsService } from "./env.ts";
import { MAX_STATS_ROWS } from "./limits.ts";
import { FEAT_COLUMNS, gameRows, RUN_COLUMNS, shareGames } from "./save-games.ts";
import { makeKit, signIn, stubProviders, upload, type Kit } from "./test-kit.ts";
import { buildUserDb, reportKeyOf, type RunInput } from "./user-db-kit.ts";

let kit: Kit;
let token: string;
let revision = "none";

beforeEach(async () => {
  revision = "none";
  kit = makeKit();
  stubProviders({ "g-1": { provider: "google", id: "google-sub-1", label: "frodo@shire.example" } });
  token = (await signIn(kit.env, "google", "g-1")).token;
});

afterEach(() => vi.unstubAllGlobals());

const first = (ids: ReadonlySet<string>, at = 0): string => [...ids][at] ?? "";
/** The row key of a test run: the SHA-256 of its report key (the kit gives each run one made from its id). */
const sha256 = (id: string): string => createHash("sha256").update(reportKeyOf(id)).digest("hex");
const SCENARIO = first(SCENARIO_IDS);
const FEAT = first(FEAT_IDS, 0);
const FEAT_2 = first(FEAT_IDS, 1);
const ENEMY = first(ENEMY_NAMES);
const setup = { difficulty: "Normal", modeCard: null, seats: [{ deckId: "deck-id-of-the-player", prebuilt: true, packs: [["Core Set"]] }] };

const run = (id: string, over: Partial<RunInput> = {}): RunInput => ({ id, scenarioId: SCENARIO, heroes: [[first(HERO_CODES, 0), first(HERO_CODES, 1), first(HERO_CODES, 2)]], setup, ...over });
const play = { version: 3, heroesDestroyed: 2, destroyedAt: { [ENEMY]: [2, 4, 4], "Not An Enemy Of The App": [1] }, destroyedIn: { [ENEMY]: ["2:Combat"] }, questSizes: [3], marks: { secret: 9 } };

async function put(runs: RunInput[], feats: { id: string; runId: string | null }[] = [], more: Parameters<typeof buildUserDb>[0] = {}): Promise<{ status: number; at(path: string): unknown }> {
  const reply = await upload(kit.env, token, buildUserDb({ runs, feats, ...more }) as Uint8Array<ArrayBuffer>, { base: revision });
  revision = String(reply.at("save.revision") ?? revision);
  return reply;
}

describe("the rows of an uploaded save", () => {
  it("hands over a row for each finished game, hashed, rounded and with the closed words", async () => {
    const reply = await put(
      [
        run("run-won", { play, endedAt: Date.UTC(2026, 10, 3, 23, 59, 59), activeMs: 47 * 60_000, rounds: 9, score: 77, threats: [41], engineVersion: 12, setup: { ...setup, difficulty: DIFFICULTIES[1], modeCard: MODE_CARDS[0] } }),
        run("run-lost", { result: "lost", lossCause: "Player 1's threat reached 50.", activeMs: 2 * 60_000 + 30_000, endedAt: Date.UTC(2026, 10, 4, 0, 0, 1), kind: "campaign" }),
      ],
      [
        { id: FEAT, runId: "run-won" },
        { id: `printed:${first(FEAT_IDS, 40)}@save-id-of-the-player`, runId: "run-won" },
        { id: FEAT_2, runId: "run-lost" },
      ],
    );
    expect(reply.status).toBe(200);
    const rows = kit.stats.rows;
    expect(rows).toHaveLength(2);
    const won = rows.find((row) => row["run"] === sha256("run-won"));
    const lost = rows.find((row) => row["run"] === sha256("run-lost"));
    expect(won).toEqual({
      run: sha256("run-won"),
      scenarioId: SCENARIO,
      kind: "standalone",
      difficulty: DIFFICULTIES[1],
      modeCard: MODE_CARDS[0],
      heroes: [[first(HERO_CODES, 0), first(HERO_CODES, 1), first(HERO_CODES, 2)]],
      prebuilt: [true],
      result: "won",
      lossCause: null,
      rounds: 9,
      score: 77,
      threats: [41],
      minutes: 45,
      day: "2026-11-03",
      engineVersion: 12,
      heroesDestroyed: 2,
      enemiesDestroyed: { [ENEMY]: 3 },
      feats: [FEAT, first(FEAT_IDS, 40)],
    });
    expect(lost).toMatchObject({ kind: "campaign", result: "lost", lossCause: "threat", minutes: 5, day: "2026-11-04", feats: [FEAT_2] });
    // A game with no play facts has neither of the two figures: they are absent, never zero.
    expect(Object.keys(lost ?? {})).not.toContain("heroesDestroyed");
    expect(Object.keys(lost ?? {})).not.toContain("enemiesDestroyed");
  });

  it("maps a stored loss sentence to one of four words", async () => {
    const causes = ["Player 2's threat reached 50.", "Player 1's last hero was destroyed.", "No seats remain", "Every player is eliminated. Player 1's threat reached 50. Player 2's last hero was destroyed.", "Every player is eliminated", "The heroes have lost the Gold Ring of the Black Rider!", ""];
    await put(causes.map((lossCause, at) => run(`loss-${at}`, { result: "lost", lossCause })));
    const byRun = new Map(kit.stats.rows.map((row) => [row["run"], row["lossCause"]]));
    expect(causes.map((_, at) => byRun.get(sha256(`loss-${at}`)))).toEqual(["threat", "heroes", "defeat", "threat", "defeat", "quest", null]);
  });

  it("gives no row for a back-filled run, a run with no setup or a setup that does not read, or a run missing what a row needs", async () => {
    await put([
      run("backfilled", { backfilled: true, endedAt: null, activeMs: null, threats: null }),
      run("no-setup", { setup: null }),
      run("odd-setup", { setup: { difficulty: "Impossible", modeCard: null, seats: [] } }),
      run("no-end", { endedAt: null }),
      run("no-rounds", { rounds: null }),
      run("no-threats", { threats: null }),
      run("fine"),
    ]);
    expect(kit.stats.rows.map((row) => row["run"])).toEqual([sha256("fine")]);
  });

  it("keys a row by the run's random report key, never by its id", async () => {
    await put([run("campaign-seed-1-1700000000000", { reportKey: "0123456789abcdef0123456789abcdef" })]);
    const key = createHash("sha256").update("0123456789abcdef0123456789abcdef").digest("hex");
    expect(kit.stats.rows.map((row) => row["run"])).toEqual([key]);
    expect(key).not.toBe(createHash("sha256").update("campaign-seed-1-1700000000000").digest("hex"));
  });

  it("gives no row for a run with no report key, and none for a save from an app older than the key", async () => {
    await put([run("no-key", { reportKey: null }), run("odd-key", { reportKey: "not hex" }), run("fine")]);
    expect(kit.stats.rows.map((row) => row["run"])).toEqual([sha256("fine")]);
    kit.stats.calls.length = 0;
    await put([run("old")], [], { upTo: "0015_run_reports" });
    expect(kit.stats.rows).toEqual([]);
  });

  it("keeps the feats of the app's lists that name the run, once each, and drops a campaign's feat and another run's", async () => {
    await put(
      [run("a"), run("b")],
      [
        { id: FEAT, runId: "a" },
        { id: "journeys-end", runId: "a" },
        { id: "a-cycle-complete", runId: null },
        { id: "a-feat-that-never-existed", runId: "a" },
        { id: `printed:${first(FEAT_IDS, 41)}`, runId: "a" },
        { id: `printed:${first(FEAT_IDS, 41)}@another-save`, runId: "a" },
        { id: FEAT_2, runId: "b" },
        { id: `printed:${first(FEAT_IDS, 42)}`, runId: null },
      ],
    );
    const featsOf = (id: string) => kit.stats.rows.find((row) => row["run"] === sha256(id))?.["feats"];
    expect(featsOf("a")).toEqual([FEAT, first(FEAT_IDS, 41)]);
    expect(featsOf("b")).toEqual([FEAT_2]);
  });

  it("hands over only enemies of the app's list, counted by how often each was destroyed", async () => {
    await put([run("p", { play: { ...play, destroyedAt: { [ENEMY]: [1], [first(ENEMY_NAMES, 1)]: [3, 3], "Gollum's Cousin": [1] } } }), run("q", { play: { version: 1, bestMargin: 0, heroesDestroyed: 0 } }), run("r", { play: { version: 9, heroesDestroyed: 1 } })]);
    const row = (id: string) => kit.stats.rows.find((one) => one["run"] === sha256(id));
    expect(row("p")?.["enemiesDestroyed"]).toEqual({ [ENEMY]: 1, [first(ENEMY_NAMES, 1)]: 2 });
    // Facts of the first version name no enemy: that figure is absent while the hero count stands.
    expect(row("q")).toMatchObject({ heroesDestroyed: 0 });
    expect(Object.keys(row("q") ?? {})).not.toContain("enemiesDestroyed");
    // Facts of a version the reader does not know are read as none.
    expect(Object.keys(row("r") ?? {})).not.toContain("heroesDestroyed");
  });

  it("keeps only the newest MAX_STATS_ROWS games as it reads, whatever order the table holds them in", async () => {
    const total = MAX_STATS_ROWS * 2 + 50;
    // The table holds the games in the order a crafted file likes: the newest first, so a reader that kept the first ones read would keep the wrong ones.
    const runs = Array.from({ length: total }, (_, at) => run(`n-${at}`, { endedAt: Date.UTC(2026, 0, 1) + (total - at) * 60_000 }));
    const rows = await gameRows(buildUserDb({ runs }));
    expect(rows).toHaveLength(MAX_STATS_ROWS);
    expect(rows.map((row) => row["run"])).toEqual(runs.slice(0, MAX_STATS_ROWS).map((one) => sha256(one.id)));
    const oldest = [...runs].reverse();
    const back = await gameRows(buildUserDb({ runs: oldest }));
    expect(back.map((row) => row["run"])).toEqual(rows.map((row) => row["run"]));
  });

  it("holds nothing of the account, the save or the player: every row has the same fields and the stats Worker takes each one", async () => {
    const runs = [run("one", { play, kind: "campaign", campaignId: "campaign-secret", refId: "save-secret", reward: ["a-reward"] }), run("two", { result: "lost", lossCause: "Player 1's threat reached 50." })];
    await put(runs, [{ id: FEAT, runId: "one" }], { others: true });
    const dump = JSON.stringify(kit.stats.rows);
    for (const secret of ['"one"', '"two"', "save-secret", "campaign-secret", "save-id-of-the-player", "deck-id-of-the-player", "a note the reader must never read", "google-sub-1", "frodo@shire.example", token, "Core Set", "a-reward"]) expect(dump).not.toContain(secret);
    const accountId = kit.db.rows<{ account_id: string }>("SELECT account_id FROM sessions")[0]?.account_id ?? "";
    expect(accountId).not.toBe("");
    expect(dump).not.toContain(accountId);
    for (const row of kit.stats.rows) {
      expect(gameRowSchema.safeParse(row).success).toBe(true);
      expect(Object.keys(row)).not.toContain("verified");
    }
  });

  it("goes in batches of at most MAX_BATCH, newest first, and never past MAX_STATS_ROWS", async () => {
    const many = Array.from({ length: MAX_BATCH * 2 + 20 }, (_, at) => run(`m-${at}`, { endedAt: Date.UTC(2026, 0, 1) + at * 3_600_000 }));
    await put(many);
    expect(kit.stats.calls.map((rows) => rows.length)).toEqual([MAX_BATCH, MAX_BATCH, 20]);
    expect(kit.stats.rows[0]?.["run"]).toBe(sha256(`m-${many.length - 1}`));
    const capped = Array.from({ length: MAX_STATS_ROWS + 5 }, (_, at) => run(`c-${at}`, { endedAt: Date.UTC(2025, 0, 1) + at * 60_000 }));
    kit.stats.calls = [];
    await put(capped);
    expect(kit.stats.rows).toHaveLength(MAX_STATS_ROWS);
    expect(kit.stats.rows.map((row) => row["run"])).not.toContain(sha256("c-0"));
  });

  it("reads a save from an app before the run facts and a save with no runs", async () => {
    await put([run("old")], [], { upTo: "0012_deck_favourite" });
    await put([], [{ id: FEAT, runId: null }]);
    expect(kit.stats.rows).toEqual([]);
  });

  it("hands the same hashes over for the same file uploaded twice, and the stats Worker keeps each game once", async () => {
    const stats = makeStatsKit();
    kit.env.STATS = new Ingest({} as never, stats.env) as StatsService;
    const file = buildUserDb({ runs: [run("again", { play }), run("again-2", { result: "lost", lossCause: "Player 1's threat reached 50." })], feats: [{ id: FEAT, runId: "again" }] }) as Uint8Array<ArrayBuffer>;
    const recorded: unknown[][] = [];
    const real = kit.env.STATS;
    kit.env.STATS = { ingest: async (rows) => (recorded.push(rows.map((row) => row["run"])), real.ingest(rows)), ownerStats: () => real.ownerStats() };
    const firstReply = await upload(kit.env, token, file);
    const base = String(firstReply.at("save.revision"));
    await upload(kit.env, token, file, { base });
    expect(recorded).toHaveLength(2);
    expect(recorded[0]).toEqual(recorded[1]);
    expect(stats.db.rows<{ run: string; verified: number }>("SELECT run, verified FROM games ORDER BY run")).toEqual([sha256("again"), sha256("again-2")].sort().map((run) => ({ run, verified: 1 })));
    expect(stats.db.rows("SELECT * FROM game_feats")).toHaveLength(1);
  });
});

describe("what the read leaves alone", () => {
  it("answers an upload the same whether the read works, throws, or is not bound", async () => {
    const file = buildUserDb({ runs: [run("a")] }) as Uint8Array<ArrayBuffer>;
    const answer = async (env: Kit["env"]) => {
      const reply = await upload(env, token, file, { changedAt: "1700000000000", client: "phone", appVersion: "2.0.1" });
      return { status: reply.status, size: reply.at("save.size"), client: reply.at("save.client"), appVersion: reply.at("save.appVersion"), changedAt: reply.at("save.changedAt") };
    };
    const works = await answer(kit.env);
    expect(kit.stats.rows).toHaveLength(1);

    const down = makeKit();
    down.stats.down = true;
    const downToken = (await signIn(down.env, "google", "g-1")).token;
    token = downToken;
    expect(await answer(down.env)).toEqual(works);
    expect(down.stats.rows).toEqual([]);

    const unbound = makeKit();
    delete unbound.env.STATS;
    token = (await signIn(unbound.env, "google", "g-1")).token;
    expect(await answer(unbound.env)).toEqual(works);
  });

  it("answers the same for a file that starts as SQLite and is not one, and reads nothing from it", async () => {
    for (const bytes of [new TextEncoder().encode("SQLite format 3\u0000saves"), buildUserDb({ runs: [run("a")] }).subarray(0, 5000), new Uint8Array(6000).fill(7)]) {
      const file = new Uint8Array(bytes.length);
      file.set(bytes);
      file.set(new TextEncoder().encode("SQLite format 3\u0000"), 0);
      const reply = await upload(kit.env, token, file as Uint8Array<ArrayBuffer>, { base: revision });
      expect(reply.status).toBe(200);
      revision = String(reply.at("save.revision"));
    }
    expect(kit.stats.rows).toEqual([]);
  });

  it("makes no read and touches no byte of the file when the STATS binding is absent", async () => {
    const touched: (string | symbol)[] = [];
    const file = new Proxy(buildUserDb({ runs: [run("a")] }), { get: (target, key) => (touched.push(key), Reflect.get(target, key, target) as unknown) });
    const env = { ...kit.env };
    delete env.STATS;
    await shareGames(env, file);
    expect(touched).toEqual([]);
  });

  it("keeps the answer first: the read waits for the next turn of the event loop and never reaches the answer", async () => {
    const order: string[] = [];
    kit.env.STATS = { ingest: async (rows) => (order.push("read"), kit.stats.ingest(rows)), ownerStats: () => kit.stats.ownerStats() };
    const work = shareGames(kit.env, buildUserDb({ runs: [run("a")] }));
    order.push("answered");
    await work;
    expect(order).toEqual(["answered", "read"]);
  });
});

describe("the app's tables", () => {
  const user = (): Database.Database => {
    const bytes = buildUserDb();
    return new Database(Buffer.from(bytes));
  };

  it("holds the columns the reader names equal to the app's schema: a change to the `runs` or `feats` table fails here", () => {
    const db = user();
    const columnsOf = (table: string) => (db.prepare(`SELECT name FROM pragma_table_info('${table}')`).all() as { name: string }[]).map((column) => column.name).sort();
    const schema = (table: object) => Object.values(getTableColumns(table as never)).map((column) => (column as { name: string }).name).sort();
    // The migrations and the schema file agree, and the reader reads some of those columns by name.
    expect(columnsOf("runs")).toEqual(schema(runsTable));
    expect(columnsOf("feats")).toEqual(schema(featsTable));
    for (const column of RUN_COLUMNS) expect(columnsOf("runs"), column).toContain(column);
    for (const column of FEAT_COLUMNS) expect(columnsOf("feats"), column).toContain(column);
    // A column added or removed: read it into a row (or leave it unread, never sent) and update this list (docs/architecture.md, What a game row holds).
    expect(columnsOf("runs")).toEqual(
      ["id", "kind", "ref_id", "campaign_id", "box", "scenario_id", "result", "loss_cause", "seat_count", "heroes", "rounds", "threats", "victory_points", "score", "reward", "started_at", "ended_at", "active_ms", "engine_version", "backfilled", "rebased", "setup", "play", "report_key"].sort(),
    );
    expect(columnsOf("feats")).toEqual(["earned_at", "id", "run_id"]);
    db.close();
  });

  it("stores a text key in `runs` and `feats` so that the id is a column of the record (not the rowid)", () => {
    const db = user();
    for (const table of ["runs", "feats"]) {
      const key = (db.prepare(`SELECT type FROM pragma_table_info('${table}') WHERE name = 'id'`).get() as { type: string }).type;
      expect(key.toLowerCase()).toBe("text");
    }
    db.close();
  });
});
