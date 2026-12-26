// The online session's flow beyond the exit's list: automatic answers for the player's seat, a gap and a repeat in the room's stream, a rewind, the copy the device keeps and the replay in slices
// (docs/architecture.md, Online session). Two sessions on the real pure room, in memory.
import { beforeAll, describe, expect, it } from "vitest";

import { replay } from "../../replay.ts";
import { legalIntents, type PlayerIntent, type ScenarioState } from "../../../rules/engine/reduce.ts";
import { onlineDigest } from "../../../rules/engine/online-digest.ts";
import { tableDigest } from "../../digest.ts";
import { PROTOCOL_VERSION, type Entry } from "../protocol/index.ts";
import { encounterStart } from "../../../../scripts/card-smoke/encounter-world.ts";
import { onlineKit, type Kit } from "../../../../test/harness/online/kit.ts";

import { openSession, onlineStep } from "./step.ts";
import type { SessionConfig } from "./types.ts";
import { roundsShown, statusOf } from "./view.ts";

let kit: Kit;
beforeAll(async () => {
  kit = await onlineKit();
}, 60_000);

const keep: PlayerIntent = { type: "Keep" };
const intentEntry = (n: number, seat: 0 | 1, id: string, intent: PlayerIntent): Entry => ({ kind: "intent", n, seat, id, intent: intent as unknown as Entry extends { intent: infer T } ? T : never });

describe("automatic answers", () => {
  it("answers for the player's seat only, on the table the room confirmed, as one message of answers", () => {
    const asked: ScenarioState[] = [];
    const answer = (state: ScenarioState): PlayerIntent | null => {
      asked.push(state);
      return legalIntents(state, kit.ctx).some((intent) => intent.type === "Keep") ? keep : null;
    };
    const net = kit.net({ patches: [{}, { answer }] });
    const [a, b] = net.peers;
    expect(asked).toEqual([]);
    net.act(a, { type: "intent", intent: keep });
    // Bob's session answered its own window, once, and not seat 0's, on the table entry 1 gave: the one Bob's own move stands on.
    expect(asked.map((state) => state.activeSeat)).toEqual([1]);
    expect(asked[0]).toBe(b.session.stack.at(-1)?.before);
    expect(b.sent.filter((message) => message.type === "answers")).toHaveLength(1);
    expect(net.h.room.log.map((entry) => [entry.kind, entry.seat])).toEqual([["intent", 0], ["intent", 1]]);
    expect(b.session.pending).toBeNull();
    expect(onlineDigest(a.session.confirmed!)).toBe(onlineDigest(b.session.confirmed!));
    expect(net.h.room.log.every((entry) => entry.check !== undefined)).toBe(true);
  });

  it("does not answer again at once after the room refused the message", () => {
    const calls = { n: 0 };
    const net = kit.net({ patches: [{}, { answer: (state) => { calls.n += 1; return legalIntents(state, kit.ctx).some((intent) => intent.type === "Keep") ? keep : null; } }] });
    const [a, b] = net.peers;
    // Alice's move reaches the room, and a rival message makes Bob's answer stale: the refusal holds the answers back until another entry comes.
    net.feed(a, { type: "intent", intent: keep });
    net.say(b, { type: "option", base: 0, id: "rival", option: "openHands", value: true });
    net.settle();
    net.advance(10_000);
    expect(calls.n).toBeLessThan(6);
    expect(net.h.room.log.length).toBeLessThan(8);
  });
});

describe("the room's stream", () => {
  it("drops an entry it holds and asks again when one is missing", () => {
    const net = kit.net();
    const [a, b] = net.peers;
    net.act(a, { type: "intent", intent: keep });
    const sent = b.sent.length;
    net.feed(b, { type: "message", message: { type: "entry", entry: net.h.room.log[0]! } });
    expect(b.sent).toHaveLength(sent);
    expect(b.session.applied).toBe(1);
    net.feed(b, { type: "message", message: { type: "entry", entry: intentEntry(3, 0, "far", { type: "Pass" }) } });
    expect(b.sent.at(-1)).toMatchObject({ type: "resume", last: 1 });
    net.settle();
    expect(statusOf(b.session)).toEqual({ kind: "live" });
  });

  it("rewinds to what the room holds when this table holds more", () => {
    const net = kit.net();
    const [a, b] = net.peers;
    net.act(a, { type: "intent", intent: keep });
    // Bob's table holds a move the room never took.
    net.feed(b, { type: "message", message: { type: "entry", entry: intentEntry(2, 1, "ghost", keep) } });
    expect(b.session.applied).toBe(2);
    net.cut(b);
    net.advance(6_000);
    net.settle();
    expect(b.session.entries).toHaveLength(1);
    expect(b.session.applied).toBe(1);
    expect(statusOf(b.session)).toEqual({ kind: "live" });
    expect(onlineDigest(a.session.confirmed!)).toBe(onlineDigest(b.session.confirmed!));
    net.act(b, { type: "intent", intent: keep });
    expect(net.h.room.log).toHaveLength(2);
  });
});

