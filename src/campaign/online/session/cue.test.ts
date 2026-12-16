// The decision cue (docs/architecture.md, Online session, The decision cue): one event when the asked seat changes to this player's after a live move of the other player, and never for a replay, an own move,
// an Undo, an automatic answer in flight or a table that is not live. Two real sessions on the room double.
import { beforeAll, describe, expect, it } from "vitest";

import { onlineKit, type Kit } from "../../../../test/harness/online/kit.ts";

import { decisionCue } from "./cue.ts";
import type { Session } from "./types.ts";

let kit: Kit;
beforeAll(async () => {
  kit = await onlineKit();
}, 60_000);

const keep = { type: "Keep" } as const;

/** What the move of `a` changed for each of the two sessions, and the moves each was shown. */
function afterAMoves() {
  const net = kit.net();
  const [a, b] = net.peers;
  const beforeA = a.session;
  const beforeB = b.session;
  net.act(a, { type: "intent", intent: keep });
  return { a, b, beforeA, beforeB };
}

describe("decisionCue", () => {
  it("fires for the player the other player's move asks", () => {
    const { b, beforeB } = afterAMoves();
    expect(decisionCue(beforeB, b.session, b.moves)).toEqual({ n: 1, by: 0, intent: keep });
  });

  it("does not fire for the player's own move, which asks the other player", () => {
    const { a, beforeA } = afterAMoves();
    expect(decisionCue(beforeA, a.session, a.moves)).toBeNull();
  });

  it("does not fire when the step brought no move of the other player (an Undo, a proposal, a reply)", () => {
    const { b, beforeB } = afterAMoves();
    expect(decisionCue(beforeB, b.session, [])).toBeNull();
    expect(decisionCue(beforeB, b.session, b.moves.map((move) => ({ ...move, seat: 1 })))).toBeNull();
  });

  it("does not fire while the table catches up or replays, on either side of the move", () => {
    const { b, beforeB } = afterAMoves();
    const syncing = (session: Session): Session => ({ ...session, resumed: false });
    expect(decisionCue(syncing(beforeB), b.session, b.moves)).toBeNull();
    expect(decisionCue(beforeB, syncing(b.session), b.moves)).toBeNull();
    expect(decisionCue(beforeB, { ...b.session, rebuilding: true }, b.moves)).toBeNull();
  });

  it("does not fire while the connection is down, the table is stopped or an automatic answer is in flight", () => {
    const { b, beforeB } = afterAMoves();
    expect(decisionCue(beforeB, { ...b.session, up: false }, b.moves)).toBeNull();
    expect(decisionCue(beforeB, { ...b.session, stop: "check" }, b.moves)).toBeNull();
    const pending: Session["pending"] = { kind: "answers", ids: ["x"], base: b.session.applied, sentAt: 0, after: b.session.confirmed, tried: [], dropped: false };
    expect(decisionCue(beforeB, { ...b.session, pending }, b.moves)).toBeNull();
  });

  it("does not fire for a window the table answers for the player (their automatic answer goes out in the same step)", () => {
    const net = kit.net({ patches: [{}, { answer: () => keep }] });
    const [a, b] = net.peers;
    const before = b.session;
    // Each step of the player's session is checked as the store sees it: the step that read the move also sent the answer.
    const steps: (ReturnType<typeof decisionCue>)[] = [];
    let last = before;
    const seen = b.moves.length;
    net.act(a, { type: "intent", intent: keep });
    steps.push(decisionCue(last, b.session, b.moves.slice(seen)));
    last = b.session;
    expect(b.sent.some((message) => message.type === "answers")).toBe(true);
    expect(steps).toEqual([null]);
  });

  it("does not fire when the table asked the player before the move, or for a spectator", () => {
    const { b, beforeB } = afterAMoves();
    expect(decisionCue(b.session, b.session, b.moves)).toBeNull();
    expect(decisionCue(beforeB, { ...b.session, seat: null }, b.moves)).toBeNull();
  });
});
