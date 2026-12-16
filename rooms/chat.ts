// Table chat in the room (docs/architecture.md, Room server, Chat relay; docs/online-chat-duties.md): a seat's line is cleaned, rated, stored in the table's bounded buffer and passed to the two seats, never to a
// spectator. A seat that did not accept the rules or is banned is refused; a seat that blocked the other hides its lines and is not told by anything the other sees. A report is read from this buffer, not from
// the reporter's client. Pure.
import { CHAT_BUFFER, CHAT_REPEAT_MS, REPORT_CONTEXT, cleanChat, type BanNotice, type ChatMessage, type ChatState, type ClientMessage, type Seat } from "../src/campaign/online/protocol/index.ts";
import { refuse, result, unchanged, type Ctx } from "./out.ts";
import type { ChatReportOut, Effect, Head, RedeemedChat, Result, RoomState, SeatChat } from "./types.ts";
import { dropSocket } from "./join.ts";
import { otherOf, send, sendTo, socketsWhere, withHead } from "./view.ts";

/** How long a seat's ban is trusted before the room asks the account server again, so a ban placed while the seat is connected holds within this time (the account server cannot call the room: rooms/wrangler.toml). */
export const CHAT_CHECK_MS = 60_000;

type Msg<T extends ClientMessage["type"]> = Extract<ClientMessage, { type: T }>;

/** The ban that runs now: one with no end, or one whose end is ahead. */
export const activeBan = (ban: BanNotice | null | undefined, now: number): BanNotice | null => (ban && (ban.until === null || ban.until > now) ? ban : null);

/** A seat's chat as a ticket's answer says it: the rules, the ban, and whether it blocked the other seat (`otherId`). */
export function seatChatOf(redeemed: RedeemedChat | undefined, otherId: string | null, now: number): SeatChat {
  // An account server deployed before this part sends no chat state: the seat has not accepted the rules, has no ban and hides no one.
  const answer = redeemed ?? { accepted: false, ban: null, blocked: [] };
  return { accepted: answer.accepted, ban: activeBan(answer.ban, now), hides: otherId !== null && answer.blocked.includes(otherId), checkedAt: now };
}

/** What a seat is told of its chat: the rules accepted and the ban that runs. */
export const chatStateOf = (chat: SeatChat | undefined, now: number): ChatState => ({ accepted: chat?.accepted ?? false, ban: activeBan(chat?.ban, now) });

/** The live sockets of a seat (not a spectator's). */
const seatSockets = (room: RoomState, seat: Seat): string[] => socketsWhere(room, (connection) => connection.seat === seat);

function withSeatChat(room: RoomState, seat: Seat, change: Partial<SeatChat>): RoomState {
  const head = room.head;
  const record = head?.seats[seat];
  if (!head || !record) return room;
  const chat: SeatChat = { accepted: false, ban: null, hides: false, checkedAt: 0, ...record.chat, ...change };
  return withHead(room, { seats: head.seats.map((other, at) => (at === seat ? { ...other, chat } : other)) });
}

/** The lines a seat reads at its join or its return: the buffer, without the other seat's lines when it hides them. Nothing is sent for an empty buffer. */
export function chatLogFor(room: RoomState, head: Head, seat: Seat, socket: string): Effect[] {
  const hides = head.seats[seat]?.chat?.hides === true;
  const messages = hides ? room.chat.filter((line) => line.seat === seat) : room.chat;
  return messages.length === 0 ? [] : sendTo(socket, { type: "chatLog", messages: [...messages] });
}

/**
 * A seat's move asks the account server for the seat's ban when the last check is `CHAT_CHECK_MS` old, so a play ban holds within that time for a player who only plays and never writes chat (the answer
 * is `onChatBan`). A spectator is never asked. The answer of a move is left as it is: the check is one more effect.
 */
export function banChecked({ room, head, conn, now }: Ctx, out: Result): Result {
  if (conn.seat === null) return out;
  const chat = head.seats[conn.seat]?.chat;
  if (chat !== undefined && now - chat.checkedAt < CHAT_CHECK_MS) return out;
  return { room: withSeatChat(out.room, conn.seat, { checkedAt: now }), effects: [...out.effects, { type: "chatCheck", publicId: conn.publicId }] };
}

/** A line of chat from a seat. */
export function onChat({ room, head, socket, conn, now }: Ctx, message: Msg<"chat">): Result {
  if (conn.seat === null) return refuse(room, socket, "spectator");
  const seat = conn.seat;
  const chat = head.seats[seat]?.chat;
  if (!chat?.accepted) return refuse(room, socket, "chat_rules");
  const ban = activeBan(chat.ban, now);
  if (ban) return result(room, sendTo(socket, { type: "refused", reason: "chat_banned" }), sendTo(socket, { type: "chatState", chat: { accepted: true, ban } }));
  const text = cleanChat(message.text);
  if (text === "") return refuse(room, socket, "bad_message");
  const last = room.chat.at(-1);
  if (last && last.seat === seat && last.text === text && now - last.at < CHAT_REPEAT_MS) return unchanged(room);
  const line: ChatMessage = { id: (head.chatSeq ?? 0) + 1, seat, at: now, text };
  const due = now - chat.checkedAt >= CHAT_CHECK_MS;
  const marked = withSeatChat({ ...room, chat: [...room.chat, line].slice(-CHAT_BUFFER) }, seat, due ? { checkedAt: now } : {});
  const state = withHead(marked, { chatSeq: line.id });
  const other = otherOf(seat);
  const hidden = head.seats[other]?.chat?.hides === true;
  const to = [...seatSockets(state, seat), ...(hidden ? [] : seatSockets(state, other))];
  return result(state, [{ type: "store", ops: [{ op: "chat", message: line }] }], send(to, { type: "chat", message: line }), due ? [{ type: "chatCheck", publicId: conn.publicId }] : []);
}

