// The values both directions of the protocol use (docs/architecture.md, Room server, Protocol). An intent, a deck and a state copy are opaque JSON: the room never reads them, it only measures their bytes.
import { z } from "zod";

import { MAX_DIGEST_ITEMS, MAX_LOG_ENTRIES } from "./limits.ts";

export const JsonSchema = z.json();
export type Json = z.infer<typeof JsonSchema>;

/** A seat: 0 is the host's, 1 the guest's. */
export const SeatSchema = z.union([z.literal(0), z.literal(1)]);
export type Seat = z.infer<typeof SeatSchema>;

/** A client's own id for a message the room stores, so a resend is answered and not stored twice. */
export const MessageIdSchema = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
/** A player's public id (accounts/store-profiles.ts): 128 random bits as base64url. */
export const PublicIdSchema = z.string().regex(/^[A-Za-z0-9_-]{22}$/);
/** A room code (accounts/room-code.ts): 128 random bits as base64url. */
export const RoomCodeSchema = z.string().regex(/^[A-Za-z0-9_-]{22}$/);
/** The same shapes `accounts/store-rooms.ts` accepts in a room's row. */
export const ScenarioIdSchema = z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/);
export const DifficultySchema = z.string().regex(/^[A-Za-z0-9 _-]{1,24}$/).nullable();

/** The resources each hero starts with at a house rule table (docs/brief.md, Core round): 1 to 3, never the number the difficulty prints (the app's own schema, `startingResourcesSchema` in `src/catalog/scenario-data.ts`, is 0 to 3 because it includes the printed number; `src/campaign/online/config.test.ts` compares the numbers `houseRuleAllowed` allows with the app's house rule). */
export const StartingResourcesSchema = z.int().min(1).max(3);

/** Whether `count` is a house rule number for `difficulty`: 2 or 3 on Easy (it prints 1), 1 to 3 on Normal (it prints 0), none on Nightmare or on a difficulty the room does not know. */
export function houseRuleAllowed(difficulty: string | null, count: number): boolean {
  if (difficulty === "Easy") return count === 2 || count === 3;
  return difficulty === "Normal" && count >= 1 && count <= 3;
}

/** The table options a host sets (docs/brief.md has the words). Each shows more when it is on. */
export const OptionsSchema = z.strictObject({ openHands: z.boolean(), spectators: z.boolean() });
export type Options = z.infer<typeof OptionsSchema>;
/** What a host sends when it opens: a client built before the options existed sends none, and a missing option is off, so its table shows hands closed and takes no spectator. */
export const OpenOptionsSchema = z.strictObject({ openHands: z.boolean().default(false), spectators: z.boolean().default(false) }).default({ openHands: false, spectators: false });
export const OptionNameSchema = z.enum(["openHands", "spectators"]);
export type OptionName = z.infer<typeof OptionNameSchema>;

/**
 * What a seat shows of its deck before the deal (docs/architecture.md, Room server, Seats): the heroes, their starting threat, the cards of the deck that only one player may hold and, at an Open hands table, the whole deck's cards. The room stores it and sends it to every connection, never
 * reads it, and a client reads the other seat's to check the two decks together. The deck itself stays with its seat until the deal.
 */
export const FaceSchema = z.strictObject({
  heroes: z.array(z.string().regex(/^[A-Za-z0-9_-]{1,24}$/)).min(1).max(4),
  threat: z.int().min(0).max(100),
  shared: z.array(z.string().regex(/^[A-Za-z0-9_-]{1,24}$/)).max(24),
  /** The deck's cards with their copies, as `[code, copies]`. A seat sends it only at a table with Open hands on, and the room keeps it only then (rooms/lobby.ts). */
  cards: z.array(z.tuple([z.string().regex(/^[A-Za-z0-9_-]{1,24}$/), z.int().min(1).max(60)])).max(120).optional(),
});
export type Face = z.infer<typeof FaceSchema>;

/** What a game replays on: the engine version, and the game's `world` hash (null until both clients sent it and the two agree). */
export const StampSchema = z.strictObject({ engine: z.int().min(0), world: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/).nullable() });
export type Stamp = z.infer<typeof StampSchema>;

