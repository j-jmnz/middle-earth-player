// What a session does with the entries it holds and what it sends once it is up to date (docs/architecture.md, Online session): reads entries in slices, sends the digests the room has not settled, reports a newer
// build's replay, sends the host's state copy and answers for the player. Pure.
import { MAX_BATCH_ITEMS, MAX_DIGEST_ITEMS } from "../protocol/index.ts";
import { reduceChecked, senderOf } from "../../../rules/engine/reduce.ts";
import { showedHidden } from "../../../rules/engine/undo.ts";
import { isWindowOf, type OnlineContext } from "../../../rules/engine/sender.ts";

import { baseOfState } from "./base.ts";
import { applyEntry, jsonOf } from "./engine.ts";
import { caughtUp, fault, heldOf, stampOf } from "./table.ts";
import type { Draft, Effect, Pending, Session, Tried } from "./types.ts";

/** The message id the session's next message carries: its nonce and a count, so no earlier session of this seat made it. */
export function nextId(s: Session): [string, Session] {
  return [`${s.config.nonce}-${s.counter.toString(36)}`, { ...s, counter: s.counter + 1 }];
}

/** Reads the held entries that are not applied yet into the confirmed table, until `shouldYield` says the frame is spent (at least one is read). */
export function drain(d: Draft, shouldYield: () => boolean): Draft {
  let s = d.session;
  const effects = [...d.effects];
  const moves = [...d.moves];
  let done = 0;
  while (s.stop === null && s.applied < heldOf(s)) {
    if (done > 0 && shouldYield()) break;
    const entry = s.entries[s.applied - s.startN];
    if (!entry) break;
    const read = applyEntry(s, entry, s.resumed && !s.rebuilding);
    s = read.session;
    done += 1;
    if (read.move) moves.push(read.move);
    const repair = s.repair;
    if (repair && repair.stage === "replay" && !repair.sent && entry.n === repair.n) {
      const item = read.item ?? s.tail[entry.n]?.item;
      if (item) {
        effects.push({ type: "send", message: { type: "repairDigest", item } });
        s = { ...s, repair: { ...repair, sent: true } };
      }
    }
    // A table that does not match a check the room holds. A newer build keeps reading (its replay is reported, and the repair may need its state); the same build stops.
    if (read.mismatch && s.stamp !== "newer") s = fault({ ...s, stop: "check" }, { kind: "check", n: entry.n });
  }
  if (s.stop === null && s.applied < heldOf(s)) effects.push({ type: "work" });
  else if (s.rebuilding) s = { ...s, rebuilding: false };
  return { session: s, effects, moves };
}

/** Whether the session may send a digest, a state copy or a move now: it is up, seated, on the room's stamp and up to date, with no repair open. */
export function mayDigest(s: Session): boolean {
  return s.up && s.joined && s.seat !== null && s.stamp === "same" && s.repair === null && s.stop === null && caughtUp(s);
}

/** The digests the room has not been sent, in chunks of at most `MAX_DIGEST_ITEMS`. */
export function sendDigests(s: Session): { session: Session; effects: Effect[] } {
  if (!mayDigest(s)) return { session: s, effects: [] };
  const unsent = Object.entries(s.tail).filter(([, entry]) => !entry.sent).sort(([a], [b]) => Number(a) - Number(b));
  if (unsent.length === 0) return { session: s, effects: [] };
  const effects: Effect[] = [];
  const world = stampOf(s.config).world ?? undefined;
  for (let at = 0; at < unsent.length; at += MAX_DIGEST_ITEMS) {
    const items = unsent.slice(at, at + MAX_DIGEST_ITEMS).map(([, entry]) => entry.item);
    const [head, ...more] = items;
    if (head) effects.push({ type: "send", message: { type: "digest", ...(world ? { world } : {}), items: [head, ...more] } });
  }
  const tail = Object.fromEntries(Object.entries(s.tail).map(([n, entry]) => [n, { ...entry, sent: true }]));
  return { session: { ...s, tail }, effects };
}

/** The table's automatic answers for this seat, on the confirmed table, as one message of at most `MAX_BATCH_ITEMS` answers. A move that showed something hidden ends the run: its result waits for the room. */
function answersFor(s: Session, now: number): Draft | null {
  const answer = s.config.answer;
  const seat = s.seat;
  const base = s.confirmed;
  if (!answer || seat === null || !base || !mayDigest(s) || s.pending !== null || (s.held !== null && s.applied <= s.held)) return null;
  const online: OnlineContext = { sender: seat };
  const reduce = s.config.reduce ?? reduceChecked;
  const tried: Tried[] = [];
  let at = s.counter;
  let state = base;
  let hidden = false;
  while (tried.length < MAX_BATCH_ITEMS && !hidden && isWindowOf(state, seat)) {
    const intent = answer(state);
    if (!intent) break;
    const done = reduce(state, intent, s.config.ctx, online);
    if (!done.ok) break;
    hidden = showedHidden(state, done.state, done.steps);
    tried.push({ id: `${s.config.nonce}-${at.toString(36)}`, intent, before: state, state: done.state, steps: done.steps, hidden });
    at += 1;
    state = done.state;
  }
  if (tried.length === 0) return null;
  const pending: Pending = { kind: "answers", ids: tried.map((one) => one.id), base: heldOf(s), sentAt: now, after: hidden ? null : state, tried, dropped: false };
  const [first, ...rest] = tried.map((one) => ({ id: one.id, intent: jsonOf(one.intent) }));
  if (!first) return null;
  return { session: { ...s, counter: at, pending }, effects: [{ type: "send", message: { type: "answers", base: pending.base, items: [first, ...rest] } }], moves: [] };
}

/** What follows once the session is up to date: a newer build's replay report, the host's state copy, the digests and the player's automatic answers. */
export function settle(d: Draft, now: number): Draft {
  let s = d.session;
  const effects = [...d.effects];
  if (s.stop === null && s.up && s.joined && s.seat !== null && caughtUp(s)) {
    if (s.stamp === "newer" && s.replay === null) {
      const clean = s.mismatchAt === null;
      s = { ...s, replay: clean ? "clean" : "mismatch", reported: clean };
      if (clean) effects.push({ type: "send", message: { type: "stampReport", stamp: stampOf(s.config), clean: true } });
    }
    const repair = s.repair;
    if (repair && repair.stage === "state" && !repair.sent && s.seat === 0 && s.confirmed) {
      const copy = baseOfState(s.applied, s.confirmed);
      effects.push({ type: "send", message: { type: "stateCopy", n: copy.n, state: copy.state } });
      s = { ...s, repair: { ...repair, sent: true }, copySent: copy };
    }
  }
  const digests = sendDigests(s);
  s = digests.session;
  effects.push(...digests.effects);
  const answered = answersFor(s, now);
  if (answered) return { session: answered.session, effects: [...effects, ...answered.effects], moves: d.moves };
  return { session: s, effects, moves: d.moves };
}

/** The seat the engine asks on the confirmed table, or null. For the dock's line about the other player's decision. */
export const askedSeat = (s: Session): number | null => (s.confirmed ? senderOf(s.confirmed) : null);
