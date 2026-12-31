// The player's moves in an online game (docs/architecture.md, Online session): an intent, Undo, Resign, the answer to a proposal and a table option, and Continue after a replay that did not match. The session
// reduces the intent first: a move the engine refuses goes nowhere. A move that showed nothing hidden shows at once; one that did waits for the room's answer. Only one message is out at a time. Pure.
import { PROTOCOL_VERSION, type ClientMessage } from "../protocol/index.ts";
import { reduceChecked, type PlayerIntent } from "../../../rules/engine/reduce.ts";
import { showedHidden } from "../../../rules/engine/undo.ts";

import { jsonOf } from "./engine.ts";
import { nextId } from "./drain.ts";
import { draft } from "./draft.ts";
import { caughtUp, heldOf, stampOf } from "./table.ts";
import type { Draft, Pending, Session } from "./types.ts";

const notice = (session: Session, text: string): Draft => draft(session, { type: "notice", text });

/** Why the player's message cannot go now, or null. The session sends nothing while it is down, and queues nothing. */
export function whyNot(s: Session): string | null {
  if (s.stop !== null) return "The table is stopped";
  if (s.stamp === "older" || s.mustUpdate !== null) return "Update the app to play this table";
  if (!s.up || !s.joined) return "Disconnected";
  if (s.seat === null) return "A spectator cannot play";
  if (s.deal === null || !s.confirmed) return "The game has not started";
  if (s.room?.phase === "over") return "The game is over";
  if (s.stamp === "newer") return "Waiting for the other player to update";
  if (s.repair !== null) return "The table is being repaired";
  if (!caughtUp(s)) return "Catching up with the table";
  if (s.pending !== null) return "Waiting for the table";
  return null;
}

/** The start of a message that goes into the log: its id, the number it is made on, and the pending record. */
function open(s: Session, now: number, kind: Pending["kind"], after: Pending["after"], tried: Pending["tried"] = []): { pending: Pending; id: string; session: Session } {
  const [id, counted] = nextId(s);
  return { id, session: counted, pending: { kind, ids: [id], base: heldOf(s), sentAt: now, after, tried, dropped: false } };
}

export function onIntent(s: Session, intent: PlayerIntent, now: number): Draft {
  const blocked = whyNot(s);
  if (blocked) return notice(s, blocked);
  const before = s.confirmed;
  if (!before || s.seat === null) return notice(s, "The game has not started");
  const reduce = s.config.reduce ?? reduceChecked;
  const done = reduce(before, intent, s.config.ctx, { sender: s.seat });
  // A refused move goes back to the confirmed table, by reference, and is not sent.
  if (!done.ok) return notice(s, done.reason);
  const hidden = showedHidden(before, done.state, done.steps);
  const made = open(s, now, "intent", hidden ? null : done.state);
  const tried = [{ id: made.id, intent, before, state: done.state, steps: done.steps, hidden }];
  return draft({ ...made.session, pending: { ...made.pending, tried } }, { type: "send", message: { type: "intent", base: made.pending.base, id: made.id, intent: jsonOf(intent) } });
}

/** Undo: the player's own last intent, only when it showed nothing hidden and only before the other player moved (the room checks the second; the first is the player's word, `quiet`). */
export function onUndo(s: Session, now: number): Draft {
  const blocked = whyNot(s);
  if (blocked) return notice(s, blocked);
  const top = s.stack.at(-1);
  if (!top || top.seat !== s.seat) return notice(s, "There is no move of yours to take back");
  if (top.hidden) return notice(s, "That move showed a hidden card");
  const made = open(s, now, "undo", top.before);
  return draft({ ...made.session, pending: made.pending }, { type: "send", message: { type: "undo", base: made.pending.base, id: made.id, takes: top.n, quiet: true } });
}

function control(s: Session, now: number, build: (base: number, id: string) => ClientMessage): Draft {
  const blocked = whyNot(s);
  if (blocked) return notice(s, blocked);
  const made = open(s, now, "control", null);
  return draft({ ...made.session, pending: made.pending }, { type: "send", message: build(made.pending.base, made.id) });
}

export const onResign = (s: Session, now: number): Draft => control(s, now, (base, id) => ({ type: "resign", base, id }));
export const onOption = (s: Session, option: "openHands" | "spectators", value: boolean, now: number): Draft => control(s, now, (base, id) => ({ type: "option", base, id, option, value }));

/** The answer to the other player's open proposal; `ok` false from the player who asked takes the request back. */
export function onReply(s: Session, ok: boolean, now: number): Draft {
  const open = s.room?.proposal ?? null;
  if (!open || (open.seat === s.seat && ok)) return notice(s, "There is nothing to answer");
  return control(s, now, (base, id) => ({ type: "reply", base, id, proposal: open.n, ok }));
}

/** A seat removes a spectator: the room is told and answers with its new picture. Nothing is sent from a spectator, or while the socket is down. */
export function onRemoveSpectator(s: Session, publicId: string): Draft {
  if (s.seat === null || !s.up || !s.joined) return draft(s);
  return draft(s, { type: "send", message: { type: "removeSpectator", publicId } });
}

/** Continue on a table whose replay on a newer build did not match: the room is told, and the game goes on from the state the host holds. */
export function onContinue(s: Session): Draft {
  if (s.stamp !== "newer" || s.replay !== "mismatch" || s.reported || !s.up) return draft(s);
  return draft({ ...s, reported: true }, { type: "send", message: { type: "stampReport", stamp: stampOf(s.config), clean: false } });
}

/** The first message of a socket. */
export const hello = (s: Session): ClientMessage => ({ type: "hello", protocol: PROTOCOL_VERSION, ...(s.config.openSpec && !s.everJoined ? { open: s.config.openSpec } : {}) });