/** What a client says when it opens a room; the room adds the seed and the code. */
export const OpenSpecSchema = z.strictObject({
  scenarioId: ScenarioIdSchema,
  difficulty: DifficultySchema,
  engineVersion: z.int().min(0),
  isPublic: z.boolean(),
  /** Whether the bot posts a public table in the project's Discord channel while it waits. A client built before the post sends none: off. */
  announce: z.boolean().default(false),
  options: OpenOptionsSchema,
  /** The resources each hero starts with, sent only for a house rule table (never the number the difficulty prints): the room refuses any other. A table as printed sends none. */
  startingResources: StartingResourcesSchema.optional(),
}).refine((spec) => spec.startingResources === undefined || houseRuleAllowed(spec.difficulty, spec.startingResources), { message: "startingResources is not a house rule number of the difficulty", path: ["startingResources"] });
export type OpenSpec = z.infer<typeof OpenSpecSchema>;

/** A proposal needs the other player's OK. */
export const ProposalWhatSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("option"), option: OptionNameSchema, value: z.boolean() }),
  z.strictObject({ kind: z.literal("resign") }),
]);
export type ProposalWhat = z.infer<typeof ProposalWhatSchema>;

/** One digest of a number: the online digest (16 hex digits) and `tableDigest` (a 32-bit number), or the word that the sender's engine refused the intent. */
export const DigestItemSchema = z.union([
  z.strictObject({ n: z.int().min(1), online: z.string().regex(/^[0-9a-f]{16}$/), table: z.int().min(0).max(0xffffffff) }),
  z.strictObject({ n: z.int().min(1), refused: z.literal(true) }),
]);
export type DigestItem = z.infer<typeof DigestItemSchema>;
export const DigestItemsSchema = z.array(DigestItemSchema).min(1).max(MAX_DIGEST_ITEMS);

/** The kinds of a stored entry. `n` is the entry's number: dense, from 1, never reused. */
const EntryBase = { n: z.int().min(1), seat: SeatSchema, id: MessageIdSchema, check: z.int().min(0).max(0xffffffff).optional(), void: z.literal(true).optional() };
export const EntrySchema = z.discriminatedUnion("kind", [
  z.strictObject({ ...EntryBase, kind: z.literal("intent"), intent: JsonSchema }),
  z.strictObject({ ...EntryBase, kind: z.literal("undo"), takes: z.int().min(1) }),
  z.strictObject({ ...EntryBase, kind: z.literal("proposal"), what: ProposalWhatSchema }),
  z.strictObject({ ...EntryBase, kind: z.literal("reply"), proposal: z.int().min(1), ok: z.boolean() }),
  z.strictObject({ ...EntryBase, kind: z.literal("option"), option: OptionNameSchema, value: z.boolean() }),
]);
export type Entry = z.infer<typeof EntrySchema>;

/**
 * What a player sends when a table has a difference, a void number or a stop (docs/architecture.md, Online session, Fault report): the scenario, both decks, the seed, the log, this client's digests, the faults and the two
 * stamps, and nothing else. No name, no account or public id, no room code and no chat. The schema is strict, so the room refuses a report that holds another field. A deck is opaque JSON, as in the `deck` message.
 */
export const FaultReportSchema = z.strictObject({
  version: z.literal(1),
  scenarioId: ScenarioIdSchema.nullable(),
  difficulty: DifficultySchema,
  /** The resources each hero started with, for a table that was not as printed: the game does not replay without it. */
  startingResources: StartingResourcesSchema.optional(),
  seed: z.int().min(0).max(0xffffffff),
  decks: z.tuple([JsonSchema, JsonSchema]),
  /** The number the log's start is after: 0 for the deal. */
  startN: z.int().min(0),
  entries: z.array(EntrySchema).max(MAX_LOG_ENTRIES),
  digests: z.array(DigestItemSchema).max(MAX_LOG_ENTRIES),
  faults: z
    .array(z.strictObject({ kind: z.enum(["difference", "void", "stopped", "check", "open", "unread"]), n: z.int().min(0).nullable(), reason: z.string().max(64).optional() }))
    .min(1)
    .max(64),
  stamp: StampSchema,
  roomStamp: StampSchema.nullable(),
});
export type FaultReportMessage = z.infer<typeof FaultReportSchema>;
