// The room's state, inputs and effects (docs/architecture.md, Room server, The pure room). `step` (step.ts) takes a state and an input and returns a new state and a list of effects; the Durable Object
// (shell.ts) applies them. Nothing here is changed after it is built: a step makes new objects, as the engine's reducer does.
import type { BanNotice, Base, GameResult, NextPick, Thanks, ChatEntry, ChatReport, CloseReason, Deal, Entry, Face, FaultReportMessage, Json, OpenSpec, Options, ProposalWhat, Seat, ServerMessage, Stamp, StopReason } from "../src/campaign/online/protocol/index.ts";

/** One digest a seat reported for a number. */
export type Digest = { online: string; table: number } | { refused: true };
export type SeatDigests = Readonly<Partial<Record<Seat, Digest>>>;

/** A seat of the seat list, which is the truth about who sits where (a socket's attachment only repeats it). */
export interface SeatRecord {
  publicId: string;
  displayName: string;
  ready: boolean;
  /** What this seat shows of its deck before the deal (heroes, starting threat, cards only one player may hold), or null before it sent a deck. */
  face: Face | null;
  /** The game's `world` hash this seat sent with its first digest. */
  world: string | null;
  /** The newer stamp this seat replayed the log on with every check matching. */
  report: Stamp | null;
  /** When this seat's last connection ended in a game in play, or null while it is connected. Absent in a record stored before seats could be taken. */
  awaySince?: number | null;
  /** This seat's chat (rooms/chat.ts): its rules accepted, its ban, whether it hides the other seat's lines, and when the account server last confirmed the ban. Absent in a record stored before chat. */
  chat?: SeatChat;
  /** Whether this seat's last connection read the fixed phrases (`phrases=1`). Absent for a seat that never connected with it: an older app. */
  phrases?: boolean;
  /** Whether this seat's last connection reads a deck's `masterBurglar` (`burglar=1`). Absent for a seat that never connected with it: an older app. */
  burglar?: boolean;
  /** Whether this seat's last connection reads a deck's `mirrorLog` (`mirror=1`). Absent for a seat that never connected with it: an older app. */
  mirror?: boolean;
  /** Whether this seat turned Free text at this table on (`freeText`). A public table's field opens when both seats are on; a seat that does not read phrases cannot turn it on and counts as on (rooms/chat.ts, `freeAllowed`). */
  free?: boolean;
}

export interface SeatChat {
  accepted: boolean;
  ban: BanNotice | null;
  hides: boolean;
  checkedAt: number;
}

export type RepairStage = "replay" | "state" | "check";
/** A difference being repaired: the number in dispute and how far the repair went. */
export interface Repair {
  n: number;
  stage: RepairStage;
  /** The digests of `n` after each seat replayed the log (stage `replay`). */
  digests: SeatDigests;
}

export interface Proposal {
  n: number;
  seat: Seat;
  what: ProposalWhat;
}

