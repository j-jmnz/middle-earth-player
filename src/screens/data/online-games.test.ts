// The table of online games (online-games.ts) over an in-memory user.db made by the real migrations: the copy a session wrote reads back as it was, a row that does not read is dropped, and the list holds no copy.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { beforeAll, describe, expect, it } from "vitest";

import migrations from "../../../drizzle/migrations";
import { onlineKit, type Kit } from "../../../test/harness/online/kit";
import type { StoredCopy } from "../../campaign/online/session/copy";
import { copyJson, parseStoredCopy } from "../../campaign/online/session/copy-json";
import { deleteOnlineGame, listOnlineGames, onlineGamesVersion, onlineWaitingCount, readOnlineGame, readOnlinePrepared, readOnlineShown, setOnlineState, subscribeOnlineGames, writeOnlineGame, writeOnlinePrepared, writeOnlineShown, writeOnlineThanked } from "./online-games";
import { onlineGames } from "./user-schema";

function openUser() {
  const sqlite = new Database(":memory:");
  for (const entry of migrations.journal.entries) {
    const key = `m${entry.idx.toString().padStart(4, "0")}` as keyof typeof migrations.migrations;
    for (const statement of migrations.migrations[key].split("--> statement-breakpoint")) if (statement.trim()) sqlite.exec(statement.trim());
  }
  return { sqlite, db: drizzle(sqlite) };
}

let copy: StoredCopy;
let kit: Kit;
beforeAll(async () => {
  kit = await onlineKit();
  const net = kit.net();
  const [a, b] = net.peers;
  for (const [at, intent] of [{ type: "Keep" as const }, { type: "Keep" as const }].entries()) net.act(at % 2 === 0 ? a : b, { type: "intent", intent });
  copy = b.copy!;
}, 60_000);

const info = { scenarioId: "a-shadow-of-the-past", other: { publicId: "A".repeat(22), displayName: "Frodo" }, state: "playing" as const };

describe("the stored copy's JSON", () => {
  it("reads back what it wrote, for a game that starts at the deal and for a repaired one", () => {
    expect(parseStoredCopy(JSON.parse(JSON.stringify(copyJson(copy))))).toEqual(copy);
    const from = { stateVersion: 1, state: {} as never };
    const repaired = { ...copy, base: { n: 2, state: {} }, active: { ...copy.active, from } } satisfies StoredCopy;
    const json = JSON.parse(JSON.stringify(copyJson(repaired))) as Record<string, unknown>;
    expect(json["from"]).not.toBeNull();
    expect((json["active"] as Record<string, unknown>)["from"]).toBeUndefined();
  });

  it("refuses what is not a copy", () => {
    for (const bad of [null, 3, {}, { ...copy, version: 2 }, { ...copy, room: "short" }, { ...copy, seat: 2 }, { ...copy, extra: 1 }, { ...copyJson(copy) as object, entries: [{ n: 1 }] }]) expect(parseStoredCopy(JSON.parse(JSON.stringify(bad)))).toBeNull();
  });
});

