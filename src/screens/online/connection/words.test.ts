// The words of the player's own connection and of the other player's presence (connection/words.ts, connection/view.ts).
import { describe, expect, it } from "vitest";

import { BACK_MS, DOWN_GRACE_MS, connectionDown, phaseAfter, retrySeconds } from "./view";
import { awayLong, awayNote, awayShort, awaySpan, bannerLine, retryWords, turnOtherAwayLabel } from "./words";
import { wordsNow } from "../../../ui/words";

const MIN = 60_000;
const NOW = new Date(2026, 11, 16, 12, 0).getTime();

describe("the banner's words", () => {
  it("says the connection is lost, that the game is saved and when the app tries again", () => {
    expect(bannerLine(5, wordsNow())).toBe("No connection to the table. Your game is saved. The app tries again in 5 seconds.");
    expect(retryWords(1)).toBe("The app tries again in 1 second.");
  });

  it("says the app is trying now when no wait is known or the wait is over", () => {
    expect(retryWords(null)).toBe("The app is trying again.");
    expect(retryWords(0)).toBe("The app is trying again.");
    expect(bannerLine(null, wordsNow())).toContain("Your game is saved.");
  });

  it("holds the other sentences of the feature", () => {
    expect([wordsNow().onCoTryNow, wordsNow().onCoBackLine, wordsNow().onCoNotSent]).toEqual(["Try now", "The connection is back.", "Not sent while there is no connection."]);
  });
});

describe("the time away", () => {
  it("reads the unit that fits: now under a minute or with no time, minutes, hours, then the day it left", () => {
    expect(awaySpan(null, NOW)).toEqual({ unit: "now" });
    expect(awaySpan(NOW - 59_000, NOW)).toEqual({ unit: "now" });
    expect(awaySpan(NOW - 4 * MIN - 10_000, NOW)).toEqual({ unit: "min", n: 4 });
    expect(awaySpan(NOW - 59 * MIN, NOW)).toEqual({ unit: "min", n: 59 });
    expect(awaySpan(NOW - 60 * MIN, NOW)).toEqual({ unit: "hour", n: 1 });
    expect(awaySpan(NOW - 23 * 60 * MIN, NOW)).toEqual({ unit: "hour", n: 23 });
    const day = NOW - 24 * 60 * MIN;
    expect(awaySpan(day, NOW)).toEqual({ unit: "day", at: day });
  });

  it("words the short state and the quiet line from one span", () => {
    expect(awayShort(awaySpan(null, NOW), NOW)).toBe("away");
    expect(awayShort(awaySpan(NOW - 4 * MIN, NOW), NOW)).toBe("away 4 min");
    expect(awayShort(awaySpan(NOW - 2 * 60 * MIN, NOW), NOW)).toBe("away 2 h");
    const since = new Date(2026, 11, 14, 9, 0).getTime();
    expect(awayShort(awaySpan(since, NOW), NOW)).toBe("away since 14 December");
    expect(awayLong("Sam", awaySpan(null, NOW), NOW)).toBe("Sam is away.");
    expect(awayLong("Sam", awaySpan(NOW - 4 * MIN, NOW), NOW)).toBe("Sam has been away for 4 min.");
    expect(awayLong("Sam", awaySpan(NOW - 2 * 60 * MIN, NOW), NOW)).toBe("Sam has been away for 2 h.");
    expect(awayLong("Sam", awaySpan(since, NOW), NOW)).toBe("Sam has been away since 14 December.");
  });

  it("says in the dock's note that the seat is kept, and names the state for a screen reader", () => {
    expect(awayNote("Sam", wordsNow())).toBe("Sam is away. The seat is kept, and the game goes on when Sam comes back.");
    expect(turnOtherAwayLabel("Sam", false, "away 4 min", wordsNow())).toBe("Sam, away 4 min");
    expect(turnOtherAwayLabel("Sam", true, "away 4 min", wordsNow())).toBe("Sam, deciding, away 4 min");
  });
});

describe("the connection's phase", () => {
  it("is down only for a table that joined once and lost its socket", () => {
    expect(connectionDown({ kind: "disconnected" })).toBe(true);
    for (const status of [{ kind: "connecting" }, { kind: "live" }, { kind: "syncing" }, { kind: "repairing" }, { kind: "mismatch" }, { kind: "update", needs: null }, { kind: "waiting", waitingFor: null }, { kind: "stopped", reason: "difference" }] as const) expect(connectionDown(status), status.kind).toBe(false);
  });

  it("shows the banner after the grace, says the connection is back once, and never says it for a drop the banner did not show", () => {
    expect(DOWN_GRACE_MS).toBeGreaterThan(0);
    expect(BACK_MS).toBeGreaterThan(0);
    expect(phaseAfter("up", "down-for-grace")).toBe("down");
    expect(phaseAfter("down", "up")).toBe("back");
    expect(phaseAfter("up", "up")).toBe("up");
    expect(phaseAfter("back", "back-done")).toBe("up");
    expect(phaseAfter("down", "back-done")).toBe("down");
    expect(phaseAfter("back", "down")).toBe("up");
    expect(phaseAfter("down", "down")).toBe("down");
  });

  it("counts whole seconds to the next try, never below zero", () => {
    expect(retrySeconds(null, 0)).toBeNull();
    expect(retrySeconds(5_000, 0)).toBe(5);
    expect(retrySeconds(5_000, 4_100)).toBe(1);
    expect(retrySeconds(5_000, 9_000)).toBe(0);
  });
});
