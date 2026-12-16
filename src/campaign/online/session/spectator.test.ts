// A spectator's session (docs/architecture.md, Online session; docs/plans/online-multiplayer.md, 13): the table follows the room's log and shows the same game as the players', with the digest check, a reconnect and a catch-up,
// and the session never sends an intent, an answer, a digest or a report. The room's own refusals are in rooms/spectators.test.ts. Three sessions on the real pure room, in memory.
import { beforeAll, describe, expect, it } from "vitest";

import type { PlayerIntent } from "../../../rules/engine/reduce.ts";
import { onlineDigest } from "../../../rules/engine/online-digest.ts";
import { Net } from "../../../../test/harness/online/double.ts";
import { onlineKit, type Kit } from "../../../../test/harness/online/kit.ts";

import { statusOf } from "./view.ts";

let kit: Kit;
beforeAll(async () => {
  kit = await onlineKit();
}, 60_000);

const UNKNOWN = "A".repeat(22);
const keep: PlayerIntent = { type: "Keep" };

/** Two players with Spectators on and the game dealt. */
function table(): Net {
  const net = new Net([kit.config("a1"), kit.config("b1")], { ...kit.spec, options: { openHands: false, spectators: true } }, 1);
  net.start();
  return net;
}

/** What a spectator's session may send: nothing that moves the table or vouches for it. */
const MOVING = new Set(["intent", "answers", "digest", "report", "deck", "ready", "deal", "reply", "option", "resign", "takeSeat", "giveSeat"]);

describe("a spectator's session", () => {
  it("replays the log to the same game as the players and has no seat", () => {
    const net = table();
    const [a] = net.peers;
    net.act(a, { type: "intent", intent: keep });
    const watcher = net.watch("c1", kit.config("c1"));
    expect(watcher.session.seat).toBeNull();
    expect(watcher.session.joined).toBe(true);
    expect(watcher.session.applied).toBe(net.h.room.log.length);
    expect(onlineDigest(watcher.session.confirmed!)).toBe(onlineDigest(a.session.confirmed!));
    expect(statusOf(watcher.session)).toEqual({ kind: "live" });
  });

  it("follows the players' moves live and sends nothing that moves the table", () => {
    const net = table();
    const [a, b] = net.peers;
    const watcher = net.watch("c1", kit.config("c1"));
    net.act(a, { type: "intent", intent: keep });
    net.act(b, { type: "intent", intent: keep });
    expect(watcher.session.applied).toBe(net.h.room.log.length);
    expect(onlineDigest(watcher.session.confirmed!)).toBe(onlineDigest(b.session.confirmed!));
    expect(watcher.sent.filter((message) => MOVING.has(message.type))).toEqual([]);
    expect(net.h.room.log.every((entry) => entry.kind !== "intent" || entry.seat !== undefined)).toBe(true);
  });

  it("does not turn an input of its own into an intent", () => {
    const net = table();
    const watcher = net.watch("c1", kit.config("c1"));
    const before = watcher.sent.length;
    net.act(watcher, { type: "intent", intent: keep });
    expect(watcher.sent.slice(before).filter((message) => message.type === "intent")).toEqual([]);
    expect(net.h.room.log).toHaveLength(0);
  });

  it("catches up after a cut connection", () => {
    const net = table();
    const [a] = net.peers;
    const watcher = net.watch("c1", kit.config("c1"));
    net.cut(watcher);
    net.act(a, { type: "intent", intent: keep });
    net.advance(30_000);
    expect(watcher.session.applied).toBe(net.h.room.log.length);
    expect(onlineDigest(watcher.session.confirmed!)).toBe(onlineDigest(a.session.confirmed!));
  });

  it("keeps no copy for the device to save", () => {
    const net = table();
    const [a] = net.peers;
    const watcher = net.watch("c1", kit.config("c1"));
    net.act(a, { type: "intent", intent: keep });
    expect(watcher.copy).toBeNull();
  });

  it("sends removeSpectator only from a seat", () => {
    const net = table();
    const [a] = net.peers;
    const watcher = net.watch("c1", kit.config("c1"));
    const before = watcher.sent.length;
    net.act(watcher, { type: "removeSpectator", publicId: UNKNOWN });
    expect(watcher.sent.slice(before)).toEqual([]);
    const mine = a.sent.length;
    net.act(a, { type: "removeSpectator", publicId: UNKNOWN });
    expect(a.sent.slice(mine).map((message) => message.type)).toEqual(["removeSpectator"]);
  });

  it("is removed by a player and cannot join the table again", () => {
    const net = table();
    const [a] = net.peers;
    const watcher = net.watch("c1", kit.config("c1"));
    const target = a.session.room?.watchers?.[0];
    expect(target).toBeDefined();
    net.act(a, { type: "removeSpectator", publicId: target!.publicId });
    expect(statusOf(watcher.session)).toMatchObject({ kind: "ended", reason: "unwatched" });
    net.advance(30_000);
    expect(statusOf(watcher.session)).toMatchObject({ kind: "ended", reason: "unwatched" });
  });
});
