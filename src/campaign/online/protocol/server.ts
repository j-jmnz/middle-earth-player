// Every message the room sends (docs/architecture.md, Room server, Protocol). JSON text on the wire. A message about a log entry names its number `n`; the client applies an entry once, by number.
import { z } from "zod";

import { DifficultySchema, EntrySchema, FaceSchema, JsonSchema, MessageIdSchema, OptionsSchema, ProposalWhatSchema, PublicIdSchema, RoomCodeSchema, ScenarioIdSchema, SeatSchema, StampSchema, StartingResourcesSchema } from "./common.ts";
import { NextPickSchema, ThanksSchema } from "./after.ts";
import { CHAT_BUFFER, ChatEntrySchema, ChatStateSchema } from "./chat.ts";
import { CLOSE_CODES, MAX_SPECTATORS } from "./limits.ts";
import { SignalDataSchema } from "./signals.ts";

/** Why a message was refused or a socket closed: the words of `CLOSE_CODES` and the reasons of a refused message. */
const CLOSE_REASONS = Object.keys(CLOSE_CODES) as [keyof typeof CLOSE_CODES, ...(keyof typeof CLOSE_CODES)[]];
export const RefusalSchema = z.enum([
  ...CLOSE_REASONS,
  "rate",
  "not_seated",
  "spectator",
  "stale",
  "stopped",
  "repair",
  "over",
  "not_started",
  "started",
  "log_full",
  "no_deck",
  "not_host",
  "not_both_ready",
  "unknown_entry",
  "not_allowed",
  "no_proposal",
  "proposal_open",
  "no_change",
  "bad_state",
  "not_in_repair",
  "given",
  "not_absent",
  "not_stopped",
  "chat_rules",
  "chat_banned",
]);
export type Refusal = z.infer<typeof RefusalSchema>;

export const StopReasonSchema = z.enum(["difference", "check", "world"]);
export type StopReason = z.infer<typeof StopReasonSchema>;

/** A seat as the table shows it. A deck is never sent before the deal: only whether the seat has one and its face (the heroes and the threat). */
export const SeatViewSchema = z.strictObject({ seat: SeatSchema, publicId: PublicIdSchema, displayName: z.string(), ready: z.boolean(), hasDeck: z.boolean(), face: FaceSchema.nullable(), connected: z.boolean(), awaySince: z.int().nullable().optional() });
export type SeatView = z.infer<typeof SeatViewSchema>;

/** A spectator as the players see it: the name and the public id the Remove button names. The room sends the list to the seats only. */
export const WatcherSchema = z.strictObject({ publicId: PublicIdSchema, displayName: z.string() });
export type Watcher = z.infer<typeof WatcherSchema>;

export const RepairStageSchema = z.enum(["replay", "state", "check"]);
export type RepairStage = z.infer<typeof RepairStageSchema>;

/** The room's whole picture, sent in `joined` and again in `room` whenever a part of it changes. */
export const RoomViewSchema = z.strictObject({
  code: RoomCodeSchema,
  phase: z.enum(["lobby", "playing", "over"]),
  scenarioId: ScenarioIdSchema,
  difficulty: DifficultySchema,
  isPublic: z.boolean(),
  /** True when the host chose Announce on Discord for this public table; absent otherwise. */
  announce: z.boolean().optional(),
  options: OptionsSchema,
  seats: z.array(SeatViewSchema).min(1).max(2),
  spectators: z.int().min(0),
  /** The spectators by name, for the seats; a spectator's own view holds none. Absent in a picture of a room that sends none. */
  watchers: z.array(WatcherSchema).max(MAX_SPECTATORS).optional(),
  stamp: StampSchema,
  /** The last log number. */
  last: z.int().min(0),
  stopped: StopReasonSchema.nullable(),
  repair: z.strictObject({ n: z.int().min(1), stage: RepairStageSchema }).nullable(),
  proposal: z.strictObject({ n: z.int().min(1), seat: SeatSchema, what: ProposalWhatSchema }).nullable(),
  /** The code of the waiting room a seat opened for a new game with the same players, once one did (the `again` message). */
  next: RoomCodeSchema.optional(),
  /** The time the room deals at (its clock, in milliseconds), set while both seats are ready and cleared when one stops it; absent otherwise. A device counts the seconds from the moment it first sees the value (rooms/count.ts). */
  dealAt: z.int().min(0).optional(),
  /** The seat that was given up to the other player (`giveSeat`), once one was. The room takes no entry while it is set. */
  given: SeatSchema.optional(),
  /** What the table says without typing (`phrases.ts`): present only in a picture for a client that asked with `phrases=1`, and then always, so its presence says the room reads phrases. `reads` and `free` are by seat: whether the seat's app reads phrases (a seat with an older app does not), and whether the seat turned Free text on. */
  talk: z.strictObject({ reads: z.array(z.boolean()).max(2), free: z.array(z.boolean()).max(2) }).optional(),
  /** What the table says after the game (`after.ts`): present only in a picture for a client that asked with `phrases=1`, and then always, so its presence says the room reads `pick` and `thank`. `pick` is the choice of the seat that opened the next table. `thanks` is by the seat that gave it (null: none); a seat reads its own and the other's unless it hides the other, a spectator reads none. */
  after: z.strictObject({ pick: NextPickSchema.optional(), thanks: z.array(ThanksSchema.nullable()).max(2) }).optional(),
  /** True in a picture for a client that asked with `results=1`, and then always: its presence says the room reads `result`. Absent for any other client. */
  results: z.literal(true).optional(),
  /** By seat, whether the seat's app reads a deck's `masterBurglar` (`burglar=1`): present only in a picture for a client that asked with `burglar=1`. A client sends the field only while both seats are seated and read it. */
  burglar: z.array(z.boolean()).max(2).optional(),
  /** By seat, whether the seat's app reads a deck's `mirrorLog` (`mirror=1`): present only in a picture for a client that asked with `mirror=1`. A client sends the field only while both seats are seated and read it. */
  mirror: z.array(z.boolean()).max(2).optional(),
  /** The resources each hero starts with at a house rule table: present only in a picture for a client that asked with `resources=1`, and only for a table that is not as printed. The room refuses a client that did not ask at such a table. */
  startingResources: StartingResourcesSchema.optional(),
});
export type RoomView = z.infer<typeof RoomViewSchema>;

