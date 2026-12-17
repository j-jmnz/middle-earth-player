// The session's side of the live signals (docs/architecture.md, Online session, Signals): a seat in a game in play sends what it shows on the number it has applied, the room passes it to the other seat, and a spectator, a
// table in repair, a stopped table and a socket that is down send none. Two sessions on the real pure room.
import { beforeAll, describe, expect, it } from "vitest";

import type { PlayerIntent } from "../../../rules/engine/reduce.ts";
import { Net } from "../../../../test/harness/online/double.ts";
import { onlineKit, type Kit } from "../../../../test/harness/online/kit.ts";
import type { SignalData } from "../protocol/index.ts";

let kit: Kit;
beforeAll(async () => {
  kit = await onlineKit();
}, 60_000);

const keep: PlayerIntent = { type: "Keep" };
const look: SignalData = { k: "v", l: "c:i4", p: null, o: null, d: null };
const signals = (peer: Net["peers"][number]) => peer.sent.filter((message) => message.type === "signal");
/** What the room passed on to a client: the room's own effects, since a session takes no signal in. */
const relayed = (net: Net, peer: Net["peers"][number]) => net.h.effects.flatMap((effect) => (effect.type === "send" && effect.message.type === "signal" && effect.to.includes(peer.client.socket) ? [effect.message] : []));

describe("a signal from the session", () => {
  it("goes out on the number the session has applied and reaches the other seat as the room's message", () => {
    const net = kit.net();
    const [a, b] = net.peers;
    net.act(a, { type: "intent", intent: keep });
    net.act(a, { type: "signal", data: look });
    expect(signals(a).at(-1)).toEqual({ type: "signal", n: a.session.applied, data: look });
    expect(relayed(net, b).at(-1)).toEqual({ type: "signal", from: 0, n: a.session.applied, data: look });
    expect(net.h.room.log).toHaveLength(1);
  });

  it("changes nothing the session keeps", () => {
    const net = kit.net();
    const [a] = net.peers;
    const before = a.session;
    net.act(a, { type: "signal", data: look });
    expect({ ...a.session, counter: 0 }).toEqual({ ...before, counter: 0 });
  });

  it("is not sent by a spectator", () => {
    const net = new Net([kit.config("a1"), kit.config("b1")], { ...kit.spec, options: { openHands: false, spectators: true } }, 1);
    net.start();
    const watcher = net.watch("c1", kit.config("c1"));
    net.act(watcher, { type: "signal", data: look });
    expect(signals(watcher)).toEqual([]);
    expect(relayed(net, net.peers[0])).toEqual([]);
  });

  it("is not sent while the socket is down", () => {
    const net = kit.net();
    const [a, b] = net.peers;
    net.cut(a);
    net.act(a, { type: "signal", data: look });
    expect(signals(a)).toEqual([]);
    expect(relayed(net, b)).toEqual([]);
  });

  it("is not sent from a stopped table", () => {
    const net = kit.net();
    const [a] = net.peers;
    net.act(a, { type: "signal", data: look });
    const sent = signals(a).length;
    net.feed(a, { type: "message", message: { type: "stopped", reason: "difference" } });
    net.act(a, { type: "signal", data: look });
    expect(signals(a)).toHaveLength(sent);
  });
});