/** What survives a sleep apart from the log, the decks, the digests and the state copy: one small JSON value in storage. */
export interface Head {
  code: string;
  seed: number;
  scenarioId: string;
  difficulty: string | null;
  /** The resources each hero starts with at a house rule table (`OpenSpec.startingResources`); absent for a table as printed, and in a head stored before the setting. */
  startingResources?: number;
  isPublic: boolean;
  /** Whether the bot posts the table in the project's Discord channel while it waits for a player (a head stored before the post has none: off). */
  announce?: boolean;
  options: Options;
  /** `opening` is in memory only: the room's row is not written yet. */
  phase: "opening" | "lobby" | "playing" | "over";
  /** The host first. */
  seats: readonly SeatRecord[];
  stamp: Stamp;
  proposal: Proposal | null;
  repair: Repair | null;
  /** Whether a state copy was taken in this game: the second one stops the table. */
  copyUsed: boolean;
  stopped: StopReason | null;
  /** The time of the last move, written at most once an hour (TOUCH_GRANULARITY_MS). */
  lastMove: number;
  /** When the host's last connection ended in the waiting room. */
  hostAwaySince: number | null;
  /** The faults a seat has reported (`seat:kind:n`), so each is sent once (rooms/reports.ts). Absent in a head stored before reports. */
  reported?: readonly string[];
  /** The code of the waiting room a seat opened for a new game with the same players (the `again` message). */
  next?: string;
  /** What the seat that opened the new waiting room chose for it (the `again` message with a pick): kept with `next` for the other seat to read. Absent when the seat sent none (an older app). */
  pick?: NextPick;
  /** The thanks each seat gave the other after the game, by the giving seat (the `thank` message; rooms/thanks.ts). Stored with the room and deleted with it; absent until one is given. */
  thanks?: readonly [Thanks | null, Thanks | null];
  /** When the room deals, while both seats are ready (rooms/count.ts). Absent when no count runs, and in a head stored before the count. */
  dealAt?: number | null;
  /** The seat that was given up to the other player (rooms/seats.ts). While it is set the room takes no entry, and the giver cannot connect again. */
  given?: Seat;
  /** The seats that went on alone from a stopped table, each from its own device (rooms/seats.ts). When both did, the room closes. */
  alone?: readonly Seat[];
  /** The public ids of spectators a seat removed: they cannot watch this room again (rooms/spectators.ts). At most `MAX_UNWATCHED`. */
  unwatched?: readonly string[];
  /** The id of the last chat line (rooms/chat.ts): ids count up and never repeat in a table. */
  chatSeq?: number;
  /** When the room dealt (rooms/count.ts), for the play time of the game's end (rooms/ends.ts). Absent before the deal, and in a head stored before the ends were counted. */
  dealtAt?: number;
  /** How the game ended on the first seat that said so (the `result` message), dropped when the end is told (rooms/ends.ts, `tell`). */
  result?: GameResult;
  /** The game's end went to the stats server (rooms/ends.ts): a room tells one end, the first. */
  told?: true;
}

/** A connection (a socket). It is also the socket's attachment: it survives a sleep, and holds no more than a seat and a public id once the ticket was answered. */
export type Connection =
  | { stage: "new"; ticket: string; code: string; seed: number | null; since: number; counts?: boolean; phrases?: boolean; results?: boolean; burglar?: boolean; mirror?: boolean; resources?: boolean }
  | { stage: "asked"; code: string; seed: number | null; open: OpenSpec | null; since: number; counts?: boolean; phrases?: boolean; results?: boolean; burglar?: boolean; mirror?: boolean; resources?: boolean }
  | { stage: "live"; publicId: string; seat: Seat | null; synced: boolean; /** The client reads `RoomView.dealAt` (it asked with `counts=1`); an older client gets a picture without it. */ counts?: boolean; /** The client reads the fixed phrases and `RoomView.talk` (it asked with `phrases=1`); an older client is sent none of them. */ phrases?: boolean; /** The client tells the room how its game ended (it asked with `results=1`, and reads `RoomView.results`); an older client gets a picture without it. */ results?: boolean; /** The client reads a deck's `masterBurglar` (it asked with `burglar=1`, and reads `RoomView.burglar`); an older client gets a picture without it. */ burglar?: boolean; /** The client reads a deck's `mirrorLog` (it asked with `mirror=1`, and reads `RoomView.mirror`); an older client gets a picture without it. */ mirror?: boolean; /** The client reads `RoomView.startingResources` (it asked with `resources=1`); a room at a house rule table refuses a client that did not ask. */ resources?: boolean; /** A spectator's display name, for the list the seats read; a seat's is in the seat list. */ name?: string };
export type LiveConnection = Extract<Connection, { stage: "live" }>;

/** The messages of one kind that one socket sent in the current window. */
export interface Window {
  start: number;
  count: number;
}
export type Windows = Readonly<Record<string, Window>>;

