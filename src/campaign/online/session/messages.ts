// What the session does with each message of the room (docs/architecture.md, Online session; the protocol is `src/campaign/online/protocol/server.ts`). Entries come in order with no gap and are applied once, by
// number: a number already held is dropped, and a gap asks the room again with `resume`. Pure.
import type { Base, Entry, RoomView, ServerMessage } from "../protocol/index.ts";

import { openBase } from "./base.ts";
import { refusedWords } from "./refusal-words.ts";
import { digestsOf } from "./engine.ts";
import { drain } from "./drain.ts";
import { draft } from "./draft.ts";
import { fault, heldOf, rebuild, sameDeal, startOver } from "./table.ts";
import type { Draft, EndReason, Session } from "./types.ts";

/** Entries read at once, in the step that received them; a longer run waits for the frame slices. */
const INLINE = 8;


/** The room's stamp against this build's: the same, or this build is newer or older. */
function relationOf(s: Session): Session["stamp"] {
  const room = s.room?.stamp.engine;
  if (room === undefined || room === s.config.stamp.engine) return "same";
  return s.config.stamp.engine > room ? "newer" : "older";
}

function withRoom(s: Session, room: RoomView): Session {
  const next = { ...s, room };
  const stamp = relationOf(next);
  const settled = stamp === "same" ? { reported: false, replay: null, mismatchAt: null } : {};
  return { ...next, stamp, ...settled, stop: room.stopped ?? next.stop };
}

/** Who is connected now: the room's `presence` message changes only the seats' `connected` marks and the spectator count of the room view the dock reads. */
function withPresence(s: Session, message: Extract<ServerMessage, { type: "presence" }>, now: number): Session {
  if (!s.room) return s;
  const seats = s.room.seats.map((seat) => {
    const connected = message.seats.find((item) => item.seat === seat.seat)?.connected ?? seat.connected;
    // A seat that is back is not away any more; one that just left has no time from the room yet, so it is away since this message (the room's own time comes with its next view).
    return connected === seat.connected ? seat : { ...seat, connected, awaySince: connected ? null : (seat.awaySince ?? now) };
  });
  const same = seats.every((seat, index) => seat === s.room?.seats[index]) && message.spectators === s.room.spectators;
  return same ? s : { ...s, room: { ...s.room, seats, spectators: message.spectators } };
}

/** The resume: the last number held and its `tableDigest`, so the room can tell whether this table holds what it does not. */
export function resumeFor(s: Session, now: number): Draft {
  const last = heldOf(s);
  const digest = last > 0 && s.applied === last && s.confirmed ? digestsOf(s.confirmed).table : null;
  return draft({ ...s, resumed: false, resumeAt: now }, { type: "send", message: { type: "resume", last, digest } });
}

/** Resumes when the game is dealt and this build may play it: an older build sends nothing, a newer one reads the whole log (it compares every check). */
function resumeOrWait(s: Session, now: number): Draft {
  if (!s.deal || s.stop !== null || s.stamp === "older" || s.mustUpdate !== null) return draft(s);
  if (s.stamp === "newer" && !s.reported && s.replay === null) return resumeFor(startOver(s, s.deal, null), now);
  return resumeFor(s, now);
}

/** The host's state copy becomes its own start when the room says the repair is done. */
function takeCopy(s: Session): Session {
  const copy = s.copySent;
  if (!copy || !s.deal) return { ...s, copySent: null };
  const started = startOver(s, s.deal, copy);
  return { ...started, resumed: s.resumed, reported: s.reported, replay: s.replay };
}

function read(s: Session, now: number): Draft {
  void now;
  const waiting = heldOf(s) - s.applied;
  return waiting > INLINE ? draft(s, { type: "work" }) : drain(draft(s), () => false);
}

