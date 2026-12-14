// The count signal (signal.ts): the flags from the last day sent, who may send, once a day, and a failed request leaving the record as it was.
import { describe, expect, it } from "vitest";

import { EMPTY_RECORD, type StatsRecord } from "./record";
import { dayOf } from "../../../stats/period.ts";
import { flagsFor, sendSignal, signalMayGo, type SignalIo } from "./signal";

const at = (day: string, time = "10:00:00"): number => Date.parse(`${day}T${time}Z`);

describe("flagsFor", () => {
  it("is a first of everything for a device that never sent", () => {
    expect(flagsFor(null, at("2026-12-14"))).toEqual({ firstToday: true, firstThisWeek: true, firstThisMonth: true, firstEver: true });
  });

  it("is a first of the day only the next day of the same week and month", () => {
    // 2026-12-14 is a Monday: the 15th is in the same ISO week.
    expect(flagsFor("2026-12-14", at("2026-12-15"))).toEqual({ firstToday: true, firstThisWeek: false, firstThisMonth: false, firstEver: false });
  });

  it("is a first of the week the Monday after, and of the month in the next month", () => {
    expect(flagsFor("2026-12-13", at("2026-12-14")).firstThisWeek).toBe(true);
    expect(flagsFor("2026-12-14", at("2026-12-21")).firstThisMonth).toBe(false);
    expect(flagsFor("2026-12-31", at("2027-01-01"))).toEqual({ firstToday: true, firstThisWeek: false, firstThisMonth: true, firstEver: false });
  });

  it("keeps the flags consistent: a first of a week or month is a first of the day, a first ever of its month", () => {
    for (const [last, now] of [["2026-11-30", "2026-12-01"], ["2026-12-06", "2026-12-07"], ["2026-12-14", "2026-12-15"], ["2026-12-31", "2027-01-01"], [null, "2026-12-15"]] as const) {
      const flags = flagsFor(last, at(now));
      expect(!flags.firstEver || flags.firstThisMonth).toBe(true);
      expect(!flags.firstThisMonth || flags.firstToday).toBe(true);
      expect(!flags.firstThisWeek || flags.firstToday).toBe(true);
    }
  });

  it("does not make a first of the month a first of the week: 2027-01-01 is in the ISO week of 2026-12-31", () => {
    expect(flagsFor("2026-12-31", at("2027-01-01"))).toEqual({ firstToday: true, firstThisWeek: false, firstThisMonth: true, firstEver: false });
  });
});

describe("signalMayGo", () => {
  it("never sends with the switch off", () => {
    expect(signalMayGo({ ...EMPTY_RECORD, signal: false, shown: true }, true)).toBe(false);
  });

  it("sends from a signed-in device's first open", () => {
    expect(signalMayGo(EMPTY_RECORD, true)).toBe(true);
  });

  it("waits on a signed-out device until the sheet was shown, unless a signal went earlier", () => {
    expect(signalMayGo(EMPTY_RECORD, false)).toBe(false);
    expect(signalMayGo({ ...EMPTY_RECORD, shown: true }, false)).toBe(true);
    expect(signalMayGo({ ...EMPTY_RECORD, lastDay: "2026-12-01" }, false)).toBe(true);
  });
});

function setup(record: StatsRecord, signedIn: boolean, now = at("2026-12-14"), result: "ok" | "failed" | "refused" = "ok") {
  const sent: unknown[] = [];
  const kept: string[] = [];
  const io: SignalIo = {
    record: () => record,
    signedIn: async () => signedIn,
    keep: (day) => kept.push(day),
    now: () => now,
    client: "phone",
    version: "1.2.3",
    send: async (body) => {
      sent.push(body);
      return result;
    },
  };
  return { io, sent, kept };
}

describe("sendSignal", () => {
  it("sends the four flags, the kind of app and its version, and remembers the day", async () => {
    const { io, sent, kept } = setup({ ...EMPTY_RECORD, shown: true }, false);
    expect(await sendSignal(io)).toBe("sent");
    expect(sent).toEqual([{ firstToday: true, firstThisWeek: true, firstThisMonth: true, firstEver: true, client: "phone", version: "1.2.3" }]);
    expect(kept).toEqual(["2026-12-14"]);
  });

  it("sends at most once a day", async () => {
    const { io, sent } = setup({ ...EMPTY_RECORD, shown: true, lastDay: dayOf(at("2026-12-14", "00:00:01")) }, false);
    expect(await sendSignal(io)).toBe("today");
    expect(sent).toEqual([]);
  });

  it("sends nothing before the sheet on a signed-out device, and nothing with the switch off", async () => {
    const waiting = setup(EMPTY_RECORD, false);
    expect(await sendSignal(waiting.io)).toBe("waiting");
    expect(waiting.sent).toEqual([]);
    const off = setup({ ...EMPTY_RECORD, signal: false, shown: true }, true);
    expect(await sendSignal(off.io)).toBe("off");
    expect(off.sent).toEqual([]);
  });

  it("sends from a signed-in device with no sheet", async () => {
    const { io, sent } = setup(EMPTY_RECORD, true);
    expect(await sendSignal(io)).toBe("sent");
    expect(sent).toHaveLength(1);
  });

  it("leaves the record as it was when the request does not pass", async () => {
    for (const result of ["failed", "refused"] as const) {
      const { io, kept } = setup({ ...EMPTY_RECORD, shown: true }, false, at("2026-12-14"), result);
      expect(await sendSignal(io)).toBe("failed");
      expect(kept).toEqual([]);
    }
  });
});
