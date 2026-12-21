// Two online sessions against the real pure room, in memory (docs/architecture.md, Online session; docs/plans/online-multiplayer.md, 8): a refused move, a move that shows a hidden card, a drop and a resume,
// Undo, a void number, a difference healed by the replay and one the host's state copy repairs, a second difference, a state copy that fails its check, and a build that crosses an update.
import { beforeAll, describe, expect, it } from "vitest";

import { withThreat } from "../../../rules/core/state.ts";
import { ENGINE_VERSION } from "../../../rules/engine/version.ts";
import { onlineDigest } from "../../../rules/engine/online-digest.ts";
import type { Net, Peer } from "../../../../test/harness/online/double.ts";
import { differing, offered, onlineKit, type Kit } from "../../../../test/harness/online/kit.ts";

import { faultReport } from "./report.ts";
import { canUndo, continued, statusOf } from "./view.ts";

let kit: Kit;
beforeAll(async () => {
  kit = await onlineKit();
}, 60_000);

const keep = { type: "Keep" } as const;
const sayIn = (net: Net, peer: Peer, message: Parameters<Net["say"]>[1]) => net.say(peer, message);
/** The online digest of what a session confirmed. */
const digestOfConfirmed = (peer: Peer): string => onlineDigest(peer.session.confirmed!);
/** Both sessions end on one table. */
const agree = (net: Net): void => {
  const [a, b] = net.peers;
  expect(digestOfConfirmed(a)).toBe(digestOfConfirmed(b));
  expect(a.session.applied).toBe(b.session.applied);
  expect(a.session.applied).toBe(net.h.room.log.length);
};

describe("a table that deals a house rule number", () => {
  it("shows both sessions the room's number, keeps it in the stored copy and puts it in a fault report", () => {
    const net = kit.net({ startingResources: 2 });
    const [a, b] = net.peers;
    expect(a.session.room?.startingResources).toBe(2);
    expect(b.session.room?.startingResources).toBe(2);
    net.act(a, { type: "intent", intent: keep });
    expect(a.copy?.game).toEqual({ scenarioId: kit.spec.scenarioId, difficulty: "Normal", startingResources: 2 });
    expect(b.copy?.game.startingResources).toBe(2);
  });

  it("puts the number in the fault report of a stopped table, so the game replays", () => {
    const net = kit.net({ startingResources: 3, patches: [{}, { reduce: differing((_state, intent) => intent.type === "Keep") }] });
    const [a, b] = net.peers;
    net.act(a, { type: "intent", intent: keep });
    net.act(b, { type: "intent", intent: keep });
    expect(net.h.room.head?.stopped).toBe("difference");
    expect(faultReport(a.session)?.startingResources).toBe(3);
    net.act(a, { type: "report" });
    expect(net.h.reports[0]?.report).toMatchObject({ startingResources: 3 });
  });

  it("names no number at a table as printed", () => {
    const net = kit.net();
    const [a] = net.peers;
    expect(a.session.room).not.toHaveProperty("startingResources");
    net.act(a, { type: "intent", intent: keep });
    expect(a.copy?.game).toEqual({ scenarioId: kit.spec.scenarioId, difficulty: "Normal" });
  });
});

