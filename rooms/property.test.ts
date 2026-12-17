// Invariants of the room under seeded random play (rooms/random-game.ts): after every step they hold, what storage would give a woken object is the state in memory (the harness checks it), and the same inputs
// replayed through `step` give the same state (docs/architecture.md, Room server, The pure room).
import { describe, expect, it } from "vitest";

import { MAX_SPECTATORS, type Entry } from "../src/campaign/online/protocol/index.ts";
import { playRandom } from "./random-game.ts";
import { EMPTY_ROOM, step } from "./step.ts";
import { T0, type Harness } from "./test-kit.ts";

interface Seen {
  log: readonly Entry[];
  phase: string;
  host: string | undefined;
}

function invariants(h: Harness, before: Seen): Seen {
  const { head, log } = h.room;
  // Numbers are dense from 1, and the log only grows: what it held is still there, as it was.
  log.forEach((entry, at) => expect(entry.n).toBe(at + 1));
  expect(log.length).toBeGreaterThanOrEqual(before.log.length);
  before.log.forEach((entry, at) => {
    const now = log[at];
    expect({ n: now?.n, seat: now?.seat, id: now?.id, kind: now?.kind }).toEqual({ n: entry.n, seat: entry.seat, id: entry.id, kind: entry.kind });
    if (entry.kind === "intent" && now?.kind === "intent") expect(now.intent).toBe(entry.intent);
  });
  // No entry is stored twice for one id.
  expect(new Set(log.map((entry) => entry.id)).size).toBe(log.length);
  expect(log.length).toBeLessThanOrEqual(5000);
  if (!head) return { log, phase: "none", host: undefined };
  // At most two seats, the host first and for good, and one account never holds two places.
  expect(head.seats.length).toBeLessThanOrEqual(2);
  expect(new Set(head.seats.map((seat) => seat.publicId)).size).toBe(head.seats.length);
  if (before.host) expect(head.seats[0]?.publicId).toBe(before.host);
  const live = Object.values(h.room.connections).flatMap((connection) => (connection.stage === "live" ? [connection] : []));
  expect(new Set(live.map((connection) => connection.publicId)).size).toBe(live.length);
  for (const connection of live) if (connection.seat !== null) expect(head.seats[connection.seat]?.publicId).toBe(connection.publicId);
  expect(live.filter((connection) => connection.seat === null).length).toBeLessThanOrEqual(MAX_SPECTATORS);
  // A phase only moves forward, and a log exists only once the game was dealt.
  const order = ["none", "opening", "lobby", "playing", "over"];
  expect(order.indexOf(head.phase)).toBeGreaterThanOrEqual(order.indexOf(before.phase));
  if (log.length > 0) expect(["playing", "over"]).toContain(head.phase);
  // A proposal is the last of its kind that was not answered.
  if (head.proposal) expect(log[head.proposal.n - 1]?.kind).toBe("proposal");
  expect(head.repair === null || head.stopped === null).toBe(true);
  return { log, phase: head.phase, host: head.seats[0]?.publicId };
}

describe("seeded random play", () => {
  it.each(Array.from({ length: 40 }, (_, seed) => seed + 1))("keeps the room's invariants (seed %i)", (seed) => {
    let seen: Seen = { log: [], phase: "none", host: undefined };
    const h = playRandom(seed, 500, (state) => {
      seen = invariants(state, seen);
    });
    let room = EMPTY_ROOM;
    for (const { input, now } of h.trail) room = step(room, input, now).room;
    expect(JSON.stringify(room)).toBe(JSON.stringify(h.room));
    expect(h.now).toBeGreaterThanOrEqual(T0);
  });
});