function append(s: Session, entries: readonly Entry[]): { session: Session; gap: boolean } {
  let held = heldOf(s);
  const fresh: Entry[] = [];
  for (const entry of entries) {
    if (entry.n <= held) continue;
    if (entry.n !== held + 1) return { session: fresh.length > 0 ? { ...s, entries: [...s.entries, ...fresh] } : s, gap: true };
    fresh.push(entry);
    held += 1;
  }
  return { session: fresh.length > 0 ? { ...s, entries: [...s.entries, ...fresh] } : s, gap: false };
}

function onJoined(s: Session, message: Extract<ServerMessage, { type: "joined" }>, now: number): Draft {
  const seat = message.you.role === "seat" ? message.you.seat : null;
  let next = withRoom({ ...s, up: true, joined: true, everJoined: true, seat, resumed: false, pending: null, repair: null, mustUpdate: null }, message.room);
  // The copy of another seat is not this player's game.
  const foreign = s.deal !== null && s.seat !== null && s.seat !== seat;
  if (message.deal && (foreign || !sameDeal(next.deal, message.deal) || !next.start)) next = startOver(next, message.deal, null);
  else if (foreign && next.deal) next = startOver(next, next.deal, null);
  if (next.copySent && message.room.repair === null && message.room.stopped === null) next = takeCopy(next);
  return resumeOrWait(next, now);
}

function onEntries(s: Session, message: Extract<ServerMessage, { type: "entries" }>, now: number): Draft {
  let next = s;
  if (!next.deal) return draft(next);
  if (message.base && (next.base === null || next.startN !== message.base.n)) next = startOver(next, next.deal, message.base as Base);
  if (next.stop !== null) return draft(next);
  const added = append(next, message.entries);
  if (added.gap) return resumeFor(added.session, now);
  return read({ ...added.session, resumed: message.last }, now);
}

function onEntry(s: Session, entry: Entry, now: number): Draft {
  if (!s.deal || entry.n <= heldOf(s)) return draft(s);
  if (entry.n > heldOf(s) + 1) return s.resumed ? resumeFor(s, now) : draft(s);
  return read(append(s, [entry]).session, now);
}

function onRefused(s: Session, message: Extract<ServerMessage, { type: "refused" }>, now: number): Draft {
  if (message.reason === "protocol") return draft({ ...s, mustUpdate: message.update ?? "app" });
  // The room ended this client's place: the socket closes next, and the link does not connect again.
  if (isEnd(message.reason)) return draft({ ...s, ended: message.reason });
  if (message.id && s.pending?.ids.includes(message.id)) {
    const cleared: Session = { ...s, pending: null, held: s.applied };
    const note = { type: "notice" as const, text: refusedWords(message.reason) };
    // A message made on an old number: the entries it missed are on their way, and `resume` makes sure of them.
    if (message.reason === "stale" && s.up) {
      const again = resumeFor(cleared, now);
      return { ...again, effects: [note, ...again.effects] };
    }
    return draft(cleared, note);
  }
  // A seat action carries no id: the room's reason is the notice (`SEAT_REFUSALS`).
  if (!message.id && SEAT_REFUSALS.has(message.reason)) return draft(s, { type: "notice", text: refusedWords(message.reason) });
  // The host's state copy was refused: the table cannot be repaired.
  if (s.copySent && (message.reason === "too_big" || message.reason === "bad_state")) return draft(fault({ ...s, stop: "difference" }, { kind: "stopped", n: s.copySent.n, reason: message.reason }));
  return draft(s);
}

/** Refusals of the seat actions (`rooms/seats.ts`) that the player is told: the other player was quicker, came back, or the table is not stopped. */
const SEAT_REFUSALS: ReadonlySet<string> = new Set(["given", "not_absent", "not_stopped"]);

const END_REASONS: readonly string[] = ["removed", "left", "closed", "expired", "full", "no_room", "gave", "taken", "ended", "unwatched", "spectators_off"];
const isEnd = (reason: string): reason is EndReason => END_REASONS.includes(reason);

