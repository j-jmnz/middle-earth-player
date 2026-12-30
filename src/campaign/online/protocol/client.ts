// Every message a client sends to the room (docs/architecture.md, Room server, Protocol). JSON text on the wire. The first message is `hello`; the room reads nothing before it. A message that
// names `base` was made on that log number: the room accepts it only while that is the log's last number.
import { z } from "zod";

import { DigestItemsSchema, FaceSchema, FaultReportSchema, JsonSchema, MessageIdSchema, OpenSpecSchema, OptionNameSchema, PublicIdSchema, RoomCodeSchema, StampSchema } from "./common.ts";
import { GameResultSchema, NextPickSchema, ThanksSchema } from "./after.ts";
import { ChatReportSchema, ChatTextSchema } from "./chat.ts";
import { ChatPhraseSchema } from "./phrases.ts";
import { MAX_BATCH_ITEMS } from "./limits.ts";
import { SignalDataSchema } from "./signals.ts";

const Base = z.int().min(0);

/** What the room reads first, before the rest of the hello: only the version, so a client or a room of another version is told which side must update, whatever else changed. */
export const HelloProbeSchema = z.looseObject({ type: z.literal("hello"), protocol: z.int() });

export const ClientMessageSchema = z.discriminatedUnion("type", [
  /** The first message. `open` is present exactly when the socket's ticket is an `open` ticket. */
  z.strictObject({ type: z.literal("hello"), protocol: z.int(), open: OpenSpecSchema.optional() }),
  /** A seat's deck (up to `MAX_DECK_BYTES` as JSON) and what it shows of it before the deal. A changed deck clears both Ready marks. */
  z.strictObject({ type: z.literal("deck"), deck: JsonSchema, face: FaceSchema.optional() }),
  z.strictObject({ type: z.literal("ready"), ready: z.boolean() }),
  /** The host deals when both seats have a deck and are ready. A client built before the count sends it; the room still takes it (rooms/lobby.ts). */
  z.strictObject({ type: z.literal("deal") }),
  /** The guest leaves the waiting room: the seat is free and the socket is closed with `left`. */
  z.strictObject({ type: z.literal("leave") }),
  /** The host removes the guest from the waiting room: the seat is free and the guest's socket is closed with `removed`. */
  z.strictObject({ type: z.literal("remove") }),
  /** The host closes the waiting room, or a dealt table on which no move was made: every socket is closed with `closed` and the room is deleted. */
  z.strictObject({ type: z.literal("closeTable") }),
  /** A seat of a game in play gives itself to the other player: the sender's sockets close with `gave`, the room takes no entry until the other seat answers, and the other player may go on alone with both seats (`takeSeat`) or end the game (`endTable`). */
  z.strictObject({ type: z.literal("giveSeat") }),
  /** A seat removes a spectator by public id: the spectator's sockets close with `unwatched` and its account cannot watch this room again. */
  z.strictObject({ type: z.literal("removeSpectator"), publicId: PublicIdSchema }),
  /** The other player takes the seat that was given, or one with no connection for `ABSENT_SEAT_MS`, and goes on with both seats on its own device: the room closes (every socket with `taken`) and is deleted. */
  z.strictObject({ type: z.literal("takeSeat") }),
  /** The player who was given a seat ends the game instead of going on: the room closes (every socket with `ended`) and is deleted. */
  z.strictObject({ type: z.literal("endTable") }),
  /** On a stopped table a seat says it went on alone from its own device's state. When both seats did, the room closes. */
  z.strictObject({ type: z.literal("continueAlone") }),
  /** A table that was dealt names the code of the new waiting room its player opened for the same two players. The room tells both seats; the first code stands. */
  z.strictObject({ type: z.literal("again"), code: RoomCodeSchema, /** What the seat chose for the new table; sent only to a room that sent `RoomView.after` (an older room's strict schema refuses it). */ pick: NextPickSchema.optional() }),
  /** The seat thanks the other seat for the game (`after.ts`): an id, never text; one a game for a seat. Only a room that sent `RoomView.after` reads it. */
  z.strictObject({ type: z.literal("thank"), say: ThanksSchema }),
  /** How the game ended on the seat's device (`after.ts`, `GameResultSchema`), sent once when its confirmed table is won or lost. The room cannot check it, for it reads no intent: it keeps the first seat's word for the statistics (rooms/ends.ts). Only a room that sent `RoomView.results` reads it. */
  z.strictObject({ type: z.literal("result"), ...GameResultSchema.shape }),
  /** The client's last number and `tableDigest` there (null at 0 or when it holds none): the room answers with the entries after it, in pages, or `rewind`. */
  z.strictObject({ type: z.literal("resume"), last: z.int().min(0), digest: z.int().min(0).max(0xffffffff).nullable() }),
  z.strictObject({ type: z.literal("intent"), base: Base, id: MessageIdSchema, intent: JsonSchema }),
  /** A run of one seat's automatic answers: each takes the next number. */
  z.strictObject({ type: z.literal("answers"), base: Base, items: z.array(z.strictObject({ id: MessageIdSchema, intent: JsonSchema })).min(1).max(MAX_BATCH_ITEMS) }),
  /** The digests of numbers the sender has reduced. `world` is the game's world hash and goes with the seat's first digest. */
  z.strictObject({ type: z.literal("digest"), world: StampSchema.shape.world.unwrap().optional(), items: DigestItemsSchema }),
  /** Takes back the sender's own last intent `takes`. `quiet` says the client showed nothing hidden with it; the room cannot check that. */
  z.strictObject({ type: z.literal("undo"), base: Base, id: MessageIdSchema, takes: z.int().min(1), quiet: z.literal(true) }),
  /** A table option. A change that shows more (on) is a proposal the other seat answers; a change that shows less (off) is applied at once. */
  z.strictObject({ type: z.literal("option"), base: Base, id: MessageIdSchema, option: OptionNameSchema, value: z.boolean() }),
  /** Resign is a proposal the other seat answers. */
  z.strictObject({ type: z.literal("resign"), base: Base, id: MessageIdSchema }),
  /** The other seat's answer to the open proposal `proposal`. */
  z.strictObject({ type: z.literal("reply"), base: Base, id: MessageIdSchema, proposal: z.int().min(1), ok: z.boolean() }),
  /** A live signal (`signals.ts`): not stored, not ordered, passed to the other connections. `n` is the log number it was made on. */
  z.strictObject({ type: z.literal("signal"), n: z.int().min(0), data: SignalDataSchema }),
  /** A line of table chat (`chat.ts`): the room cleans, rates and stores it, and passes it to the other seat. A seat with no accepted rules or a chat ban is refused. */
  z.strictObject({ type: z.literal("chat"), text: ChatTextSchema }),
  /** A fixed phrase in the chat (`phrases.ts`): an id, never text. It needs no accepted rules and is not stopped by a chat ban; it has the chat's rate. Only a room that sent `RoomView.talk` reads it. */
  z.strictObject({ type: z.literal("phrase"), say: ChatPhraseSchema }),
  /** The seat turns Free text at this table on or off (a public table's field opens when both seats are on). Only a room that sent `RoomView.talk` reads it. */
  z.strictObject({ type: z.literal("freeText"), on: z.boolean() }),
  /** The seat accepts the chat rules (the account server keeps the time). */
  z.strictObject({ type: z.literal("chatAccept") }),
  /** The seat does not want the chat of `publicId`: the room stops passing it. Sent when the player blocks the other seat at the table. */
  z.strictObject({ type: z.literal("chatBlock"), publicId: PublicIdSchema }),
  /** A report of the other seat (`ChatReportSchema`): the room reads the picked messages from its own buffer and hands them on. */
  z.strictObject({ type: z.literal("chatReport"), report: ChatReportSchema }),
  /** A repair's second try: the digest of number `n` after the sender replayed the room's log. */
  z.strictObject({ type: z.literal("repairDigest"), item: DigestItemsSchema.element }),
  /** A repair's last try: the host's stored state after number `n`, up to `MAX_STATE_COPY_BYTES` as JSON. */
  z.strictObject({ type: z.literal("stateCopy"), n: z.int().min(0), state: JsonSchema }),
  /** The guest's answer to `rebase`: whether its `checkState` passed. */
  z.strictObject({ type: z.literal("stateCheck"), n: z.int().min(0), ok: z.boolean() }),
  /** A client that replayed the room's log on a newer stamp says whether every check matched. The room raises its stamp when both seats say so on one stamp. */
  z.strictObject({ type: z.literal("stampReport"), stamp: StampSchema, clean: z.boolean() }),
  /** A player's fault report (`FaultReportSchema`), up to `MAX_REPORT_BYTES` as JSON: the room takes a few from each seat and hands them to the account server, which posts them to the project's Discord server. Sent only when the player taps Send report. */
  z.strictObject({ type: z.literal("report"), report: FaultReportSchema }),
]);
export type ClientMessage = z.infer<typeof ClientMessageSchema>;
export type ClientMessageType = ClientMessage["type"];
