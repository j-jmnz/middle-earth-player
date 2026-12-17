// Comparing digests (docs/architecture.md, Room server, The pure room). For each number each seat reports the online digest and `tableDigest`, or that its engine refused the intent. Two equal digests store
// `tableDigest` as the entry's check. Two refusals make the number void. Anything else is a difference: no intent is accepted until the repair ends.
import type { Entry, Seat } from "../src/campaign/online/protocol/index.ts";
import { result } from "./out.ts";
import type { Digest, Effect, Result, RoomState, SeatDigests } from "./types.ts";
import { allSockets, roomMessage, send, syncedSockets } from "./view.ts";

const refused = (digest: Digest | undefined): boolean => digest !== undefined && "refused" in digest;
export const sameDigest = (a: Digest, b: Digest): boolean => ("refused" in a ? "refused" in b : !("refused" in b) && a.online === b.online && a.table === b.table);

/** The log with entry `n` changed. */
export function patchEntry(room: RoomState, n: number, patch: Partial<Entry>): RoomState {
  return { ...room, log: room.log.map((entry) => (entry.n === n ? ({ ...entry, ...patch } as Entry) : entry)) };
}

const without = (pending: RoomState["pending"], n: number): RoomState["pending"] => Object.fromEntries(Object.entries(pending).filter(([key]) => Number(key) !== n));

/** Number `n` is settled by two equal digests (`check` is the shared `tableDigest`) or by two refusals (`check` is null, the number is void). */
export function settleNumber(room: RoomState, n: number, check: number | null): Result {
  const state = { ...patchEntry(room, n, check === null ? { void: true } : { check }), pending: without(room.pending, n) };
  const ops = [check === null ? { op: "void" as const, n } : { op: "check" as const, n, check }, { op: "dropDigest" as const, n }];
  const message = check === null ? ({ type: "void", n } as const) : ({ type: "checked", n, check } as const);
  return result(state, [{ type: "store", ops }], send(syncedSockets(state), message), check === null ? [{ type: "count", metric: "void" }] : []);
}

/** A difference at `n`: the digests of `n` are dropped and the repair starts at `stage`. */
export function startRepair(room: RoomState, n: number, stage: "replay" | "state"): Result {
  const head = room.head;
  if (!head) return result(room);
  const state = { ...room, pending: without(room.pending, n), head: { ...head, repair: { n, stage, digests: {} } } };
  return result(state, [{ type: "store", ops: [{ op: "dropDigest", n }] }], stage === "replay" ? [{ type: "count", metric: "difference" }] : [], send(syncedSockets(state), { type: "repair", n, stage }), state.head ? send(allSockets(state), roomMessage(state, state.head)) : []);
}

/** Settles every number both seats reported, in order, until one is a difference (the repair then holds the rest). */
export function settle(room: RoomState): Result {
  let state = room;
  const effects: Effect[] = [];
  const numbers = Object.keys(room.pending).map(Number).sort((a, b) => a - b);
  for (const n of numbers) {
    if (state.head?.repair || state.head?.stopped) break;
    const both: SeatDigests | undefined = state.pending[n];
    const first = both?.[0];
    const second = both?.[1 as Seat];
    if (!first || !second) continue;
    const step = refused(first) && refused(second) ? settleNumber(state, n, null) : sameDigest(first, second) && !refused(first) ? settleNumber(state, n, "table" in first ? first.table : 0) : startRepair(state, n, "replay");
    state = step.room;
    effects.push(...step.effects);
  }
  return result(state, effects);
}
