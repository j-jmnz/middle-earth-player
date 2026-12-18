// The Worker's bindings and the part of the runtime the shell uses (docs/architecture.md, Room server, The shell). The types are written here because no Workers types package is a dependency; the tests in
// workerd run the real runtime, and the Node tests give the storage a `node:sqlite` stand-in.
import type { BanNotice } from "../src/campaign/online/protocol/index.ts";
import type { ChatReportOut, OnlineEnd, ReportOutcome, Redeemed, RoomRow, WriteOutcome } from "./types.ts";

/** The account server's RPC entrypoint (accounts/room-desk.ts, `RoomDesk`), bound by name in wrangler.toml. scripts/rooms/contract.test.ts holds the shapes equal. */
export interface RoomDeskService {
  redeemTicket(ticket: string): Promise<Redeemed>;
  writeRoom(row: RoomRow): Promise<WriteOutcome>;
  deleteRoom(code: string): Promise<{ deleted: boolean }>;
  recordWrongCode(publicId: string): Promise<{ ok: boolean; limited: boolean }>;
  reportFault(publicId: string, report: unknown): Promise<ReportOutcome>;
  /** Keeps the time a player accepted the chat rules. */
  acceptChatRules(publicId: string): Promise<{ ok: boolean }>;
  /** The ban of the player that runs now (the one that ends last), or null. */
  chatStatus(publicId: string): Promise<{ ban: BanNotice | null }>;
  /** Stores a chat report of the other seat and posts it to the moderators. The room reads its lines from its own buffer. */
  reportChat(report: ChatReportOut): Promise<ChatReportOutcome>;
}

export type ChatReportOutcome = { ok: true } | { ok: false; reason: "unknown_player" | "rate_limited" | "too_big" };

/** The stats server's RPC entrypoint (stats/ingest.ts, `Ingest`), bound by name in wrangler.toml. scripts/rooms/contract.test.ts holds the shapes equal. */
export interface StatsService {
  /** Keeps one dealt game's end (rooms/ends.ts). */
  recordOnline(end: OnlineEnd): Promise<{ stored: boolean }>;
}

export interface AnalyticsDataset {
  writeDataPoint(point: { blobs?: string[]; doubles?: number[]; indexes?: string[] }): void;
}

/** One row of a SQLite query. */
export type SqlRow = Record<string, string | number | null>;
export interface SqlStorage {
  exec(query: string, ...bindings: (string | number | null)[]): { toArray(): SqlRow[] };
}

export interface RoomSocket {
  send(text: string): void;
  close(code?: number, reason?: string): void;
  serializeAttachment(value: unknown): void;
  deserializeAttachment(): unknown;
}

export interface ObjectState {
  storage: {
    sql: SqlStorage;
    transactionSync<T>(work: () => T): T;
    getAlarm(): Promise<number | null>;
    setAlarm(at: number): Promise<void>;
    deleteAlarm(): Promise<void>;
  };
  acceptWebSocket(socket: RoomSocket): void;
  getWebSockets(): RoomSocket[];
  setWebSocketAutoResponse(pair: unknown): void;
  blockConcurrencyWhile<T>(work: () => Promise<T>): Promise<T>;
}

export interface ObjectStub {
  fetch(request: Request): Promise<Response>;
  account(publicId: string, reason: "signed_out" | "banned"): Promise<{ closed: number }>;
}
export interface ObjectNamespace {
  idFromName(name: string): unknown;
  get(id: unknown): ObjectStub;
}

export interface Env {
  ROOM: ObjectNamespace;
  DESK: RoomDeskService;
  /** Absent in local tests; the room then counts nothing. */
  ANALYTICS?: AnalyticsDataset;
  /** Absent in local tests; the room then tells no game's end. */
  STATS?: StatsService;
  /** The browser origins of the app, comma separated. A request with no `Origin`, or with the Worker's own (a phone app), is allowed. */
  ALLOWED_ORIGINS: string;
}