export interface RoomState {
  /** Null until a room is opened (and again after it was deleted). */
  head: Head | null;
  /** The decks by seat as JSON, null until the seat sent one. Stored in a table of their own. */
  decks: readonly [Json | null, Json | null];
  /** The table's recent chat lines, the newest `CHAT_BUFFER` (rooms/chat.ts). Stored in a table of its own, and deleted with the room. */
  chat: readonly ChatEntry[];
  /** Numbers are dense from 1: the entry with number n is `log[n - 1]`. */
  log: readonly Entry[];
  /** The game's current start when a repair took a state copy. */
  base: Base | null;
  /** Digests that wait for the other seat, by number. */
  pending: Readonly<Record<number, SeatDigests>>;
  connections: Readonly<Record<string, Connection>>;
  /** Rate windows by socket and kind. Not stored: a sleeping object received nothing, and a socket that keeps sending keeps it awake. */
  rates: Readonly<Record<string, Windows>>;
  /** The alarm the object has set, as the shell reports it after a sleep. */
  alarmAt: number | null;
}

/** The account server's answer to a ticket (accounts/room-desk.ts, `Redeemed`; scripts/rooms/contract.test.ts holds them equal). */
export interface RedeemedChat {
  accepted: boolean;
  ban: BanNotice | null;
  /** The public ids of the players this account blocked (accounts/store-blocks.ts), so the room stops passing their lines. */
  blocked: string[];
}
export type Redeemed = { ok: true; publicId: string; displayName: string; purpose: "open" | "join" | "watch"; room: string | null; chat: RedeemedChat } | { ok: false; reason: "invalid" };
/** The account server's answer to a row write (accounts/store-rooms.ts, `WriteOutcome`). */
export type WriteOutcome = { ok: true } | { ok: false; reason: "bad_row" | "unknown_player" | "too_many_rooms" | "host_changed" };

/** The account server's answer to a fault report (accounts/room-desk.ts, `ReportOutcome`). The room does nothing with it. */
export type ReportOutcome = { ok: true } | { ok: false; reason: "unknown_player" | "rate_limited" | "not_configured" | "too_big" | "unavailable" };

export type RoomInput =
  /** A socket was accepted. The Worker checked the `Origin`. `seed` is set only on a request that opens a room. */
  | { type: "connect"; socket: string; ticket: string; code: string; seed: number | null; /** The client asked with `counts=1` (it reads `RoomView.dealAt`). */ counts?: boolean; /** The client asked with `phrases=1` (it reads the fixed phrases and `RoomView.talk`). */ phrases?: boolean; /** The client asked with `results=1` (it sends `result`, rooms/ends.ts). */ results?: boolean; /** The client asked with `burglar=1` (it reads a deck's `masterBurglar`). */ burglar?: boolean; /** The client asked with `mirror=1` (it reads a deck's `mirrorLog`). */ mirror?: boolean; /** The client asked with `resources=1` (it reads `RoomView.startingResources`). */ resources?: boolean }
  /** A text message of a socket, unread. */
  | { type: "message"; socket: string; text: string }
  /** The account server's answer to the ticket of `socket`. */
  | { type: "ticket"; socket: string; answer: Redeemed }
  /** The account server's answer to the write of a room's first row. */
  | { type: "rowAnswer"; code: string; outcome: WriteOutcome }
  | { type: "closed"; socket: string }
  | { type: "alarm" }
  /** The account server says an account signed out or is banned. */
  | { type: "account"; publicId: string; reason: "signed_out" | "banned" }
  /** The account server's answer to a check of a seat's ban (`chatCheck`): the ban that runs, or null. A ban from online play closes the seat's sockets. */
  | { type: "chatBan"; publicId: string; ban: BanNotice | null };

/** The room's row on the account server (accounts/store-rooms.ts, `RoomWrite`). */
export interface RoomRow {
  code: string;
  state: "open" | "full" | "playing" | "closed";
  seats: string[];
  isPublic: boolean;
  scenarioId: string;
  difficulty: string | null;
  /** The resources each hero starts with at a house rule table; absent for a table as printed (the row then holds the same bytes as before the setting). */
  startingResources?: number;
  hostConnected: boolean;
  /** The host's heroes (card codes) and starting threat as the host's deck face says: what a row of the public list shows. Empty and null before the host sent a deck. */
  heroes: string[];
  threat: number | null;
  options: Options;
  /** The engine version of the room's stamp: a player on an older app sees Update to join. */
  engine: number;
  announce: boolean;
}

