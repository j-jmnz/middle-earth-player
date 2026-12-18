// What the session tells the room of the game's end (result.ts; docs/architecture.md, Room server, Game ends): won or lost with the loss's word and the round, from a seat caught up on the log, once, and only
// to a room that sent `RoomView.results`.
import { beforeAll, describe, expect, it } from "vitest";

import { onlineKit, type Kit } from "../../../../test/harness/online/kit.ts";
import type { ScenarioState } from "../../../rules/engine/reduce.ts";
import type { RoomView } from "../protocol/index.ts";
import { resultMessage } from "./result.ts";
import { emptySession } from "./table.ts";
import type { Session, SessionConfig } from "./types.ts";

type Table = Pick<ScenarioState, "lost" | "stageCleared" | "lossReason" | "round">;
const PLAYING: Table = { lost: false, stageCleared: false, lossReason: null, round: 4 };

function seated(table: Table, over: Partial<Session> = {}, results = true): Session {
  const room = { results: results ? true : undefined } as unknown as RoomView;
  return { ...emptySession({} as SessionConfig), up: true, joined: true, resumed: true, seat: 1, room, confirmed: table as ScenarioState, ...over };
}

describe("resultMessage", () => {
  it("says won, or lost with the closed word of the engine's reason, and the round", () => {
    expect(resultMessage(seated({ ...PLAYING, stageCleared: true, round: 6 }))).toEqual({ type: "result", result: "won", cause: null, rounds: 6 });
    expect(resultMessage(seated({ ...PLAYING, lost: true, lossReason: "Player 1's threat reached 50." }))).toEqual({ type: "result", result: "lost", cause: "threat", rounds: 4 });
    expect(resultMessage(seated({ ...PLAYING, lost: true, lossReason: null }))?.cause).toBe("quest");
  });

  it("says nothing while the game goes on, once it was sent, from a spectator, while the log is not caught up, or to a room that does not read results", () => {
    const lost = { ...PLAYING, lost: true, lossReason: "No seats remain." };
    expect(resultMessage(seated(PLAYING))).toBeNull();
    expect(resultMessage(seated(lost, { resultSent: true }))).toBeNull();
    expect(resultMessage(seated(lost, { seat: null }))).toBeNull();
    expect(resultMessage(seated(lost, { resumed: false }))).toBeNull();
    expect(resultMessage(seated(lost, { up: false }))).toBeNull();
    expect(resultMessage(seated(lost, {}, false))).toBeNull();
  });
});

describe("a resigned game through the room", () => {
  let kit: Kit;
  beforeAll(async () => {
    kit = await onlineKit();
  }, 60_000);

  it("is told once as resigned: each seat's lost result that follows is refused, and a room that does not read results is sent none", () => {
    const net = kit.net({ results: [true, true] });
    const [a, b] = net.peers;
    net.act(a, { type: "resign" });
    net.act(b, { type: "reply", ok: true });
    const ends = net.h.effects.flatMap((effect) => (effect.type === "end" ? [effect.end.end] : []));
    expect(ends).toEqual(["resigned"]);
    expect(a.sent.some((message) => message.type === "result")).toBe(true);
    const older = kit.net();
    older.act(older.peers[0], { type: "resign" });
    older.act(older.peers[1], { type: "reply", ok: true });
    expect(older.peers.some((peer) => peer.sent.some((message) => message.type === "result"))).toBe(false);
  });
});
