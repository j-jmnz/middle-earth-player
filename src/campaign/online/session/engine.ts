// The online session's reading of one log entry (docs/architecture.md, Online session): an intent is checked by its schema and the sender rule and reduced through `reduceChecked`, an Undo gives back the table
// before the intent it takes, an agreed proposal to resign ends the game, and every entry has a digest of the table it leaves. Pure.
import type { DigestItem, Entry, Json } from "../protocol/index.ts";
import { parseIntent } from "../../../rules/core/intent-schema.ts";
import { reduceChecked, type PlayerIntent, type ScenarioState } from "../../../rules/engine/reduce.ts";
import { onlineDigest } from "../../../rules/engine/online-digest.ts";
import { showedHidden } from "../../../rules/engine/undo.ts";
import { tableDigest } from "../../digest.ts";
import { dropLastIntent, recordIntent } from "../../replay.ts";

import type { LogRounds, Move, Session, Standing } from "./types.ts";

export type SessionReduce = typeof reduceChecked;

/** The two digests of a table. A table is never changed, so the pair is kept for as long as the table lives. */
const DIGESTS = new WeakMap<ScenarioState, { online: string; table: number }>();

export function digestsOf(state: ScenarioState): { online: string; table: number } {
  const known = DIGESTS.get(state);
  if (known) return known;
  const made = { online: onlineDigest(state), table: tableDigest(state) };
  DIGESTS.set(state, made);
  return made;
}

/** An intent as the JSON the wire carries. */
export const jsonOf = (intent: PlayerIntent): Json => intent as unknown as Json;

export const itemOf = (n: number, state: ScenarioState): DigestItem => ({ n, ...digestsOf(state) });

export interface Applied {
  session: Session;
  /** The entry's digest, or null for an entry the room marked void. A refused intent is `{ n, refused: true }`. */
  item: DigestItem | null;
  move: Move | null;
  /** The entry has a check and this table does not match it. */
  mismatch: boolean;
}

/** The entry that is the proposal an agreed reply names, when it proposes a Resign. */
function resignProposal(s: Session, proposal: number): boolean {
  const entry = s.entries[proposal - 1 - s.startN];
  return entry?.kind === "proposal" && entry.what.kind === "resign";
}

/** Reads entry `entry` (the next one, `s.applied + 1`) into the confirmed table. `live` says the table shows the move with its steps (a bulk replay shows none). */
export function applyEntry(s: Session, entry: Entry, live: boolean): Applied {
  const before = s.confirmed;
  if (!before || !s.active) return { session: s, item: null, move: null, mismatch: false };
  const reduce = s.config.reduce ?? reduceChecked;
  const mine = s.seat !== null && entry.seat === s.seat;
  // Only the seat that sent the last entries can take one back: an entry of the other seat closes them (the room's rule).
  let stack: readonly Standing[] = s.stack.filter((standing) => standing.seat === entry.seat);
  let state = before;
  let active = s.active;
  let rounds = s.rounds;
  const told = (next: ScenarioState, steps: Move["steps"], intent: PlayerIntent): LogRounds => s.config.foldRounds?.(s.rounds, before, next, steps, s.config.ctx, intent) ?? s.rounds;
  let item: DigestItem | null = null;
  let move: Move | null = null;
  const tried = mine ? s.pending?.tried.find((one) => one.id === entry.id && one.before === before) : undefined;
  const fresh = (intent: PlayerIntent, steps: Move["steps"], next: ScenarioState): void => {
    stack = [...stack, { n: entry.n, seat: entry.seat, before, rounds: s.rounds, hidden: showedHidden(before, next, steps) }];
    rounds = told(next, steps, intent);
    active = recordIntent(active, intent, digestsOf(next).table);
    move = live ? { n: entry.n, seat: entry.seat, intent, steps } : null;
    state = next;
    item = itemOf(entry.n, next);
  };
  if (entry.void === true) {
    item = null;
  } else if (entry.kind === "intent") {
    if (tried) fresh(tried.intent, tried.steps, tried.state);
    else {
      const parsed = parseIntent(entry.intent);
      const done = parsed.ok ? reduce(before, parsed.intent, s.config.ctx, { sender: entry.seat }) : null;
      if (parsed.ok && done?.ok) fresh(parsed.intent, done.steps, done.state);
      else item = { n: entry.n, refused: true };
    }
  } else if (entry.kind === "undo") {
    const top = stack.at(-1);
    if (top && top.n === entry.takes) {
      state = top.before;
      rounds = top.rounds;
      stack = stack.slice(0, -1);
      active = dropLastIntent(active);
    }
    item = itemOf(entry.n, state);
  } else if (entry.kind === "reply" && entry.ok && resignProposal(s, entry.proposal)) {
    // The room is over once the other seat agrees to resign, so no Resign intent follows in the log: each client plays it at the reply.
    const done = reduce(before, { type: "Resign" }, s.config.ctx, { sender: entry.seat, resignAgreed: true });
    if (done.ok) {
      state = done.state;
      rounds = told(state, done.steps, { type: "Resign" });
      stack = [];
      active = recordIntent(active, { type: "Resign" }, digestsOf(state).table);
      move = live ? { n: entry.n, seat: entry.seat, intent: { type: "Resign" }, steps: done.steps } : null;
    }
    item = itemOf(entry.n, state);
  } else item = itemOf(entry.n, state);
  // Whether this entry answers the message the session has out, and whether the table already showed its move.
  const pending = s.pending;
  const answered = pending !== null && mine && pending.ids.includes(entry.id);
  const left = pending && answered ? pending.ids.filter((id) => id !== entry.id) : null;
  const next: Session["pending"] = !pending ? null : answered ? (left && left.length > 0 ? { ...pending, ids: left } : null) : { ...pending, dropped: true };
  // A move of mine that the table has not shown (it showed something hidden) is shown now, with its steps, as another seat's is.
  const shownAlready = answered && pending.after !== null && !pending.dropped;
  const shown = shownAlready ? null : move;
  const mismatch = !s.rebuilding && entry.check !== undefined && entry.void !== true && (item === null || "refused" in item || item.table !== entry.check);
  const settled = entry.check !== undefined || entry.void === true;
  const tail = item && !settled ? { ...s.tail, [entry.n]: { item, sent: false } } : s.tail;
  const session: Session = { ...s, confirmed: state, applied: entry.n, active, stack, rounds, pending: next, tail, mismatchAt: mismatch ? (s.mismatchAt ?? entry.n) : s.mismatchAt };
  return { session, item: settled ? null : item, move: shown, mismatch };
}