/** What the room counts in Workers Analytics Engine: a number with no id. */
export type Metric = "opened" | "difference" | "void" | "refused" | "repair";

/** One change of storage. The shell applies the ops of one effect in one transaction. */
export type StoreOp =
  | { op: "head"; head: Head }
  | { op: "deck"; seat: Seat; deck: Json | null }
  | { op: "append"; entry: Entry }
  | { op: "check"; n: number; check: number }
  | { op: "void"; n: number }
  | { op: "digest"; n: number; seat: Seat; digest: Digest }
  | { op: "dropDigest"; n: number }
  | { op: "dropDigests"; through: number }
  | { op: "base"; base: Base }
  /** One chat line; the table keeps the newest `CHAT_BUFFER`. */
  | { op: "chat"; message: ChatEntry }
  | { op: "wipe" };

export type Effect =
  /** Always first in the list: the shell stores before it sends. */
  | { type: "store"; ops: StoreOp[] }
  | { type: "send"; to: string[]; message: ServerMessage }
  | { type: "close"; socket: string; reason: CloseReason }
  | { type: "attach"; socket: string; attachment: Connection }
  | { type: "alarm"; at: number | null }
  | { type: "redeem"; socket: string; ticket: string }
  /** `reply` asks the shell to feed the answer back as a `rowAnswer` input. */
  | { type: "writeRow"; row: RoomRow; reply: boolean }
  | { type: "deleteRow"; code: string }
  | { type: "wrongCode"; publicId: string }
  /** A seat's fault report, for the account server to post (accounts/room-desk.ts, `reportFault`). */
  | { type: "report"; publicId: string; report: FaultReportMessage }
  /** A seat accepted the chat rules: the account server keeps the time. */
  | { type: "chatAccept"; publicId: string }
  /** Asks the account server whether a seat's ban still runs; the answer comes back as a `chatBan` input. */
  | { type: "chatCheck"; publicId: string }
  /** A seat's report of the other seat, read from the room's own buffer, for the account server to store and post (accounts/room-desk.ts, `reportChat`). */
  | { type: "chatReport"; report: ChatReportOut }
  | { type: "count"; metric: Metric }
  /** How a dealt game ended, for the stats server (rooms/ends.ts; stats/online.ts, `recordOnline`). */
  | { type: "end"; end: OnlineEnd };

/** The ways a dealt game ends, as the room sees them: a seat said it was won or lost, the players agreed to resign, the table stopped on a difference, a seat was given up and the other player took it or ended the game, or the room was deleted after its last move with none of these. */
export const END_KINDS = ["won", "lost", "resigned", "stopped", "taken", "ended", "abandoned"] as const;
export type EndKind = (typeof END_KINDS)[number];

/** One dealt game's end as the stats server keeps it: no room code, no account and no time of day. `minutes` is the time from the deal, rounded to five; `cause` and `rounds` come with a seat's result only. */
export interface OnlineEnd {
  day: string;
  scenarioId: string;
  difficulty: string | null;
  isPublic: boolean;
  end: EndKind;
  cause: string | null;
  rounds: number | null;
  minutes: number | null;
}

/** A chat report as the room hands it on: the room's own facts, never the reporter's client's. `messages` holds the picked lines and up to `REPORT_CONTEXT` lines before the first of them, oldest first. */
export interface ChatReportOut {
  room: string;
  reporter: { publicId: string; displayName: string };
  reported: { publicId: string; displayName: string };
  reason: ChatReport["reason"];
  note: string | null;
  messages: { id: number; seat: 0 | 1; name: string; at: number; text: string; picked: boolean }[];
}

export interface Result {
  room: RoomState;
  effects: Effect[];
}

export type { Base, Deal, Entry, Json, OpenSpec, Options, ProposalWhat, Seat, Stamp, StopReason };

export const EMPTY_ROOM: RoomState = { head: null, decks: [null, null], log: [], base: null, chat: [], pending: {}, connections: {}, rates: {}, alarmAt: null };
