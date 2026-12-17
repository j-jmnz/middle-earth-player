// The prepared answer at an online table (docs/design-system-table.md, Live signals): kept in memory for one online store, sent as the table's own intent when its question comes and the engine accepts it, dropped with a plain
// line when it is not possible or the round moved on, cleared by Undo, and never sent while the other player decides.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { OnlineStore } from "../../../campaign/online";
import { twoHanded } from "../../../play/store/seat-fixture";
import { createTableStore, type ScenarioState, type TableStore } from "../../../play/store/store";
import { PREPARED_DROPPED } from "../../../play/words/online/signals";

import { bindPrepared, DROPPED_LINE_MS, holderOf, keepPreparedIn, type PreparedStorage } from "./prepared";

const { state, ctx, seats } = twoHanded();
const gimli = seats[1].hero;
const wolf = seats[1].engaged[0] ?? "";
const defense = (patch: Partial<ScenarioState> = {}): ScenarioState => ({ ...state, phase: "Combat", mode: "enemyAttacks", window: { kind: "defense", enemyId: wolf, seat: 1 }, pendingAttack: { enemyId: wolf, seat: 1 }, activeSeat: 1, ...patch });
const waiting: ScenarioState = { ...state, phase: "Combat", mode: "enemyAttacks", window: { kind: "playerAttack" }, activeSeat: 0 };

