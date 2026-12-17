// The prepared answer's holder and runner at an online table (docs/design-system-table.md, Live signals; docs/plans/online-multiplayer.md, 12). The holder keeps what the player prepared, in memory, for one online store, so a
// table shown again finds it; a reconnect changes nothing in it. The runner watches the table store and the online store: when the engine asks this seat the question the answer is for, it sends the answer as the
// table's own intent (`dispatch`, so the same reduce, the same sender check and the same room as a tap), or drops it and says why in a line that goes after a few seconds. Never sent early; Undo clears it.
// The holder also keeps the answer in the open table's row on the device (`PreparedStorage`, given by `src/screens/online/table.ts`), so an app restart finds it again: `restore` reads it once for a table, and only an
// answer made in the round that is on is taken back; the row is cleared whenever the answer is cleared, sent or dropped.
import type { OnlineStore } from "../../../campaign/online";
import { parsePrepared, preparedJson, preparedStep, type DropWhy, type Prepared } from "../../../play/store/prepared";
import type { ReduceContext, TableStore } from "../../../play/store/store";
import { PREPARED_DROPPED, type PreparedDropped } from "../../../play/words/online/signals";

/** How long the line that says a prepared answer went stays, in ms. */
export const DROPPED_LINE_MS = 6_000;

/** Where the table's row keeps the answer: the text `preparedJson` makes, or null. `load` and `save` name the table's room themselves. */
export interface PreparedStorage {
  load(): string | null;
  save(text: string | null): void;
}

const storages = new WeakMap<OnlineStore, PreparedStorage>();

/** Gives an online store its place to keep the prepared answer (the table's row). Call it before the table is shown. */
export const keepPreparedIn = (online: OnlineStore, storage: PreparedStorage): void => void storages.set(online, storage);

export interface PreparedHolder {
  subscribe(listener: () => void): () => void;
  get(): Prepared | null;
  /** The line that says the last prepared answer went without being sent, or null. */
  line(): string | null;
  /** Holds `prepared` (null clears it). `seq` is the table's last moment number now: an Undo after it clears the answer. */
  set(prepared: Prepared | null, seq: number): void;
  /**
   * Takes back the answer the row kept, once, when it was made in `round`, the round now on the table. A table that is still catching up shows an earlier round than the answer's: the answer waits and the call is made
   * again at the next round. An answer of an earlier round, or one that does not read, is cleared from the row.
   */
  restore(round: number): void;
  /** The moment number the answer was made at. */
  madeAt(): number;
  /** The answer went without being sent. */
  dropped(why: PreparedDropped): void;
  stop(): void;
}

const held = new WeakMap<OnlineStore, PreparedHolder>();

export function holderOf(online: OnlineStore): PreparedHolder {
  const known = held.get(online);
  if (known) return known;
  let prepared: Prepared | null = null;
  let line: string | null = null;
  let seq = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let restored = false;
  const listeners = new Set<() => void>();
  const keep = (next: Prepared | null) => storages.get(online)?.save(next === null ? null : preparedJson(next));
  const tell = () => {
    for (const listener of [...listeners]) listener();
  };
  const made: PreparedHolder = {
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    get: () => prepared,
    line: () => line,
    madeAt: () => seq,
    restore(round) {
      if (restored) return;
      const storage = storages.get(online);
      if (!storage || prepared !== null) {
        restored = true;
        return;
      }
      const text = storage.load();
      const back = parsePrepared(text);
      if (back !== null && back.round > round) return;
      restored = true;
      if (back !== null && back.round === round) {
        prepared = back;
        tell();
      } else if (text !== null) storage.save(null);
    },
    set(next, at) {
      if (next === prepared) return;
      prepared = next;
      keep(next);
      seq = at;
      if (next !== null) line = null;
      tell();
    },
    dropped(why) {
      prepared = null;
      keep(null);
      line = PREPARED_DROPPED[why];
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        line = null;
        tell();
      }, DROPPED_LINE_MS);
      tell();
    },
    stop() {
      if (timer) clearTimeout(timer);
      timer = null;
      // A table hidden right after a drop shows no dropped line when it is shown again.
      if (line !== null) {
        line = null;
        tell();
      }
    },
  };
  held.set(online, made);
  return made;
}

const WHY: Record<DropWhy, PreparedDropped> = { illegal: "illegal", round: "round", over: "over" };

/** Starts the runner for a table; returns its stop. It looks at once, then at each change of either store. */
export function bindPrepared(holder: PreparedHolder, table: TableStore, online: Pick<OnlineStore, "getSnapshot" | "subscribe">, ctx: ReduceContext, seat: number): () => void {
  const run = () => {
    const prepared = holder.get();
    if (prepared === null) return;
    const now = table.getState();
    // An Undo after the answer was made takes it back: what the player undid may have been the question it was for.
    if (now.moment?.kind === "undone" && now.moment.seq > holder.madeAt()) return holder.dropped("undo");
    const mine = online.getSnapshot().canAct && !now.watching && !now.spectating;
    const step = preparedStep(prepared, now.game, ctx, seat, mine);
    if (step.step === "wait") return;
    if (step.step === "drop") return holder.dropped(WHY[step.why]);
    // Cleared first: the intent changes the table, which runs this again.
    holder.set(null, now.moment?.seq ?? 0);
    if (!now.dispatch(step.intent)) holder.dropped("illegal");
  };
  const offs = [table.subscribe(run), online.subscribe(run)];
  run();
  return () => {
    for (const off of offs) off();
  };
}
