import { describe, expect, it } from "vitest";

import { PLAYABLE_SCENARIOS } from "../../src/campaign/playable.ts";
import { onlineDigest } from "../../src/rules/engine/online-digest.ts";
import { withThreat } from "../../src/rules/core/state.ts";
import { legalIntents, type PlayerIntent } from "../../src/rules/engine/reduce.ts";
import { canAct, canUndo, statusOf } from "../../src/campaign/online/session/view.ts";
import type { Peer } from "../../test/harness/online/double.ts";
import { rng } from "../../test/harness/online/double.ts";
import { differing, onlineKit, type Kit } from "../../test/harness/online/kit.ts";

import { randomIntent } from "./encounter-games.ts";
import { dice, seedOf } from "./policy.ts";

// The ordering-fault test of the online session (docs/plans/online-multiplayer.md, 8; docs/architecture.md, Online session, Testing): seeded random games of two sessions on the real pure room, over a wire that
// delays messages, repeats them and cuts connections (what a cut carries is lost, since a socket cannot lose one message and keep the next). Both players move at random: some answers come from the session's
// automatic answers, the rest from the table's own moves, with Undo, a proposal to change a table option, an answer to it and, rarely, a Resign. When the faults stop and the connections are back, both sessions must
// end on one online digest, as long as the room's log, or both must have stopped. A game is the same game every run: the seed gives the scenario, the faults and the dice.

// The games a shard plays, and the shards that run side by side (one file each, beside the encounter sweep's: vitest.config.mts, slowFiles).
export const ONLINE_GAMES_PER_SHARD = 8;
export const ONLINE_SHARDS = 3;
// The scenarios the games rotate through, by place in the playable list.
const SCENARIOS = [0, 1, 3].map((at) => PLAYABLE_SCENARIOS[at] ?? PLAYABLE_SCENARIOS[0] ?? "");
// The most moves a game may take before it is left as it stands, and the most rounds of the loop.
const MOVE_CAP = 160;
const LOOP_CAP = 4000;

export interface OnlineGame {
  seed: number;
  scenario: string;
  moves: number;
  cuts: number;
  entries: number;
  ended: "agree" | "stopped";
  ms: number;
}

function faultsOf(seed: number): { cut: number; repeat: number; delay: number } {
  const roll = rng(seed * 31 + 7);
  return { cut: 0.004 + roll() * 0.012, repeat: roll() * 0.1, delay: 100 + Math.floor(roll() * 400) };
}