/** The decks and the seed the room dealt, by seat. */
export const DealSchema = z.strictObject({ decks: z.tuple([JsonSchema, JsonSchema]), seed: z.int().min(0).max(0xffffffff) });
export type Deal = z.infer<typeof DealSchema>;

/** The game's current start when a repair took a state copy: the state after number `n`, and the log goes on after it. */
export const BaseSchema = z.strictObject({ n: z.int().min(0), state: JsonSchema });
export type Base = z.infer<typeof BaseSchema>;

export const ServerMessageSchema = z.discriminatedUnion("type", [
  /** A message was refused (and dropped), or the room is about to close the socket. `update` is set for `protocol`: which side must update. */
  z.strictObject({ type: z.literal("refused"), reason: RefusalSchema, id: MessageIdSchema.optional(), update: z.enum(["app", "room"]).optional() }),
  /** The ticket was good and the socket has its place. `you` names it. */
  z.strictObject({
    type: z.literal("joined"),
    you: z.discriminatedUnion("role", [z.strictObject({ role: z.literal("seat"), seat: SeatSchema, publicId: PublicIdSchema, chat: ChatStateSchema.optional() }), z.strictObject({ role: z.literal("spectator"), publicId: PublicIdSchema })]),
    room: RoomViewSchema,
    deal: DealSchema.nullable(),
  }),
  z.strictObject({ type: z.literal("room"), room: RoomViewSchema }),
  /** The decks and the seed, to every connection, when the host deals. */
  z.strictObject({ type: z.literal("dealt"), deal: DealSchema }),
  /** A new entry, in number order, to every connection that has resumed. The sender receives its own entry as the answer; an id the log held answers with the entry again. */
  z.strictObject({ type: z.literal("entry"), entry: EntrySchema }),
  /** A page of a resume: the entries from `from` on, at most `PAGE_ENTRIES`; `base` goes with the first page when the client lacks the game's current start; `last` is true on the final page. */
  z.strictObject({ type: z.literal("entries"), from: z.int().min(1), entries: z.array(EntrySchema), base: BaseSchema.optional(), last: z.boolean() }),
  /** The client holds what the room does not: go back to number `to` (replay to it) and resume again from there. */
  z.strictObject({ type: z.literal("rewind"), to: z.int().min(0) }),
  /** Two equal digests: the entry's check. */
  z.strictObject({ type: z.literal("checked"), n: z.int().min(1), check: z.int().min(0).max(0xffffffff) }),
  /** Two refusals: the number is void and a replay leaves it out. */
  z.strictObject({ type: z.literal("void"), n: z.int().min(1) }),
  /** A repair step. `replay`: replay the log, send `repairDigest` for `n`. `state`: the host sends `stateCopy`; the guest waits. `check`: see `rebase`. `done`: the table goes on. */
  z.strictObject({ type: z.literal("repair"), n: z.int().min(1), stage: z.enum(["replay", "state", "done"]), how: z.enum(["replay", "state"]).optional() }),
  /** The host's state after `n` is the game's new start: the guest checks it (`checkState`) and answers `stateCheck`; everyone else takes it. */
  z.strictObject({ type: z.literal("rebase"), base: BaseSchema }),
  /** The table is stopped for both: no intent is accepted. */
  z.strictObject({ type: z.literal("stopped"), reason: StopReasonSchema }),
  z.strictObject({ type: z.literal("presence"), seats: z.array(z.strictObject({ seat: SeatSchema, connected: z.boolean() })), spectators: z.int().min(0) }),
  /** A live signal of another connection, as it was sent. */
  z.strictObject({ type: z.literal("signal"), from: SeatSchema, n: z.int().min(0), data: SignalDataSchema }),
  /** Both seats replayed the log on this newer stamp with every check matching: it is the room's stamp now. */
  z.strictObject({ type: z.literal("stamp"), stamp: StampSchema }),
  /** A line of chat, to both seats (the sender gets its own back, with its id). A seat that hides the sender's chat gets nothing and is not told. */
  z.strictObject({ type: z.literal("chat"), message: ChatEntrySchema }),
  /** The table's recent chat, to a seat that joined or came back: at most `CHAT_BUFFER` lines, the other seat's hidden for a seat that hides it. */
  z.strictObject({ type: z.literal("chatLog"), messages: z.array(ChatEntrySchema).max(CHAT_BUFFER) }),
  /** The chat state of the seat: its rules accepted, and its ban (a refused line names the ban here). */
  z.strictObject({ type: z.literal("chatState"), chat: ChatStateSchema }),
  /** The room took the sender's report of the other seat. */
  z.strictObject({ type: z.literal("chatReported") }),
  /** The room took the sender's fault report (a repeat of one it holds is answered the same, and passed on once). */
  z.strictObject({ type: z.literal("reported") }),
]);
export type ServerMessage = z.infer<typeof ServerMessageSchema>;
