// Proposals (docs/architecture.md, Room server, The pure room): a table option that shows more (and any change of Spectators) and a Resign need the other seat's OK. The proposal and the answer are entries of the log, so both clients check
// them the same way. Open hands turned off applies at once, as an entry. One proposal is open at a time.
import type { ClientMessage, Entry, OptionName, ProposalWhat } from "../src/campaign/online/protocol/index.ts";
import { admit, append } from "./entries.ts";
import { dropSocket } from "./join.ts";
import { refuse, result, type Ctx } from "./out.ts";
import type { Effect, Head, Result, RoomState } from "./types.ts";
import { allSockets, liveSockets, roomMessage, send } from "./view.ts";

type OptionMessage = Extract<ClientMessage, { type: "option" }>;
type ResignMessage = Extract<ClientMessage, { type: "resign" }>;
type ReplyMessage = Extract<ClientMessage, { type: "reply" }>;

function propose(ctx: Ctx, id: string, base: number, what: ProposalWhat): Result {
  const { room, head, socket, conn, now } = ctx;
  const early = admit(ctx, id, base);
  if (early) return early;
  if (head.proposal) return refuse(room, socket, "proposal_open", { id });
  const n = room.log.length + 1;
  const seat = conn.seat ?? 0;
  const entry: Entry = { kind: "proposal", n, seat, id, what };
  const step = append(room, { ...head, proposal: { n, seat, what } }, [entry], socket, now);
  return result(step.room, step.effects, send(allSockets(step.room), roomMessage(step.room, step.room.head ?? head)));
}

/** A change to an option. Open hands: on shows more and asks the other seat, off shows less and applies. Spectators: either way asks the other seat (docs/plans/online-multiplayer.md, Decisions, Approved on 2026-12-15). */
export function onOption(ctx: Ctx, message: OptionMessage): Result {
  const { room, head, socket, conn, now } = ctx;
  if (head.options[message.option] === message.value) return admit(ctx, message.id, message.base) ?? refuse(room, socket, "no_change", { id: message.id });
  if (message.value || message.option === "spectators") return propose(ctx, message.id, message.base, { kind: "option", option: message.option, value: message.value });
  const early = admit(ctx, message.id, message.base);
  if (early) return early;
  const entry: Entry = { kind: "option", n: room.log.length + 1, seat: conn.seat ?? 0, id: message.id, option: message.option, value: false };
  const step = append(room, applyOption(head, message.option, false), [entry], socket, now);
  return withOptionEffects(step, message.option);
}

export const onResign = (ctx: Ctx, message: ResignMessage): Result => propose(ctx, message.id, message.base, { kind: "resign" });

/** The other seat's answer to the open proposal. The seat that asked may take its own request back: a `reply` with `ok` false closes it, and the same message with `ok` true is refused. */
export function onReply(ctx: Ctx, message: ReplyMessage): Result {
  const { room, head, socket, conn, now } = ctx;
  const early = admit(ctx, message.id, message.base);
  if (early) return early;
  const open = head.proposal;
  if (!open || open.n !== message.proposal || (open.seat === conn.seat && message.ok)) return refuse(room, socket, "no_proposal", { id: message.id });
  const entry: Entry = { kind: "reply", n: room.log.length + 1, seat: conn.seat ?? 0, id: message.id, proposal: open.n, ok: message.ok };
  const closed: Head = { ...head, proposal: null };
  let next = closed;
  if (message.ok && open.what.kind === "resign") next = { ...closed, phase: "over" };
  if (message.ok && open.what.kind === "option") next = applyOption(closed, open.what.option, open.what.value);
  const step = append(room, next, [entry], socket, now);
  const view = result(step.room, step.effects, send(allSockets(step.room), roomMessage(step.room, step.room.head ?? head)));
  return open.what.kind === "option" && message.ok ? withOptionEffects(view, open.what.option) : view;
}

const applyOption = (head: Head, option: OptionName, value: boolean): Head => ({ ...head, options: { ...head.options, [option]: value } });

/** An option that turned off: spectators leave the room, and everyone gets the new picture. */
function withOptionEffects(step: Result, option: OptionName): Result {
  const head = step.room.head;
  if (!head) return step;
  let state: RoomState = step.room;
  const effects: Effect[] = [...step.effects];
  if (option === "spectators" && !head.options.spectators) {
    for (const [socket, connection] of liveSockets(state)) {
      if (connection.seat !== null) continue;
      const closed = dropSocket(state, socket, "spectators_off");
      state = closed.room;
      effects.push(...closed.effects);
    }
  }
  return result(state, effects, send(allSockets(state), roomMessage(state, state.head ?? head)));
}