/** Plays one numbered game. Throws a sentence naming the seed when the sessions end apart. */
export async function playOnlineGame(kits: Map<string, Kit>, seed: number): Promise<OnlineGame> {
  const begin = performance.now();
  const scenario = SCENARIOS[seed % SCENARIOS.length] ?? "";
  let kit = kits.get(scenario);
  if (!kit) {
    kit = await onlineKit(scenario);
    kits.set(scenario, kit);
  }
  const roll = dice(seedOf(scenario, seed));
  const skip = rng(seed * 7919 + 3);
  // How often a session answers for the player by itself: some games leave every move to the table.
  const automatic = [0, 0.4, 0.8][seed % 3] ?? 0;
  const memory = [new Set<string>(), new Set<string>()];
  const answerFor = (at: number) => (state: Parameters<NonNullable<Parameters<Kit["config"]>[1]>["answer"] & object>[0]): PlayerIntent | null => (skip() < automatic ? randomIntent(state, kit.ctx, legalIntents(state, kit.ctx), roll, memory[at] ?? new Set()) : null);
  // Some games also break the two tables apart: one table drifts once (the replay heals it), or one build's rules differ on every Pass (the host's state copy repairs it once, and the next difference stops the table).
  const drifts = seed % 4 === 0;
  const differs = seed % 6 === 5;
  const odd = differs ? differing((_state, intent) => intent.type === "Pass") : undefined;
  const net = kit.net({ seed, faults: faultsOf(seed), patches: [{ answer: answerFor(0) }, { answer: answerFor(1), ...(odd ? { reduce: odd } : {}) }] });
  const [alice, bob] = net.peers;
  const peers: Peer[] = [alice, bob];
  let moves = 0;
  const driftAt = 20 + Math.floor(skip() * 60);
  for (let loop = 0; loop < LOOP_CAP && moves < MOVE_CAP; loop += 1) {
    net.advance(100);
    const drifting = peers[loop % 2];
    if (drifts && loop === driftAt && drifting?.session.confirmed && drifting.session.pending === null) {
      const drifted = withThreat(drifting.session.confirmed, 0, drifting.session.confirmed.seats[0].threat + 3);
      drifting.session = { ...drifting.session, confirmed: drifted, shown: drifted };
    }
    const over = net.h.room.head?.phase === "over" || net.h.room.head?.stopped != null || peers.some((peer) => peer.session.stop !== null);
    if (over) break;
    for (const peer of peers) {
      const state = peer.session.confirmed;
      if (!state) continue;
      const extra = skip();
      if (canAct(peer.session) && extra < 0.6) {
        net.feed(peer, { type: "intent", intent: randomIntent(state, kit.ctx, legalIntents(state, kit.ctx), roll, memory[peers.indexOf(peer)] ?? new Set()) });
        moves += 1;
      } else if (extra < 0.62 && canUndo(peer.session)) net.feed(peer, { type: "undo" });
      else if (extra < 0.64) net.feed(peer, { type: "option", option: "openHands", value: skip() < 0.5 });
      else if (extra < 0.66 && peer.session.room?.proposal && peer.session.room.proposal.seat !== peer.session.seat) net.feed(peer, { type: "reply", ok: skip() < 0.7 });
      else if (extra < 0.6602) net.feed(peer, { type: "resign" });
    }
    net.settle();
  }
  // The faults stop and every connection comes back: the sessions settle.
  net.faults = { cut: 0, repeat: 0, delay: 0 };
  net.advance(120_000);
  net.settle();
  const stopped = net.h.room.head?.stopped != null;
  if (stopped || peers.some((peer) => peer.session.stop !== null)) {
    expect(peers.map((peer) => peer.session.stop !== null), `seed ${seed}: the room stopped (${net.h.room.head?.stopped}) and the sessions did not both stop (${peers.map((peer) => JSON.stringify(statusOf(peer.session))).join(" ")})`).toEqual([true, true]);
  } else {
    const log = net.h.room.log.length;
    const where = `seed ${seed} (${scenario}), ${log} entries, ${net.cuts} cuts, status ${peers.map((peer) => JSON.stringify(statusOf(peer.session))).join(" ")}`;
    expect(peers.map((peer) => peer.session.applied), where).toEqual([log, log]);
    expect(peers.map((peer) => onlineDigest(peer.session.confirmed!)), where).toEqual([onlineDigest(alice.session.confirmed!), onlineDigest(alice.session.confirmed!)]);
    expect(peers.map((peer) => peer.session.pending), where).toEqual([null, null]);
    expect(peers.map((peer) => peer.session.shown === peer.session.confirmed), where).toEqual([true, true]);
    expect(net.h.room.head?.repair ?? null, where).toBeNull();
  }
  if (process.env.ONLINE_SWEEP_STATS) process.stderr.write(`seed ${seed}: ${JSON.stringify(Object.fromEntries(peers.map((peer) => [peer.name, { sent: peer.sent.reduce<Record<string, number>>((all, message) => ({ ...all, [message.type]: (all[message.type] ?? 0) + 1 }), {}), notices: peer.notices.reduce<Record<string, number>>((all, text) => ({ ...all, [text]: (all[text] ?? 0) + 1 }), {}), faults: peer.session.faults.map((fault) => fault.kind) }]))) }\n`);
  return { seed, scenario, moves, cuts: net.cuts, entries: net.h.room.log.length, ended: stopped ? "stopped" : "agree", ms: performance.now() - begin };
}

export function onlineShard(shard: number): void {
  describe(`online session ordering faults, shard ${shard} of ${ONLINE_SHARDS}`, () => {
    const kits = new Map<string, Kit>();
    const games: OnlineGame[] = [];
    for (let at = 0; at < ONLINE_GAMES_PER_SHARD; at += 1) {
      const seed = shard + at * ONLINE_SHARDS;
      it(`plays seed ${seed} to one digest or a stop`, async () => {
        games.push(await playOnlineGame(kits, seed));
      }, 120_000);
    }
    it("played games that moved, were cut and ended", () => {
      process.stderr.write(`online shard ${shard}: ${games.map((game) => `${game.seed}:${game.entries}e/${game.moves}m/${game.cuts}c/${game.ended}/${Math.round(game.ms)}ms`).join(" ")}\n`);
      expect(games.every((game) => game.entries > 0)).toBe(true);
      expect(games.reduce((sum, game) => sum + game.cuts, 0)).toBeGreaterThan(0);
    });
  });
}