describe("the copy the device keeps", () => {
  it("rebuilds the table by the local replay and opens in slices to the same table", () => {
    const net = kit.net();
    const [a, b] = net.peers;
    const turns: PlayerIntent[] = [keep, keep, { type: "Pass" }, { type: "Pass" }, { type: "Pass" }, { type: "Pass" }];
    for (const [at, intent] of turns.entries()) net.act(at % 2 === 0 ? a : b, { type: "intent", intent });
    expect(net.h.room.log).toHaveLength(6);
    const copy = b.copy!;
    expect(copy.entries).toHaveLength(6);
    expect(copy.seat).toBe(1);
    expect(copy.base).toBeNull();
    // The copy names the game, so a table opened from it (before the room's picture arrives) deals the same scenario and difficulty.
    expect(copy.game).toEqual({ scenarioId: a.session.room!.scenarioId, difficulty: a.session.room!.difficulty });
    expect(copy.active.intents.map((intent) => intent.type)).toEqual(["Keep", "Keep", "Pass", "Pass", "Pass", "Pass"]);
    // The copy's `active` is a local game: the local replay gives the table the online session has.
    const start = encounterStart(kit.world, 2, copy.deal.seed);
    const played = replay(copy.active, start, 1, kit.ctx);
    expect(played.ok).toBe(true);
    if (played.ok) expect(tableDigest(played.state)).toBe(tableDigest(b.session.confirmed!));
    // Opening reads the entries in slices, the way a frame budget does (this one spends its share after three).
    let opened = openSession(kit.config("b2"), copy);
    expect(opened.session.applied).toBe(0);
    expect(opened.effects.some((effect) => effect.type === "work")).toBe(true);
    const applied: number[] = [];
    for (let guard = 0; guard < 10 && opened.effects.some((effect) => effect.type === "work"); guard += 1) {
      let taken = 0;
      opened = onlineStep(opened.session, { type: "work", shouldYield: () => (taken += 1) > 2 }, 0);
      applied.push(opened.session.applied);
    }
    expect(applied).toEqual([3, 6]);
    expect(onlineDigest(opened.session.confirmed!)).toBe(onlineDigest(b.session.confirmed!));
    expect(opened.session.active?.intents).toEqual(copy.active.intents);
  });
});

describe("a table this build is too old for", () => {
  it("says what the room needs when it refuses the hello: one protocol above this build's, or none when the room is behind", () => {
    const opened = openSession(kit.config("old"));
    const refused = onlineStep(opened.session, { type: "message", message: { type: "refused", reason: "protocol", update: "app" } }, 0);
    expect(statusOf(refused.session)).toEqual({ kind: "update", needs: { protocol: PROTOCOL_VERSION + 1 } });
    // A room on an older protocol cannot be fixed by updating this app, so the status names no minimum.
    const behind = onlineStep(opened.session, { type: "message", message: { type: "refused", reason: "protocol", update: "room" } }, 0);
    expect(statusOf(behind.session)).toEqual({ kind: "update", needs: null });
  });
});

describe("the rounds the table's Log reads", () => {
  // The fold the screens give is the table's own (src/play/store/log/rounds.ts); here one that keeps the round of each move.
  const foldRounds: NonNullable<SessionConfig["foldRounds"]> = (kept, before, after, steps) =>
    before.round === after.round ? { earlier: kept.earlier, roundSteps: [...kept.roundSteps, ...steps] } : { earlier: [...kept.earlier, { round: before.round, steps: kept.roundSteps }], roundSteps: steps };

  it("holds both seats' moves on each device, gives a move back with its Undo, and is whole again from the stored copy", () => {
    const net = kit.net({ patches: [{ foldRounds }, { foldRounds }] });
    const [a, b] = net.peers;
    expect(roundsShown(a.session)).toEqual({ earlier: [], roundSteps: [] });
    net.act(a, { type: "intent", intent: keep });
    const first = roundsShown(a.session);
    net.act(a, { type: "undo" });
    expect(roundsShown(a.session)).toEqual({ earlier: [], roundSteps: [] });
    net.act(a, { type: "intent", intent: keep });
    expect(roundsShown(a.session)).toEqual(first);
    net.act(b, { type: "intent", intent: keep });
    const told = roundsShown(a.session);
    expect(told?.earlier.map((one) => one.round)).toEqual([0]);
    expect(told?.roundSteps.length).toBeGreaterThan(0);
    expect(roundsShown(b.session)).toEqual(told);
    const opened = onlineStep(openSession(kit.config("b2", { foldRounds }), b.copy!).session, { type: "work", shouldYield: () => false }, 0);
    expect(roundsShown(opened.session)).toEqual(told);
  });
});
