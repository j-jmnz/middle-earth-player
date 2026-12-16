// The table's one quiet line (docs/architecture.md, The table and the result): each status names the connection, the other player and the newer-stamp case in its own words.
import { describe, expect, it } from "vitest";

import { endedWords, onlineTablesSummary, resignAsked, statusLine, statusMismatch, updateTableLine, waitingUpdateLine } from "./words";
import { giveSeatButton, givenTitle, leaveSheetBody } from "./seat/words";

const NOW = Date.UTC(2026, 11, 16, 12, 0);

describe("statusLine", () => {
  it("says nothing while the table is live and the other player is here", () => {
    expect(statusLine({ kind: "live" }, { name: "Gimli", connected: true }, true, NOW)).toBeNull();
    expect(statusLine({ kind: "live" }, null, true, NOW)).toBeNull();
  });

  it("names the other player when they are away", () => {
    expect(statusLine({ kind: "live" }, { name: "Gimli", connected: false }, true, NOW)).toBe("Gimli is away.");
    expect(statusLine({ kind: "live" }, { name: "Gimli", connected: false, awaySince: NOW - 4 * 60_000 }, true, NOW)).toBe("Gimli has been away for 4 min.");
  });

  it("tells a web page and an installed app that a newer version is needed, in the words of each", () => {
    expect(statusLine({ kind: "update", needs: null }, null, true, NOW)).toBe(updateTableLine(true));
    expect(updateTableLine(true)).toMatch(/page/);
    expect(updateTableLine(false)).toBe("This table needs a newer version of the app.");
    expect(statusLine({ kind: "update", needs: null }, null, false, NOW)).toBe(updateTableLine(false));
    expect(updateTableLine(false)).not.toMatch(/page/);
  });

  it("names the player a newer build waits for", () => {
    expect(statusLine({ kind: "waiting", waitingFor: "Gimli" }, null, true, NOW)).toBe(waitingUpdateLine("Gimli"));
    expect(waitingUpdateLine(null)).toMatch(/other player/);
  });

  it("has a line for every state a player must hear about, and none for a lobby or a finished table", () => {
    for (const status of [{ kind: "connecting" }, { kind: "disconnected" }, { kind: "syncing" }, { kind: "repairing" }, { kind: "mismatch" }, { kind: "stopped", reason: "world" }, { kind: "stopped", reason: "diverged" }] as const) {
      expect(statusLine(status as never, null, true, NOW)?.length).toBeGreaterThan(0);
    }
    expect(statusLine({ kind: "lobby" }, null, true, NOW)).toBeNull();
    expect(statusLine({ kind: "over" }, null, true, NOW)).toBeNull();
  });

  it("says why a place at a table ended, for a seat given up, a game that went on at one device and a game that was ended", () => {
    expect(endedWords("gave")).toBe("You gave your seat to the other player.");
    expect(endedWords("taken")).toMatch(/went on at one device/);
    expect(endedWords("ended")).toMatch(/was ended/);
    expect(statusLine({ kind: "given", by: "Aragorn" }, null, true, NOW)).toBeNull();
  });

  it("names the other player in the Leave sheet and in the given seat", () => {
    expect(leaveSheetBody("Gimli")).toBe("The table stays open, and you can come back. If you do not plan to come back, give your seat to Gimli. Gimli then plays the two seats without you.");
    expect(giveSeatButton("Gimli")).toBe("Give my seat to Gimli");
    expect(givenTitle("Aragorn")).toBe("Aragorn gave you their seat");
  });

  it("words the resign proposal with the asker's name", () => {
    expect(resignAsked("Aragorn")).toBe("Aragorn asks to resign. If you agree, the game ends as a loss.");
  });
});

describe("the mismatch line", () => {
  it("says what Continue does, with the other player's name", () => {
    expect(statusLine({ kind: "mismatch" }, { name: "Gimli", connected: true }, true, NOW)).toBe(statusMismatch("Gimli"));
    expect(statusMismatch("Gimli")).toBe("Your app plays this game differently. Continue shows Gimli's game in place of yours.");
  });
});

describe("onlineTablesSummary", () => {
  it("counts the tables on the folded header", () => {
    expect(onlineTablesSummary(0, 0)).toBe("No tables");
    expect(onlineTablesSummary(1, 0)).toBe("1 table");
    expect(onlineTablesSummary(3, 0)).toBe("3 tables");
  });

  it("adds how many tables wait on the player", () => {
    expect(onlineTablesSummary(3, 2)).toBe("3 tables \u00B7 Your turn at 2");
  });
});