function rig(game: ScenarioState = waiting) {
  const sent: unknown[] = [];
  const table: TableStore = createTableStore({ ctx, game, online: { seat: 1, names: ["Aragorn", "Gimli"], send: (intent) => (sent.push(intent), null), resign: () => null, undo: () => null } });
  const snapshot = { canAct: false };
  const listeners = new Set<() => void>();
  const online = { getSnapshot: () => snapshot, subscribe: (listener: () => void) => (listeners.add(listener), () => void listeners.delete(listener)) } as unknown as OnlineStore;
  const holder = holderOf(online);
  const stop = bindPrepared(holder, table, online, ctx, 1);
  const turn = (to: ScenarioState, canAct: boolean) => {
    snapshot.canAct = canAct;
    table.getState().adopt(to, { moves: [], names: ["Aragorn", "Gimli"], undoable: null });
    for (const listener of [...listeners]) listener();
  };
  return { table, holder, sent, turn, stop };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("the holder", () => {
  it("is one for an online store, tells a listener and clears the answer on request", () => {
    const { holder, stop } = rig();
    expect(holderOf({} as OnlineStore)).not.toBe(holder);
    let calls = 0;
    holder.subscribe(() => (calls += 1));
    holder.set({ kind: "defend", cardId: gimli, round: state.round }, 0);
    expect(holder.get()).not.toBeNull();
    holder.set(null, 0);
    expect(holder.get()).toBeNull();
    expect(calls).toBe(2);
    stop();
  });

  it("keeps the line that says an answer went for a few seconds, and drops it when a new answer is made", () => {
    const { holder, stop } = rig();
    holder.dropped("illegal");
    expect(holder.line()).toBe(PREPARED_DROPPED.illegal);
    vi.advanceTimersByTime(DROPPED_LINE_MS);
    expect(holder.line()).toBeNull();
    holder.dropped("round");
    holder.set({ kind: "defend", cardId: gimli, round: state.round }, 0);
    expect(holder.line()).toBeNull();
    stop();
  });
});

describe("the runner", () => {
  it("sends nothing while the other player decides, then sends the defender as the table's intent when the question is the player's", () => {
    const { holder, turn, sent, stop, table } = rig();
    holder.set({ kind: "defend", cardId: gimli, round: state.round }, 0);
    turn(waiting, false);
    expect(sent).toEqual([]);
    turn(defense(), true);
    expect(sent).toEqual([{ type: "DeclareDefender", defenderId: gimli }]);
    expect(holder.get()).toBeNull();
    expect(table.getState().refusal).toBeNull();
    stop();
  });

  it("does not send before the room has confirmed the table: the player's turn on a state the room has not answered waits", () => {
    const { holder, turn, sent, stop } = rig();
    holder.set({ kind: "defend", cardId: gimli, round: state.round }, 0);
    turn(defense(), false);
    expect(sent).toEqual([]);
    expect(holder.get()).not.toBeNull();
    stop();
  });

  it("drops an answer the engine no longer takes, with its line, and sends nothing", () => {
    const { holder, turn, sent, stop } = rig();
    holder.set({ kind: "defend", cardId: "i9999", round: state.round }, 0);
    turn(defense(), true);
    expect(sent).toEqual([]);
    expect(holder.get()).toBeNull();
    expect(holder.line()).toBe(PREPARED_DROPPED.illegal);
    stop();
  });

  it("drops an answer when the round moved on, before its question", () => {
    const { holder, turn, sent, stop } = rig();
    holder.set({ kind: "defend", cardId: gimli, round: state.round }, 0);
    turn({ ...waiting, round: state.round + 1 }, false);
    expect(holder.get()).toBeNull();
    expect(holder.line()).toBe(PREPARED_DROPPED.round);
    expect(sent).toEqual([]);
    stop();
  });

  it("is cleared by an Undo made after it, and not by an Undo before it", () => {
    const { holder, table, stop } = rig(defense());
    table.setState({ moment: { seq: 3, kind: "undone", intent: { type: "Pass" }, left: state, after: state, steps: [] } });
    holder.set({ kind: "defend", cardId: gimli, round: state.round }, 3);
    table.setState({ selected: null });
    expect(holder.get()).not.toBeNull();
    table.setState({ moment: { seq: 4, kind: "undone", intent: { type: "Pass" }, left: state, after: state, steps: [] } });
    expect(holder.get()).toBeNull();
    expect(holder.line()).toBe(PREPARED_DROPPED.undo);
    stop();
  });

  it("keeps the answer through a reconnect: the holder is the store's, not the socket's", () => {
    const { holder, turn, stop } = rig();
    holder.set({ kind: "commit", cardIds: [gimli], round: state.round }, 0);
    turn(waiting, false);
    turn(waiting, false);
    expect(holder.get()).toEqual({ kind: "commit", cardIds: [gimli], round: state.round });
    stop();
  });

  it("sends nothing after it stopped", () => {
    const { holder, turn, sent, stop } = rig();
    holder.set({ kind: "defend", cardId: gimli, round: state.round }, 0);
    stop();
    turn(defense(), true);
    expect(sent).toEqual([]);
  });
});

describe("the answer kept for an app restart", () => {
  const fresh = (text: string | null) => {
    const online = { getSnapshot: () => ({ canAct: false }), subscribe: () => () => undefined } as unknown as OnlineStore;
    const saved: (string | null)[] = [];
    const storage: PreparedStorage = { load: () => text, save: (value) => void saved.push(value) };
    keepPreparedIn(online, storage);
    return { holder: holderOf(online), saved };
  };

  it("saves each answer when it is held and null when it is cleared or sent away", () => {
    const { holder, saved } = fresh(null);
    holder.set({ kind: "defend", cardId: gimli, round: state.round }, 0);
    holder.set(null, 1);
    holder.dropped("round");
    expect(saved).toEqual([JSON.stringify({ kind: "defend", cardId: gimli, round: state.round }), null, null]);
  });

  it("takes back an answer made in the round that is on, once", () => {
    const text = JSON.stringify({ kind: "commit", cardIds: [gimli], round: 2 });
    const { holder, saved } = fresh(text);
    holder.restore(2);
    expect(holder.get()).toEqual({ kind: "commit", cardIds: [gimli], round: 2 });
    holder.set(null, 0);
    holder.restore(2);
    expect(holder.get()).toBeNull();
    expect(saved).toEqual([null]);
  });

  it("waits for a table that is still catching up, and takes the answer back when the round it was made in is shown", () => {
    const { holder, saved } = fresh(JSON.stringify({ kind: "defend", cardId: gimli, round: 3 }));
    holder.restore(1);
    expect(holder.get()).toBeNull();
    holder.restore(3);
    expect(holder.get()).toEqual({ kind: "defend", cardId: gimli, round: 3 });
    expect(saved).toEqual([]);
  });

  it("clears the row and holds nothing for an answer of an earlier round or one that does not read", () => {
    for (const text of [JSON.stringify({ kind: "defend", cardId: gimli, round: 1 }), "garbage"]) {
      const { holder, saved } = fresh(text);
      holder.restore(2);
      expect(holder.get()).toBeNull();
      expect(saved).toEqual([null]);
    }
  });

  it("does nothing for a store with no row to read", () => {
    const holder = holderOf({} as OnlineStore);
    holder.restore(2);
    expect(holder.get()).toBeNull();
  });
});
