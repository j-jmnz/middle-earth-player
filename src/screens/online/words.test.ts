// The table's one quiet line (docs/architecture.md, The table and the result): each status names the connection, the other player and the newer-stamp case in its own words.
import { describe, expect, it } from "vitest";

import { endedWords, failedWords, inviteRowLine, notOpenedWords, resignAsked, statusLine, statusMismatch, updateTableLine, waitingUpdateLine } from "./words";
import { tableLine } from "./public/words";
import { giveSeatButton, givenTitle, leaveSheetBody } from "./seat/words";
import { wordsNow } from "../../ui/words";

const NOW = Date.UTC(2026, 11, 16, 12, 0);

describe("no place at a table", () => {
  it("says what stopped the connect: the table server out of reach, a room that did not answer, or the account server's refusal", () => {
    const w = wordsNow();
    expect(failedWords({ reason: "no_socket" }, w)).toBe("This device cannot reach the table server. A VPN, a firewall or a network filter can block it. Try another network, such as mobile data.");
    expect(failedWords({ reason: "no_answer" }, w)).toBe("The table server did not answer. Check the connection, then try again.");
    expect(failedWords({ reason: "rate_limited", retryAfter: 36_000 }, w)).toBe("You did that too often. Try again in 10 h.");
    expect(failedWords({ reason: "offline" }, w)).toBe(w.acctRefuseOffline);
  });

  it("gives the host the reason of each way an opening ends", () => {
    const w = wordsNow();
    expect(notOpenedWords({ kind: "blocked", reason: "room_limit" }, true, w)).toBe(w.acctRefuseRoomLimit);
    expect(notOpenedWords({ kind: "update" }, false, w)).toBe(updateTableLine(false, w));
    expect(notOpenedWords({ kind: "refused" }, false, w)).toBe("The table did not open. Check the connection, then try again.");
    expect(notOpenedWords({ kind: "failed", reason: "no_socket" }, true, w)).toBe(w.onNoTableServer);
  });
});

describe("statusLine", () => {
  it("says nothing while the table is live and the other player is here", () => {
    expect(statusLine({ kind: "live" }, { name: "Gimli", connected: true }, true, NOW, wordsNow())).toBeNull();
    expect(statusLine({ kind: "live" }, null, true, NOW, wordsNow())).toBeNull();
  });

  it("names the other player when they are away", () => {
    expect(statusLine({ kind: "live" }, { name: "Gimli", connected: false }, true, NOW, wordsNow())).toBe("Gimli is away.");
    expect(statusLine({ kind: "live" }, { name: "Gimli", connected: false, awaySince: NOW - 4 * 60_000 }, true, NOW, wordsNow())).toBe("Gimli has been away for 4 min.");
  });

  it("tells a web page and an installed app that a newer version is needed, in the words of each", () => {
    expect(statusLine({ kind: "update", needs: null }, null, true, NOW, wordsNow())).toBe(updateTableLine(true, wordsNow()));
    expect(updateTableLine(true, wordsNow())).toMatch(/page/);
    expect(updateTableLine(false, wordsNow())).toBe("This table needs a newer version of the app.");
    expect(statusLine({ kind: "update", needs: null }, null, false, NOW, wordsNow())).toBe(updateTableLine(false, wordsNow()));
    expect(updateTableLine(false, wordsNow())).not.toMatch(/page/);
  });

  it("names the player a newer build waits for", () => {
    expect(statusLine({ kind: "waiting", waitingFor: "Gimli" }, null, true, NOW, wordsNow())).toBe(waitingUpdateLine("Gimli", wordsNow()));
    expect(waitingUpdateLine(null, wordsNow())).toMatch(/other player/);
  });

  it("has a line for every state a player must hear about, and none for a lobby or a finished table", () => {
    for (const status of [{ kind: "connecting" }, { kind: "disconnected" }, { kind: "syncing" }, { kind: "repairing" }, { kind: "mismatch" }, { kind: "stopped", reason: "world" }, { kind: "stopped", reason: "diverged" }] as const) {
      expect(statusLine(status as never, null, true, NOW, wordsNow())?.length).toBeGreaterThan(0);
    }
    expect(statusLine({ kind: "lobby" }, null, true, NOW, wordsNow())).toBeNull();
    expect(statusLine({ kind: "over" }, null, true, NOW, wordsNow())).toBeNull();
  });

  it("says why a place at a table ended, for a seat given up, a game that went on at one device and a game that was ended", () => {
    expect(endedWords("gave")).toBe("You gave your seat to the other player.");
    expect(endedWords("taken")).toMatch(/went on at one device/);
    expect(endedWords("ended")).toMatch(/was ended/);
    expect(statusLine({ kind: "given", by: "Aragorn" }, null, true, NOW, wordsNow())).toBeNull();
  });

  it("names the other player in the Leave sheet and in the given seat", () => {
    expect(leaveSheetBody("Gimli", wordsNow())).toBe("The table stays open, and you can come back. If you do not plan to come back, give your seat to Gimli. Gimli then plays the two seats without you.");
    expect(giveSeatButton("Gimli", wordsNow())).toBe("Give my seat to Gimli");
    expect(givenTitle("Aragorn", wordsNow())).toBe("Aragorn gave you their seat");
  });

  it("words the resign proposal with the asker's name", () => {
    expect(resignAsked("Aragorn", wordsNow())).toBe("Aragorn asks to resign. If you agree, the game ends as a loss.");
  });
});

describe("the mismatch line", () => {
  it("says what Continue does, with the other player's name", () => {
    expect(statusLine({ kind: "mismatch" }, { name: "Gimli", connected: true }, true, NOW, wordsNow())).toBe(statusMismatch("Gimli", wordsNow()));
    expect(statusMismatch("Gimli", wordsNow())).toBe("Your app plays this game differently. Continue shows Gimli's game in place of yours.");
  });
});

describe("the line of a table with a house rule number", () => {
  it("names the number and the mark in the public list's line and the invite page's row, and keeps a table as printed as it was", () => {
    expect(tableLine(3, "Normal")).toBe("Scenario 3 \u00B7 Normal");
    expect(tableLine(3, "Normal", undefined)).toBe(tableLine(3, "Normal"));
    expect(tableLine(3, "Easy", 1)).toBe("Scenario 3 \u00B7 Easy");
    expect(tableLine(3, "Normal", 2)).toBe("Scenario 3 \u00B7 Normal, 2 resources each \u00B7 House rule");
    expect(tableLine(null, null)).toBe("");
    expect(inviteRowLine("Normal", 29)).toBe([wordsNow().onHostWord, "Normal", wordsNow().onThreatWord({ threat: 29 })].join(" \u00B7 "));
    expect(inviteRowLine("Easy", 29, 3)).toContain("Easy, 3 resources each \u00B7 House rule");
    expect(inviteRowLine("Easy", null, 3)).toBe(`${wordsNow().onHostWord} \u00B7 Easy, 3 resources each \u00B7 House rule`);
  });
});
