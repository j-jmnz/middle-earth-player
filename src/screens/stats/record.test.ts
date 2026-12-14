// The device's statistics record (record.ts): defaults, a record that does not read, and changes kept in the store at once and written one after another.
import { describe, expect, it } from "vitest";

import { bindRecord, changeRecord, EMPTY_RECORD, parseRecord, recordWritten, serializeRecord, statsStore, type RecordPlace } from "./record";

describe("parseRecord", () => {
  it("defaults a missing record: the count signal on, the games off, nothing shown", () => {
    expect(parseRecord(null)).toEqual({ signal: true, reports: false, shown: false, gamesAnswered: false, lastDay: null });
  });

  it("reads each field and drops one of the wrong kind", () => {
    expect(parseRecord(JSON.stringify({ signal: false, reports: true, shown: true, gamesAnswered: true, lastDay: "2026-12-14" }))).toEqual({ signal: false, reports: true, shown: true, gamesAnswered: true, lastDay: "2026-12-14" });
    expect(parseRecord(JSON.stringify({ signal: "no", reports: "yes", lastDay: "yesterday" }))).toEqual(EMPTY_RECORD);
    expect(parseRecord("not json")).toEqual(EMPTY_RECORD);
    expect(parseRecord("[]")).toEqual(EMPTY_RECORD);
  });

  it("holds no identifier: a record has exactly these fields", () => {
    expect(Object.keys(EMPTY_RECORD).sort()).toEqual(["gamesAnswered", "lastDay", "reports", "shown", "signal"]);
  });
});

describe("the store", () => {
  it("reads the place, and writes each change in order", async () => {
    let held: string | null = serializeRecord({ ...EMPTY_RECORD, reports: true });
    const writes: string[] = [];
    const place: RecordPlace = {
      get: async () => held,
      set: async (value) => {
        writes.push(value);
        held = value;
      },
    };
    expect((await bindRecord(place)).reports).toBe(true);
    expect(statsStore.getState().loaded).toBe(true);
    changeRecord({ signal: false });
    changeRecord({ lastDay: "2026-12-14" });
    expect(statsStore.getState().record).toMatchObject({ signal: false, lastDay: "2026-12-14", reports: true });
    await recordWritten();
    expect(writes).toHaveLength(2);
    expect(parseRecord(held)).toMatchObject({ signal: false, lastDay: "2026-12-14" });
  });

  it("keeps a change for this launch when the place fails", async () => {
    await bindRecord({ get: async () => null, set: async () => Promise.reject(new Error("full")) });
    changeRecord({ shown: true });
    await recordWritten();
    expect(statsStore.getState().record.shown).toBe(true);
  });
});