function onRepair(s: Session, message: Extract<ServerMessage, { type: "repair" }>, now: number): Draft {
  if (message.stage === "replay") {
    const next = rebuild(fault({ ...s, repair: { n: message.n, stage: "replay", sent: false, since: now }, pending: null }, { kind: "difference", n: message.n }));
    return draft(next, { type: "work" });
  }
  if (message.stage === "state") return draft({ ...s, repair: { n: message.n, stage: "state", sent: false, since: now }, pending: null });
  const done = { ...s, repair: null };
  return draft(message.how === "state" ? takeCopy(done) : done);
}

function onRebase(s: Session, base: Base, now: number): Draft {
  if (!s.deal) return draft(s);
  // The host's own copy comes back to it when it connects again during the check.
  if (s.seat === 0 && s.copySent?.n === base.n) return draft(s);
  const opened = openBase(base, s.config);
  const answer: Draft["effects"] = s.seat === 1 ? [{ type: "send", message: { type: "stateCheck", n: base.n, ok: opened.ok } }] : [];
  if (!opened.ok) return draft(fault({ ...s, stop: "check" }, { kind: "check", n: base.n, reason: opened.reason }), ...answer);
  const started = startOver(s, s.deal, base);
  return draft({ ...started, resumed: s.resumed, stamp: s.stamp, reported: s.reported, replay: s.replay, repair: { n: base.n, stage: "check", sent: true, since: now } }, ...answer);
}

/** One message of the room. */
export function onServerMessage(s: Session, message: ServerMessage, now: number): Draft {
  switch (message.type) {
    case "joined":
      return onJoined(s, message, now);
    case "dealt":
      if (sameDeal(s.deal, message.deal) && s.start) return draft(s);
      return resumeOrWait(startOver(s, message.deal, null), now);
    case "room": {
      const next = withRoom(s, message.room);
      // A host whose copy was taken: the room's picture shows no repair open.
      const taken = next.copySent && message.room.repair === null && message.room.stopped === null ? takeCopy(next) : next;
      // The room holds entries this session was not sent (a lost message): ask again.
      if (taken.resumed && taken.applied === heldOf(taken) && message.room.last > heldOf(taken) && taken.deal) return resumeFor(taken, now);
      return draft(taken);
    }
    case "stamp":
      return draft(s.room ? withRoom(s, { ...s.room, stamp: message.stamp }) : s);
    case "entry":
      return onEntry(s, message.entry, now);
    case "entries":
      return onEntries(s, message, now);
    case "rewind": {
      if (!s.deal) return draft(s);
      const to = message.to;
      const base = to < s.startN ? startOver(s, s.deal, null) : { ...s, entries: s.entries.slice(0, to - s.startN) };
      // The entries the room gave back are replayed as the room holds them, with no digest asked of them.
      const again = resumeFor({ ...rebuild(base), pending: null }, now);
      return { ...again, effects: [{ type: "work" }, ...again.effects] };
    }
    case "checked":
      return draft(dropTail(s, message.n));
    case "void": {
      const at = message.n - 1 - s.startN;
      const entries = s.entries[at] ? s.entries.map((entry, index) => (index === at ? ({ ...entry, void: true } as Entry) : entry)) : s.entries;
      return draft(fault({ ...dropTail(s, message.n), entries }, { kind: "void", n: message.n }));
    }
    case "repair":
      return onRepair(s, message, now);
    case "rebase":
      return onRebase(s, message.base, now);
    case "stopped":
      return draft(fault({ ...s, stop: message.reason, repair: null, pending: null }, { kind: "stopped", n: s.repair?.n ?? null, reason: message.reason }));
    case "refused":
      return onRefused(s, message, now);
    case "presence":
      return draft(withPresence(s, message, now));
    case "signal":
    case "reported":
    // Chat lines stay out of the session (link.ts hands them to the chat store).
    case "chat":
    case "chatLog":
    case "chatState":
    case "chatReported":
      return draft(s);
  }
}

function dropTail(s: Session, n: number): Session {
  if (!(n in s.tail)) return s;
  const { [n]: _settled, ...rest } = s.tail;
  return { ...s, tail: rest };
}