describe("online_games", () => {
  it("writes a row and reads it back with the other player and the copy", () => {
    const { db } = openUser();
    writeOnlineGame(db, copy, info, 100);
    const read = readOnlineGame(db, copy.room);
    expect(read).toEqual({ roomCode: copy.room, scenarioId: "a-shadow-of-the-past", seat: copy.seat, other: info.other, state: "playing", turn: null, recap: null, thanked: null, updatedAt: 100, copy });
    expect(readOnlineGame(db, "nothing")).toBeNull();
  });

  it("replaces the row of the same room, whole, and keeps one row", () => {
    const { db } = openUser();
    writeOnlineGame(db, copy, info, 100);
    writeOnlineGame(db, { ...copy, entries: copy.entries.slice(0, 1) }, { ...info, other: null }, 200);
    expect(listOnlineGames(db)).toHaveLength(1);
    const read = readOnlineGame(db, copy.room);
    expect(read?.copy.entries).toHaveLength(1);
    expect(read?.other).toBeNull();
    expect(read?.updatedAt).toBe(200);
  });

  it("keeps whose turn the table waited for, and a state change that names none leaves it", () => {
    const { db } = openUser();
    writeOnlineGame(db, copy, { ...info, turn: "mine" }, 100);
    expect(listOnlineGames(db)[0]?.turn).toBe("mine");
    setOnlineState(db, copy.room, "over", undefined, undefined, 200);
    expect(listOnlineGames(db)[0]?.turn).toBe("mine");
    writeOnlineGame(db, copy, { ...info, turn: "theirs" }, 300);
    expect(listOnlineGames(db)[0]?.turn).toBe("theirs");
    writeOnlineGame(db, copy, info, 400);
    expect(listOnlineGames(db)[0]?.turn).toBeNull();
  });

  it("changes the state and the other player and leaves the copy", () => {
    const { db } = openUser();
    writeOnlineGame(db, copy, info, 100);
    setOnlineState(db, copy.room, "over", undefined, undefined, 300);
    expect(readOnlineGame(db, copy.room)).toMatchObject({ state: "over", updatedAt: 300, other: info.other });
    setOnlineState(db, copy.room, "stopped", null, undefined, 400);
    expect(readOnlineGame(db, copy.room)).toMatchObject({ state: "stopped", other: null });
    setOnlineState(db, "no-row", "over");
    expect(listOnlineGames(db)).toHaveLength(1);
  });

  it("lists the newest first, with no copy", () => {
    const { db } = openUser();
    writeOnlineGame(db, copy, info, 100);
    writeOnlineGame(db, { ...copy, room: "N".repeat(22) }, info, 500);
    const rows = listOnlineGames(db);
    expect(rows.map((row) => row.updatedAt)).toEqual([500, 100]);
    expect(Object.keys(rows[0] ?? {})).not.toContain("copy");
  });

  it("deletes a row that does not read, and a row whose room is not the key's", () => {
    const { db, sqlite } = openUser();
    writeOnlineGame(db, copy, info, 100);
    sqlite.prepare("UPDATE online_games SET copy = ?").run('{"version":1}');
    expect(readOnlineGame(db, copy.room)).toBeNull();
    expect(listOnlineGames(db)).toEqual([]);
    writeOnlineGame(db, copy, info, 100);
    sqlite.prepare("UPDATE online_games SET room_code = ?").run("X".repeat(22));
    expect(readOnlineGame(db, "X".repeat(22))).toBeNull();
    expect(db.select().from(onlineGames).all()).toEqual([]);
  });

  it("reads an unknown state as stopped and deletes a game", () => {
    const { db, sqlite } = openUser();
    writeOnlineGame(db, copy, info, 100);
    writeOnlineGame(db, { ...copy, room: "N".repeat(22) }, info, 200);
    sqlite.prepare("UPDATE online_games SET state = 'weird'").run();
    expect(listOnlineGames(db).map((row) => row.state)).toEqual(["stopped", "stopped"]);
    deleteOnlineGame(db, "N".repeat(22));
    expect(listOnlineGames(db).map((row) => row.roomCode)).toEqual([copy.room]);
    deleteOnlineGame(db, copy.room);
    expect(listOnlineGames(db)).toEqual([]);
  });
});

describe("the prepared answer in the row", () => {
  it("is kept beside the copy, survives a new write of the copy, and is cleared on request", () => {
    const { db } = openUser();
    writeOnlinePrepared(db, copy.room, "{}");
    expect(readOnlinePrepared(db, copy.room)).toBeNull();
    writeOnlineGame(db, copy, info, 100);
    writeOnlinePrepared(db, copy.room, '{"kind":"defend","cardId":"i1","round":2}');
    writeOnlineGame(db, copy, info, 200);
    expect(readOnlinePrepared(db, copy.room)).toBe('{"kind":"defend","cardId":"i1","round":2}');
    expect(readOnlineGame(db, copy.room)?.copy).toEqual(copy);
    writeOnlinePrepared(db, copy.room, null);
    expect(readOnlinePrepared(db, copy.room)).toBeNull();
  });

  it("goes when the game is over or stopped, and stays when only the turn changes", () => {
    const { db } = openUser();
    writeOnlineGame(db, copy, info, 100);
    writeOnlinePrepared(db, copy.room, "x");
    setOnlineState(db, copy.room, "playing", undefined, "theirs", 150);
    expect(readOnlinePrepared(db, copy.room)).toBe("x");
    setOnlineState(db, copy.room, "over", undefined, undefined, 200);
    expect(readOnlinePrepared(db, copy.room)).toBeNull();
    writeOnlinePrepared(db, copy.room, "y");
    setOnlineState(db, copy.room, "stopped", undefined, undefined, 300);
    expect(readOnlinePrepared(db, copy.room)).toBeNull();
  });

  it("goes with the row when the game is done on this device", () => {
    const { db } = openUser();
    writeOnlineGame(db, copy, info, 100);
    writeOnlinePrepared(db, copy.room, "x");
    deleteOnlineGame(db, copy.room);
    expect(readOnlinePrepared(db, copy.room)).toBeNull();
  });
});