describe("a game of two sessions", () => {
  it("agrees on each entry and the room stores each check", () => {
    const net = kit.net();
    const [a, b] = net.peers;
    expect(statusOf(a.session)).toEqual({ kind: "live" });
    net.act(a, { type: "intent", intent: keep });
    net.act(b, { type: "intent", intent: keep });
    net.act(a, { type: "intent", intent: { type: "Pass" } });
    agree(net);
    expect(net.h.room.log.map((entry) => entry.check !== undefined)).toEqual([true, true, true]);
    // The checks are the tableDigest each session computed for the entry.
    expect(a.session.active?.checks).toEqual(net.h.room.log.map((entry) => entry.check));
    expect(a.session.tail).toEqual({});
    expect(b.session.active?.intents.map((intent) => intent.type)).toEqual(["Keep", "Keep", "Pass"]);
    expect(a.copy?.entries).toHaveLength(3);
  });

  it("shows the other player's move with its steps", () => {
    const net = kit.net();
    const [a, b] = net.peers;
    net.act(a, { type: "intent", intent: keep });
    expect(b.moves.map((move) => [move.n, move.seat, move.intent.type])).toEqual([[1, 0, "Keep"]]);
    expect(b.moves[0]?.steps).toBeDefined();
  });

  it("offers a move only in this seat's window and sends nothing for another seat's", () => {
    const net = kit.net();
    const [a, b] = net.peers;
    const before = net.h.room.log.length;
    net.act(b, { type: "intent", intent: keep });
    expect(b.notices.at(-1)).toMatch(/not that seat's turn/);
    expect(net.h.room.log).toHaveLength(before);
    expect(b.session.pending).toBeNull();
    expect(b.session.shown).toBe(b.session.confirmed);
    expect(a.session.confirmed).toBe(a.session.shown);
  });

  it("refuses a move the room answers as stale, goes back to the confirmed table by reference and never sends it again", () => {
    const net = kit.net();
    const [a, b] = net.peers;
    const confirmed = a.session.confirmed;
    net.feed(a, { type: "intent", intent: keep });
    // A move that shows nothing hidden shows at once.
    expect(a.session.shown).not.toBe(confirmed);
    expect(a.session.confirmed).toBe(confirmed);
    // The other seat's proposal reaches the room first, so the room answers a stale base.
    sayIn(net, b, { type: "option", base: 0, id: "rival", option: "openHands", value: true });
    net.settle();
    expect(net.h.room.log.map((entry) => entry.kind)).toEqual(["proposal"]);
    expect(a.session.pending).toBeNull();
    expect(a.session.shown).toBe(a.session.confirmed);
    expect(a.notices.at(-1)).toMatch(/other player moved first/);
    net.advance(30_000);
    expect(a.sent.filter((message) => message.type === "intent")).toHaveLength(1);
    agree(net);
  });

  it("shows a move that showed a hidden card only at the room's answer", () => {
    const net = kit.net();
    const [a, b] = net.peers;
    const mulligan = offered(a.session.confirmed!, kit.ctx, "Mulligan");
    const shownBefore = a.tables.length;
    net.feed(a, { type: "intent", intent: mulligan });
    // Sent, not shown: the table is still the confirmed one.
    expect(a.session.pending).not.toBeNull();
    expect(a.session.shown).toBe(a.session.confirmed);
    expect(a.tables).toHaveLength(shownBefore);
    net.settle();
    expect(a.session.pending).toBeNull();
    expect(a.tables.length).toBeGreaterThan(shownBefore);
    expect(a.moves.at(-1)?.intent.type).toBe("Mulligan");
    expect(b.moves.at(-1)?.intent.type).toBe("Mulligan");
    agree(net);
    // A move that showed a hidden card cannot be taken back.
    expect(canUndo(a.session)).toBe(false);
  });

  it("keeps only one message out and answers the player in words when it is not their turn or the room is busy", () => {
    const net = kit.net();
    const [a] = net.peers;
    net.feed(a, { type: "intent", intent: keep });
    net.feed(a, { type: "intent", intent: { type: "Pass" } });
    expect(a.notices.at(-1)).toBe("Waiting for the table");
  });
});

describe("a drop and a resume", () => {
  it("sends nothing while down, then takes the entries it missed and agrees", () => {
    const net = kit.net();
    const [a, b] = net.peers;
    net.cut(b);
    expect(statusOf(b.session)).toEqual({ kind: "disconnected" });
    net.act(a, { type: "intent", intent: keep });
    const sentBefore = b.sent.length;
    net.act(b, { type: "intent", intent: keep });
    expect(b.notices.at(-1)).toBe("Disconnected");
    expect(b.sent).toHaveLength(sentBefore);
    net.advance(6_000);
    expect(b.connected).toBe(true);
    net.settle();
    expect(statusOf(b.session)).toEqual({ kind: "live" });
    agree(net);
    net.act(b, { type: "intent", intent: keep });
    agree(net);
    expect(net.h.room.log).toHaveLength(2);
  });

  it("drops a move that was in flight when the connection was cut and goes back to the confirmed table", () => {
    const net = kit.net();
    const [a] = net.peers;
    net.feed(a, { type: "intent", intent: keep });
    net.cut(a);
    expect(a.session.pending).toBeNull();
    expect(a.session.shown).toBe(a.session.confirmed);
    net.advance(6_000);
    net.settle();
    expect(net.h.room.log).toHaveLength(0);
    agree(net);
  });

  it("opens from the copy the device kept, reads it in slices, resumes from its last number and agrees", () => {
    const net = kit.net();
    const [a, b] = net.peers;
    net.act(a, { type: "intent", intent: keep });
    expect(a.copy?.entries).toHaveLength(1);
    // The app is closed, the other player goes on, and the app opens again from its copy.
    net.cut(a);
    net.act(b, { type: "intent", intent: keep });
    net.reopen(a, kit.config("a2"));
    expect(a.session.applied).toBe(1);
    expect(onlineDigest(a.session.confirmed!)).not.toBe(onlineDigest(b.session.confirmed!));
    expect(statusOf(a.session)).toEqual({ kind: "connecting" });
    net.advance(6_000);
    net.settle();
    expect(statusOf(a.session)).toEqual({ kind: "live" });
    agree(net);
  });
});

describe("Undo", () => {
  it("takes back the player's own last move, for both seats", () => {
    const net = kit.net();
    const [a, b] = net.peers;
    const opening = a.session.confirmed;
    net.act(a, { type: "intent", intent: keep });
    expect(canUndo(a.session)).toBe(true);
    net.act(a, { type: "undo" });
    expect(net.h.room.log.map((entry) => entry.kind)).toEqual(["intent", "undo"]);
    expect(a.session.confirmed).toBe(opening);
    expect(onlineDigest(b.session.confirmed!)).toBe(onlineDigest(opening!));
    expect(a.session.active?.intents).toEqual([]);
    agree(net);
  });

  it("refuses Undo after the other player moved, in the session and in the room", () => {
    const net = kit.net();
    const [a, b] = net.peers;
    net.act(a, { type: "intent", intent: keep });
    net.act(b, { type: "intent", intent: keep });
    expect(canUndo(a.session)).toBe(false);
    net.act(a, { type: "undo" });
    expect(a.notices.at(-1)).toBe("There is no move of yours to take back");
    expect(b.session.stack.at(-1)?.seat).toBe(1);
  });

  it("refuses an Undo the room answers as stale because the other seat's entry came first", () => {
    const net = kit.net();
    const [a, b] = net.peers;
    net.act(a, { type: "intent", intent: keep });
    net.feed(a, { type: "undo" });
    // The other seat's proposal reaches the room first: Undo is made on an old number.
    sayIn(net, b, { type: "option", base: 1, id: "rival", option: "openHands", value: true });
    net.settle();
    expect(net.h.room.log.map((entry) => entry.kind)).toEqual(["intent", "proposal"]);
    expect(a.session.pending).toBeNull();
    expect(a.session.shown).toBe(a.session.confirmed);
    agree(net);
  });

  it("refuses Undo of a move that showed a hidden card, in the session", () => {
    const net = kit.net();
    const [a] = net.peers;
    net.act(a, { type: "intent", intent: offered(a.session.confirmed!, kit.ctx, "Mulligan") });
    const log = net.h.room.log.length;
    net.act(a, { type: "undo" });
    expect(a.notices.at(-1)).toBe("That move showed a hidden card");
    expect(net.h.room.log).toHaveLength(log);
  });
});

describe("a void number", () => {
  it("is void when both engines refuse an entry the room took, and the game goes on", () => {
    const net = kit.net();
    const [a, b] = net.peers;
    // The room reads no intent: seat 1 sends one that seat 0's window refuses, so both engines refuse it.
    sayIn(net, b, { type: "intent", base: 0, id: "rogue", intent: { type: "Keep" } });
    net.settle();
    expect(net.h.room.log[0]?.void).toBe(true);
    expect(net.h.room.head?.repair).toBeNull();
    expect(a.session.faults).toEqual([{ kind: "void", n: 1 }]);
    expect(b.session.faults).toEqual([{ kind: "void", n: 1 }]);
    expect(a.session.tail).toEqual({});
    expect(a.session.entries[0]?.void).toBe(true);
    expect(faultReport(a.session)?.entries).toHaveLength(1);
    net.act(a, { type: "intent", intent: keep });
    agree(net);
    expect(statusOf(a.session)).toEqual({ kind: "live" });
  });
});

describe("a difference", () => {
  it("is healed when each client replays the log from the deal", () => {
    const net = kit.net();
    const [a, b] = net.peers;
    net.act(a, { type: "intent", intent: keep });
    // One table drifts: a card of a seat's threat is changed behind the session's back.
    const drifted = withThreat(a.session.confirmed!, 1, 41);
    a.session = { ...a.session, confirmed: drifted, shown: drifted };
    net.act(b, { type: "intent", intent: keep });
    expect(net.h.room.head?.repair).toBeNull();
    expect(a.session.faults.map((fault) => fault.kind)).toEqual(["difference"]);
    expect(b.session.faults.map((fault) => fault.kind)).toEqual(["difference"]);
    expect(statusOf(a.session)).toEqual({ kind: "live" });
    agree(net);
    expect(net.h.room.log.every((entry) => entry.check !== undefined)).toBe(true);
    expect(net.h.room.base).toBeNull();
    expect(a.session.setFrom).toBeNull();
    net.act(a, { type: "intent", intent: { type: "Pass" } });
    agree(net);
  });

  it("is repaired by the host's state copy when the replay does not agree, and the game is marked as continued", () => {
    const net = kit.net({ patches: [{}, { reduce: differing((state, intent) => intent.type === "Keep" && state.activeSeat === 0) }] });
    const [a, b] = net.peers;
    net.act(a, { type: "intent", intent: keep });
    expect(net.h.room.base?.n).toBe(1);
    expect(net.h.room.head?.repair).toBeNull();
    expect(net.h.room.head?.copyUsed).toBe(true);
    for (const peer of [a, b]) {
      expect(peer.session.startN).toBe(1);
      expect(peer.session.setFrom).toBe(0);
      expect(continued(peer.session)).toBe(true);
      expect(peer.session.active?.from).toBeDefined();
      expect(peer.session.stack).toEqual([]);
      expect(peer.session.faults.map((fault) => fault.kind)).toEqual(["difference"]);
    }
    expect(digestOfConfirmed(a)).toBe(digestOfConfirmed(b));
    // Undo stops at the repair.
    net.act(a, { type: "undo" });
    expect(a.notices.at(-1)).toBe("There is no move of yours to take back");
    // The game goes on from the new start, and a client that joins late takes the base from the room.
    net.act(b, { type: "intent", intent: keep });
    agree(net);
    net.cut(b);
    net.advance(6_000);
    net.settle();
    expect(b.session.base?.n).toBe(1);
    agree(net);
  });

  it("stops the table for both when a second difference comes", () => {
    const net = kit.net({ patches: [{}, { reduce: differing((_state, intent) => intent.type === "Keep") }] });
    const [a, b] = net.peers;
    net.act(a, { type: "intent", intent: keep });
    expect(net.h.room.base?.n).toBe(1);
    net.act(b, { type: "intent", intent: keep });
    expect(net.h.room.head?.stopped).toBe("difference");
    for (const peer of [a, b]) expect(statusOf(peer.session)).toEqual({ kind: "stopped", reason: "difference" });
    const report = faultReport(a.session);
    expect(report?.faults.map((fault) => fault.kind)).toEqual(["difference", "difference", "stopped"]);
    expect(JSON.stringify(report)).not.toMatch(/alice|bob/);
    // Send report: the room takes it once and hands it on; a second tap sends nothing new.
    net.act(a, { type: "report" });
    expect(net.h.reports).toHaveLength(1);
    expect(net.h.reports[0]?.report).toMatchObject({ version: 1, faults: report?.faults });
    net.act(a, { type: "report" });
    expect(net.h.reports).toHaveLength(1);
    net.act(b, { type: "report" });
    expect(net.h.reports).toHaveLength(2);
    const log = net.h.room.log.length;
    net.act(a, { type: "intent", intent: { type: "Pass" } });
    expect(a.notices.at(-1)).toBe("The table is stopped");
    expect(net.h.room.log).toHaveLength(log);
    // A client that connects again is told it is stopped.
    net.cut(b);
    net.advance(6_000);
    net.settle();
    expect(statusOf(b.session)).toEqual({ kind: "stopped", reason: "difference" });
  });

  it("stops the table when the guest's check of the state copy fails", () => {
    const net = kit.net({ patches: [{}, { reduce: differing((state, intent) => intent.type === "Keep" && state.activeSeat === 0), expected: { scenarioId: "another-scenario", seatCount: 2 } }] });
    const [a, b] = net.peers;
    net.act(a, { type: "intent", intent: keep });
    expect(net.h.room.head?.stopped).toBe("check");
    expect(statusOf(a.session)).toEqual({ kind: "stopped", reason: "check" });
    expect(statusOf(b.session)).toEqual({ kind: "stopped", reason: "check" });
    expect(b.session.faults.some((fault) => fault.kind === "check")).toBe(true);
  });
});

describe("a resign", () => {
  it("needs the other player's OK and ends the game for both", () => {
    const net = kit.net();
    const [a, b] = net.peers;
    net.act(a, { type: "resign" });
    expect(a.session.confirmed?.lost).toBe(false);
    net.act(b, { type: "reply", ok: true });
    for (const peer of [a, b]) {
      expect(peer.session.confirmed?.lost).toBe(true);
      expect(statusOf(peer.session)).toEqual({ kind: "over" });
    }
    agree(net);
    expect(net.h.room.log.every((entry) => entry.check !== undefined)).toBe(true);
    net.act(a, { type: "intent", intent: keep });
    expect(a.notices.at(-1)).toBe("The game is over");
  });
});

describe("a withdrawn resign", () => {
  it("closes the request when the player who asked takes it back, and the game goes on", () => {
    const net = kit.net();
    const [a, b] = net.peers;
    net.act(a, { type: "resign" });
    expect(b.session.room?.proposal).toMatchObject({ seat: 0 });
    net.act(a, { type: "reply", ok: true });
    expect(a.notices.at(-1)).toBe("There is nothing to answer");
    net.act(a, { type: "reply", ok: false });
    for (const peer of [a, b]) {
      expect(peer.session.room?.proposal).toBeNull();
      expect(peer.session.confirmed?.lost).toBe(false);
    }
  });
});

describe("play again", () => {
  it("tells the other seat the code of the new table and keeps the first code", () => {
    const net = kit.net();
    const [a, b] = net.peers;
    net.act(a, { type: "again", code: "fresh_code_abcdefghij_" });
    expect(b.session.room?.next).toBe("fresh_code_abcdefghij_");
    expect(a.session.room?.next).toBe("fresh_code_abcdefghij_");
    net.act(b, { type: "again", code: "other_code_abcdefghij_" });
    expect(b.session.room?.next).toBe("fresh_code_abcdefghij_");
  });
});

describe("an update", () => {
  const newer = { stamp: { engine: ENGINE_VERSION + 1, world: 1 } };

  /** Reopens a session on a newer build from the copy it kept, as the app does after an update. */
  function update(net: Net, peer: Peer, patch: Parameters<Kit["config"]>[1]): void {
    net.reopen(peer, kit.config(peer.name === "alice" ? "a9" : "b9", patch));
    net.advance(6_000);
    net.settle();
  }

  it("waits when the replay on a newer build matches, and the room raises its stamp when both match", () => {
    const net = kit.net();
    const [a, b] = net.peers;
    net.act(a, { type: "intent", intent: keep });
    net.act(b, { type: "intent", intent: keep });
    update(net, b, newer);
    expect(statusOf(b.session)).toEqual({ kind: "waiting", waitingFor: "alice" });
    expect(b.session.replay).toBe("clean");
    expect(net.h.room.head?.stamp.engine).toBe(ENGINE_VERSION);
    // The newer build sends nothing until the stamp is raised.
    net.act(b, { type: "intent", intent: { type: "Pass" } });
    expect(b.notices.at(-1)).toBe("Waiting for the other player to update");
    update(net, a, newer);
    expect(net.h.room.head?.stamp).toEqual({ engine: ENGINE_VERSION + 1, world: expect.any(String) });
    for (const peer of [a, b]) expect(statusOf(peer.session)).toEqual({ kind: "live" });
    net.act(a, { type: "intent", intent: { type: "Pass" } });
    agree(net);
  });

  it("offers Continue when the replay on a newer build does not match, and rebases the game on the host's state", () => {
    const net = kit.net();
    const [a, b] = net.peers;
    net.act(a, { type: "intent", intent: keep });
    net.act(b, { type: "intent", intent: keep });
    update(net, b, { ...newer, reduce: differing((state, intent) => intent.type === "Keep" && state.activeSeat === 1) });
    expect(statusOf(b.session)).toEqual({ kind: "mismatch" });
    expect(b.session.mismatchAt).toBe(2);
    expect(net.h.room.head?.repair).toBeNull();
    net.act(b, { type: "continue" });
    expect(net.h.room.base).not.toBeNull();
    expect(b.session.setFrom).toBe(0);
    expect(continued(b.session)).toBe(true);
    expect(continued(a.session)).toBe(true);
    expect(statusOf(b.session)).toEqual({ kind: "waiting", waitingFor: "alice" });
    expect(digestOfConfirmed(a)).toBe(digestOfConfirmed(b));
  });

  it("tells an older build to update and sends nothing", () => {
    const net = kit.net({ patches: [{}, newer] });
    const [a] = net.peers;
    // Raise the room's stamp as two newer builds would, then connect an older one.
    net.say(a, { type: "stampReport", stamp: { engine: ENGINE_VERSION + 1, world: "1" }, clean: true });
    expect(net.h.room.head?.stamp.engine).toBe(ENGINE_VERSION + 1);
    const cutAt = a.sent.length;
    net.cut(a);
    net.advance(6_000);
    net.settle();
    expect(statusOf(a.session)).toEqual({ kind: "update", needs: { engine: ENGINE_VERSION + 1 } });
    expect(a.sent.slice(cutAt).map((message) => message.type)).toEqual(["hello"]);
    const before = a.sent.length;
    net.act(a, { type: "intent", intent: keep });
    expect(a.notices.at(-1)).toBe("Update the app to play this table");
    expect(a.sent).toHaveLength(before);
  });
});
