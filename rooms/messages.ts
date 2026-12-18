// The text of a socket's message, read in the order that keeps the room safe from a bad client (docs/architecture.md, Room server, Limits): size before parse, the flood limit before the kind is known, the
// protocol version before the rest of the first message, then the schema, the size of the kind, the rate of the kind, and the handler.
import { ClientMessageSchema, HelloProbeSchema, MAX_MESSAGE_BYTES, PING_TEXT, PROTOCOL_VERSION, type ClientMessage } from "../src/campaign/online/protocol/index.ts";
import { banChecked, onChat, onChatAccept, onChatBlock, onChatReport, onFreeText, onPhrase } from "./chat.ts";
import { onDigest } from "./digests.ts";
import { onAnswers, onIntent, onUndo } from "./entries.ts";
import { askTicket, dropSocket } from "./join.ts";
import { onAgain } from "./again.ts";
import { onThank } from "./thanks.ts";
import { onResult } from "./ends.ts";
import { onCloseTable, onDeal, onDeck, onLeave, onReady, onRemove } from "./lobby.ts";
import { refuse, result, unchanged, type Ctx } from "./out.ts";
import { onOption, onReply, onResign } from "./proposals.ts";
import { forget, messageLimit, rateKindOf, spend } from "./rates.ts";
import { onRepairDigest, onStampReport, onStateCheck, onStateCopy } from "./repair.ts";
import { onReport } from "./reports.ts";
import { onContinueAlone, onEndTable, onGiveSeat, onTakeSeat } from "./seats.ts";
import { onResume, onSignal } from "./resume.ts";
import { onRemoveSpectator } from "./spectators.ts";
import type { Connection, Result, RoomState } from "./types.ts";
import { byteLength, isLive, sendTo, withConnection } from "./view.ts";

/** The id a refusal names: the message's own, or the first of a run of answers (the one the session's pending batch holds). */
const idOf = (message: ClientMessage): string | undefined => (message.type === "answers" ? message.items[0]?.id : "id" in message ? message.id : undefined);

function handle(ctx: Ctx, message: ClientMessage): Result {
  switch (message.type) {
    case "hello":
      return refuse(ctx.room, ctx.socket, "bad_message");
    case "deck":
      return onDeck(ctx, message);
    case "deal":
      return onDeal(ctx);
    case "ready":
      return onReady(ctx, message);
    case "leave":
      return onLeave(ctx);
    case "remove":
      return onRemove(ctx);
    case "closeTable":
      return onCloseTable(ctx);
    case "again":
      return onAgain(ctx, message);
    case "thank":
      return onThank(ctx, message);
    case "result":
      return onResult(ctx, message);
    case "removeSpectator":
      return onRemoveSpectator(ctx, message);
    case "giveSeat":
      return onGiveSeat(ctx);
    case "takeSeat":
      return onTakeSeat(ctx);
    case "endTable":
      return onEndTable(ctx);
    case "continueAlone":
      return onContinueAlone(ctx);
    case "resume":
      return onResume(ctx, message);
    case "intent":
      return banChecked(ctx, onIntent(ctx, message));
    case "answers":
      return banChecked(ctx, onAnswers(ctx, message));
    case "digest":
      return onDigest(ctx, message);
    case "undo":
      return onUndo(ctx, message);
    case "option":
      return onOption(ctx, message);
    case "resign":
      return onResign(ctx, message);
    case "reply":
      return onReply(ctx, message);
    case "signal":
      return onSignal(ctx, message);
    case "chat":
      return onChat(ctx, message);
    case "phrase":
      return onPhrase(ctx, message);
    case "freeText":
      return onFreeText(ctx, message);
    case "chatAccept":
      return onChatAccept(ctx);
    case "chatBlock":
      return onChatBlock(ctx, message);
    case "chatReport":
      return onChatReport(ctx, message);
    case "repairDigest":
      return onRepairDigest(ctx, message);
    case "stateCopy":
      return onStateCopy(ctx, message);
    case "stateCheck":
      return onStateCheck(ctx, message);
    case "stampReport":
      return onStampReport(ctx, message);
    case "report":
      return onReport(ctx, message);
  }
}

/** The first message of a socket: the version is read alone, so another version is told which side must update whatever else changed. */
function onHello(room: RoomState, socket: string, connection: Extract<Connection, { stage: "new" }>, value: unknown): Result {
  const probe = HelloProbeSchema.safeParse(value);
  if (!probe.success) return dropSocket(room, socket, "bad_message");
  if (probe.data.protocol !== PROTOCOL_VERSION) {
    const update = probe.data.protocol < PROTOCOL_VERSION ? "app" : "room";
    return result(forget(withConnection(room, socket, null), socket), sendTo(socket, { type: "refused", reason: "protocol", update }), [{ type: "close", socket, reason: "protocol" }]);
  }
  const hello = ClientMessageSchema.safeParse(value);
  if (!hello.success || hello.data.type !== "hello") return dropSocket(room, socket, "bad_message");
  return askTicket(room, socket, connection, hello.data.open ?? null);
}

export function onMessage(start: RoomState, socket: string, text: string, now: number): Result {
  const connection = start.connections[socket];
  if (!connection || text === PING_TEXT) return unchanged(start);
  if (byteLength(text) > MAX_MESSAGE_BYTES) return dropSocket(start, socket, "too_big");
  const flood = spend(start, socket, "flood", now);
  if (!flood.ok) return refuse(flood.room, socket, "rate");
  const room = flood.room;
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return dropSocket(room, socket, "bad_message");
  }
  if (connection.stage === "new") return onHello(room, socket, connection, value);
  if (!isLive(connection) || !room.head || room.head.phase === "opening") return refuse(room, socket, "not_ready");
  const parsed = ClientMessageSchema.safeParse(value);
  if (!parsed.success) return refuse(room, socket, "bad_message");
  const message = parsed.data;
  const id = idOf(message);
  const counted = message.type === "intent" || message.type === "answers";
  const options = id === undefined ? { counted } : { id, counted };
  if (byteLength(text) > messageLimit(message.type)) return refuse(room, socket, "too_big", options);
  const rate = spend(room, socket, rateKindOf(message.type), now);
  // A signal over its rate is dropped with no answer: an answer for each would be the flood the limit is there to stop.
  if (!rate.ok) return message.type === "signal" ? unchanged(rate.room) : refuse(rate.room, socket, "rate", options);
  return handle({ room: rate.room, head: room.head, socket, conn: connection, now }, message);
}