describe("the thanks in the row", () => {
  it("is kept through the next write of the copy, listed with no copy, and none for a row with no thanks", () => {
    const { db } = openUser();
    writeOnlineGame(db, copy, info, 100);
    expect(listOnlineGames(db)[0]?.thanked).toBeNull();
    writeOnlineThanked(db, copy.room, "goodPlans");
    writeOnlineGame(db, copy, info, 200);
    expect(listOnlineGames(db)[0]?.thanked).toBe("goodPlans");
    expect(readOnlineGame(db, copy.room)?.thanked).toBe("goodPlans");
    // A room with no row writes nothing.
    writeOnlineThanked(db, "x".repeat(22), "goodPlans");
    expect(listOnlineGames(db)).toHaveLength(1);
  });
});

describe("the last number shown and the recap in the row", () => {
  it("has no number until the table keeps one, keeps it through a new write of the copy, and only moves it forward", () => {
    const { db } = openUser();
    writeOnlineShown(db, copy.room, 4);
    expect(readOnlineShown(db, copy.room)).toBeNull();
    writeOnlineGame(db, copy, info, 100);
    expect(readOnlineShown(db, copy.room)).toBeNull();
    writeOnlineShown(db, copy.room, 3);
    writeOnlineGame(db, copy, info, 200);
    expect(readOnlineShown(db, copy.room)).toBe(3);
    writeOnlineShown(db, copy.room, 2);
    expect(readOnlineShown(db, copy.room)).toBe(3);
    writeOnlineShown(db, copy.room, 7);
    expect(readOnlineShown(db, copy.room)).toBe(7);
  });

  it("writes the recap with each copy, lists it with no copy, and reads a row from before it as none", () => {
    const { db, sqlite } = openUser();
    writeOnlineGame(db, copy, { ...info, recap: '{"m":"Passed"}' }, 100);
    expect(listOnlineGames(db)[0]?.recap).toBe('{"m":"Passed"}');
    writeOnlineGame(db, copy, info, 200);
    expect(listOnlineGames(db)[0]?.recap).toBeNull();
    sqlite.prepare("UPDATE online_games SET recap = NULL, shown_n = NULL").run();
    expect(readOnlineGame(db, copy.room)?.recap).toBeNull();
    expect(readOnlineShown(db, copy.room)).toBeNull();
  });

  it("tells the screens that read the rows after each write, a turn change and a delete, and stops after unsubscribe", () => {
    const { db } = openUser();
    let heard = 0;
    const before = onlineGamesVersion();
    const off = subscribeOnlineGames(() => (heard += 1));
    writeOnlineGame(db, copy, { ...info, turn: "theirs" }, 100);
    setOnlineState(db, copy.room, "playing", undefined, "mine", 200);
    deleteOnlineGame(db, copy.room);
    expect(heard).toBe(3);
    expect(onlineWaitingCount(db)).toBe(0);
    writeOnlineGame(db, copy, { ...info, turn: "mine" }, 250);
    expect(onlineWaitingCount(db)).toBe(1);
    setOnlineState(db, copy.room, "over", undefined, "mine", 260);
    expect(onlineWaitingCount(db)).toBe(0);
    expect(onlineGamesVersion()).toBe(before + 5);
    off();
    writeOnlineGame(db, copy, info, 300);
    expect(heard).toBe(5);
  });
});
