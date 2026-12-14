// The read-only SQLite reader (sqlite-read.ts) against files a real SQLite wrote: every page size, a tree of interior pages, payloads that spill to overflow pages, a column added later, and a file that is not one.
import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";

import { columnNames, Database as Reader, NotReadable, type Value } from "./sqlite-read.ts";
import { buildUserDb, type RunInput } from "./user-db-kit.ts";

const run = (id: string, over: Partial<RunInput> = {}): RunInput => ({ id, scenarioId: "passage-through-mirkwood", heroes: [["01001"]], ...over });

const rowsOf = (bytes: Uint8Array, table: string, columns: string[]): Value[][] => {
  const out: Value[][] = [];
  new Reader(bytes).read(table, columns, (values) => out.push(values));
  return out;
};

/** What SQLite itself reads from the same file, as arrays in the same order. */
function expected(bytes: Uint8Array, sql: string): unknown[][] {
  const db = new Database(Buffer.from(bytes));
  try {
    return db.prepare(sql).raw().all() as unknown[][];
  } finally {
    db.close();
  }
}

describe("the reader", () => {
  it.each([512, 1024, 4096, 65536])("reads every row of a table the way SQLite does, at a page size of %i", (pageSize) => {
    const runs = Array.from({ length: 300 }, (_, at) => run(`run-${at}`, { rounds: at, score: at % 2 ? null : -at, activeMs: at * 1000, play: { version: 3, heroesDestroyed: at % 5 } }));
    const bytes = buildUserDb({ runs, pageSize });
    expect(rowsOf(bytes, "runs", ["id", "rounds", "score", "active_ms", "play"])).toEqual(expected(bytes, "SELECT id, rounds, score, active_ms, play FROM runs ORDER BY rowid"));
  });

  it("reads a payload that spills over several overflow pages, and one that fits", () => {
    const marks = Object.fromEntries(Array.from({ length: 3000 }, (_, at) => [`mark-${at}`, at]));
    const runs = [run("big", { play: { version: 3, heroesDestroyed: 1, marks } }), run("small", { play: { version: 3, heroesDestroyed: 2, marks: {} } })];
    for (const pageSize of [1024, 4096]) {
      const bytes = buildUserDb({ runs, pageSize });
      const read = rowsOf(bytes, "runs", ["id", "play"]);
      expect(read).toEqual(expected(bytes, "SELECT id, play FROM runs ORDER BY rowid"));
      expect(String(read[0]?.[1]).length).toBeGreaterThan(pageSize * 5);
    }
  });

  it("reads each kind of value: null, small and large integers, text, and a column past the end of an old row", () => {
    const db = new Database(":memory:");
    db.exec("CREATE TABLE t (a, b, c, d, e, f)");
    const insert = db.prepare("INSERT INTO t VALUES (?, ?, ?, ?, ?, ?)");
    insert.run(null, 0, 1, -1, 127, "x");
    insert.run(300, -300, 70_000, -70_000, 8_388_607, "é");
    insert.run(2_147_483_648, -2_147_483_649, 140_737_488_355_327, 1_700_000_000_000, Number.MAX_SAFE_INTEGER, "");
    db.exec("ALTER TABLE t ADD COLUMN g TEXT");
    db.prepare("INSERT INTO t (a, b, c, d, e, f) VALUES (?, ?, ?, ?, ?, ?)").run(1.5, 2, 3, 4, 5, "six");
    const bytes = new Uint8Array(db.serialize());
    const read = rowsOf(bytes, "t", ["a", "b", "c", "d", "e", "f", "g", "no_such_column"]);
    expect(read.slice(0, 3).map((row) => row.slice(0, 6))).toEqual(expected(bytes, "SELECT a, b, c, d, e, f FROM t ORDER BY rowid").slice(0, 3));
    expect(read.map((row) => row.slice(6))).toEqual([[null, null], [null, null], [null, null], [null, null]]);
    expect(read[3]?.slice(0, 6)).toEqual([1.5, 2, 3, 4, 5, "six"]);
  });

  it("reads the columns a table's text names, with constraints and quoted names", () => {
    expect(columnNames("CREATE TABLE `runs` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`a, b` text DEFAULT 'x,y',\n\t\"c\" integer CHECK (c IN (1, 2)),\n\t[d] text,\n\tPRIMARY KEY (id),\n\tCONSTRAINT k UNIQUE (d)\n)")).toEqual(["id", "a, b", "c", "d"]);
    expect(columnNames("CREATE TABLE t (a, b)")).toEqual(["a", "b"]);
  });

  it("says a table is not there, and reads no other table than the one asked for", () => {
    const bytes = buildUserDb({ runs: [run("one")], others: true });
    const reader = new Reader(bytes);
    expect(reader.read("no_such_table", ["id"], () => expect.unreachable())).toBe(false);
    expect(reader.table("runs")?.columns).toContain("scenario_id");
    // Only the pages of the schema and of `runs` are visited: the page of `settings` could hold the note, and no value of it is ever decoded.
    const seen: Value[][] = [];
    reader.read("runs", ["id"], (values) => seen.push(values));
    expect(seen).toEqual([["one"]]);
  });

  it("refuses what is not a SQLite file of a UTF-8 database, or is cut short, or loops", () => {
    const good = buildUserDb({ runs: [run("one")] });
    expect(() => new Reader(new Uint8Array(40))).toThrow(NotReadable);
    expect(() => new Reader(new Uint8Array(4096))).toThrow(NotReadable);
    const utf16 = good.slice();
    utf16[59] = 2;
    expect(() => new Reader(utf16)).toThrow(NotReadable);
    // Cut after the first page: the table's root page is gone.
    expect(() => new Reader(good.subarray(0, 4096)).read("runs", ["id"], () => undefined)).toThrow(NotReadable);
    // A page that names itself as its own child.
    const loop = buildUserDb({ runs: Array.from({ length: 400 }, (_, at) => run(`r-${at}`)), pageSize: 512 });
    const view = new DataView(loop.buffer, loop.byteOffset, loop.byteLength);
    const root = new Reader(loop).table("runs")?.root ?? 0;
    const page = (root - 1) * 512;
    expect(loop[page]).toBe(0x05);
    view.setUint32(page + 8, root);
    expect(() => new Reader(loop).read("runs", ["id"], () => undefined)).toThrow(NotReadable);
  });

  it("throws NotReadable, never a RangeError, for a count or pointer that reads past the end of the file", () => {
    const good = buildUserDb({ runs: [run("one")], pageSize: 512 });
    // The schema page claims 65535 cells: its pointers run off the page and the file.
    const many = good.slice(0, 1024);
    new DataView(many.buffer).setUint16(100 + 3, 0xffff);
    expect(() => new Reader(many).table("runs")).toThrow(NotReadable);
    // A page whose child pointer lies in the last bytes of the file.
    const cut = good.slice(0, 512);
    expect(() => new Reader(cut).table("runs")).not.toThrow(RangeError);
    const view = new DataView(cut.buffer);
    cut[100] = 0x05;
    view.setUint16(100 + 3, 1);
    view.setUint16(100 + 12, 510);
    expect(() => new Reader(cut).table("runs")).toThrow(NotReadable);
  });

  it("reads no more rows than the file can hold at the least row size the caller names", () => {
    const bytes = buildUserDb({ runs: Array.from({ length: 300 }, (_, at) => run(`run-${at}`)), pageSize: 4096 });
    const all: Value[][] = [];
    expect(new Reader(bytes).read("runs", ["id"], (values) => all.push(values), 32)).toBe(true);
    expect(all).toHaveLength(300);
    // The same file read as if every row took 4000 bytes: it holds far more rows than that allows.
    const some: Value[][] = [];
    expect(() => new Reader(bytes).read("runs", ["id"], (values) => some.push(values), 4000)).toThrow(NotReadable);
    expect(some.length).toBeLessThanOrEqual(Math.floor(bytes.length / 4000));
  });

  it("is not fooled by garbage after the header", () => {
    const good = buildUserDb({ runs: [run("one")] });
    const noise = good.slice();
    for (let at = 4096; at < noise.length; at += 1) noise[at] = (at * 31 + 7) & 0xff;
    expect(() => new Reader(noise).read("runs", ["id"], () => undefined)).toThrow();
  });
});