/** A seat accepts the chat rules; the account server keeps the time. */
export function onChatAccept({ room, socket, conn, head, now }: Ctx): Result {
  if (conn.seat === null) return refuse(room, socket, "spectator");
  const chat = head.seats[conn.seat]?.chat;
  if (chat?.accepted) return unchanged(room);
  const next = withSeatChat(room, conn.seat, { accepted: true });
  const state = chatStateOf(next.head?.seats[conn.seat]?.chat, now);
  return result(next, [{ type: "chatAccept", publicId: conn.publicId }], send(seatSockets(next, conn.seat), { type: "chatState", chat: state }));
}

/** A seat blocked the other seat: its lines are not passed to this seat any more. Nothing is sent to the other seat. */
export function onChatBlock({ room, head, socket, conn }: Ctx, message: Msg<"chatBlock">): Result {
  if (conn.seat === null) return refuse(room, socket, "spectator");
  if (head.seats[otherOf(conn.seat)]?.publicId !== message.publicId) return refuse(room, socket, "bad_message");
  if (head.seats[conn.seat]?.chat?.hides) return unchanged(room);
  return result(withSeatChat(room, conn.seat, { hides: true }));
}

/** A seat's report of the other seat. The lines are the room's own: the ones the reporter picked (the other seat's only) and up to `REPORT_CONTEXT` lines before the first of them. */
export function onChatReport({ room, head, socket, conn }: Ctx, message: Msg<"chatReport">): Result {
  if (conn.seat === null) return refuse(room, socket, "spectator");
  const seat = conn.seat;
  const reported = head.seats[otherOf(seat)];
  const reporter = head.seats[seat];
  if (!reported || !reporter || reported.publicId !== message.report.about) return refuse(room, socket, "bad_message");
  const picks = [...new Set(message.report.ids)].sort((a, b) => a - b);
  const picked = picks.map((id) => room.chat.find((line) => line.id === id && line.seat === otherOf(seat)));
  if (picked.some((line) => line === undefined)) return refuse(room, socket, "bad_message");
  const first = room.chat.findIndex((line) => line.id === picks[0]);
  const context = picks.length === 0 ? [] : room.chat.slice(Math.max(0, first - REPORT_CONTEXT), first).filter((line) => !picks.includes(line.id));
  const nameOf = (at: Seat): string => head.seats[at]?.displayName ?? "";
  const lines = [...context.map((line) => ({ line, picked: false })), ...room.chat.filter((line) => picks.includes(line.id)).map((line) => ({ line, picked: true }))].sort((a, b) => a.line.id - b.line.id);
  const report: ChatReportOut = {
    room: head.code,
    reporter: { publicId: reporter.publicId, displayName: reporter.displayName },
    reported: { publicId: reported.publicId, displayName: reported.displayName },
    reason: message.report.reason,
    note: message.report.note?.trim() ? message.report.note.trim() : null,
    messages: lines.map(({ line, picked: isPicked }) => ({ id: line.id, seat: line.seat, name: nameOf(line.seat), at: line.at, text: line.text, picked: isPicked })),
  };
  return result(room, sendTo(socket, { type: "chatReported" }), [{ type: "chatReport", report }]);
}

/** The account server's answer to a check: the seat's ban is now `ban`. A ban from online play closes the seat's sockets; a ban from the chat is told to the seat. */
export function onChatBan(room: RoomState, publicId: string, ban: BanNotice | null, now: number): Result {
  const head = room.head;
  const seat = head?.seats.findIndex((record) => record.publicId === publicId) ?? -1;
  if (!head || seat < 0) return unchanged(room);
  const active = activeBan(ban, now);
  if (active?.scope === "play") {
    let state = withSeatChat(room, seat as Seat, { ban: active, checkedAt: now });
    const effects: Effect[] = [];
    for (const [socket, connection] of Object.entries(room.connections)) {
      if (connection.stage !== "live" || connection.publicId !== publicId) continue;
      const closed = dropSocket(state, socket, "banned");
      state = closed.room;
      effects.push(...closed.effects);
    }
    return result(state, effects);
  }
  const was = activeBan(head.seats[seat]?.chat?.ban, now);
  const next = withSeatChat(room, seat as Seat, { ban: active, checkedAt: now });
  return was?.until === active?.until && was?.reason === active?.reason && was?.text === active?.text ? result(next) : result(next, send(seatSockets(next, seat as Seat), { type: "chatState", chat: chatStateOf(next.head?.seats[seat]?.chat, now) }));
}
