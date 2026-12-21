// The Durable Object of one room (docs/architecture.md, Room server, The shell): a thin shell around the pure `step`. It loads the state from SQLite when it wakes, feeds `step` the input and the time, writes the
// store effects first and then does the rest: sends, closes, attachments, the alarm, and the calls to the account server, whose answers come back as inputs. It reads no message and decides no rule. The
// WebSocket Hibernation API holds the sockets: the object sleeps between messages, and what it needs after a sleep is in storage and in each socket's attachment.
import { DurableObject } from "cloudflare:workers";

import { PING_TEXT, PONG_TEXT, CLOSE_CODES } from "../src/campaign/online/protocol/index.ts";
import { count } from "./counts.ts";
import type { Env, RoomSocket } from "./env.ts";
import { applyOps, createSchema, loadStored } from "./storage.ts";
import { EMPTY_ROOM, step } from "./step.ts";
import type { Connection, Effect, RoomInput, RoomState } from "./types.ts";

/** A socket's attachment: its id in the room's inputs and its connection (a seat and a public id once its ticket was answered). Far under the 16,384 bytes an attachment holds. */
interface Attachment {
  id: string;
  connection: Connection;
}

const isAttachment = (value: unknown): value is Attachment => typeof value === "object" && value !== null && "id" in value && "connection" in value;

export class RoomObject extends DurableObject<Env> {
  private room: RoomState = EMPTY_ROOM;
  private readonly sockets = new Map<string, RoomSocket>();

  constructor(ctx: import("./env.ts").ObjectState, env: Env) {
    super(ctx, env);
    void ctx.blockConcurrencyWhile(async () => {
      createSchema(ctx.storage.sql);
      ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING_TEXT, PONG_TEXT));
      const connections: Record<string, Connection> = {};
      for (const socket of ctx.getWebSockets()) {
        const attachment = socket.deserializeAttachment();
        if (!isAttachment(attachment)) continue;
        this.sockets.set(attachment.id, socket);
        connections[attachment.id] = attachment.connection;
      }
      this.room = { ...EMPTY_ROOM, ...loadStored(ctx.storage.sql), connections, alarmAt: await ctx.storage.getAlarm() };
    });
  }

  /** The Worker forwards an upgrade request with the room's code (and the seed, on a request that opens a room) in headers it set itself: a client's own headers of those names never reach here. */
  fetch(request: Request): Response {
    const url = new URL(request.url);
    const code = request.headers.get("x-room-code");
    const ticket = url.searchParams.get("ticket");
    if (request.headers.get("upgrade") !== "websocket" || code === null || ticket === null) return new Response(null, { status: 426 });
    const seed = request.headers.get("x-room-seed");
    const pair = new WebSocketPair();
    const id = crypto.randomUUID();
    this.ctx.acceptWebSocket(pair[1]);
    this.sockets.set(id, pair[1]);
    this.run({ type: "connect", socket: id, ticket, code, seed: seed === null ? null : Number(seed), counts: request.headers.get("x-room-counts") === "1", phrases: request.headers.get("x-room-phrases") === "1", results: request.headers.get("x-room-results") === "1", burglar: request.headers.get("x-room-burglar") === "1", mirror: request.headers.get("x-room-mirror") === "1", resources: request.headers.get("x-room-resources") === "1" });
    return new Response(null, { status: 101, webSocket: pair[0] } as ResponseInit);
  }

  webSocketMessage(socket: RoomSocket, message: string | ArrayBuffer): void {
    const id = this.idOf(socket);
    if (id === null) return;
    if (typeof message !== "string") socket.close(1003, "text only");
    else this.run({ type: "message", socket: id, text: message });
  }

  webSocketClose(socket: RoomSocket): void {
    const id = this.idOf(socket);
    if (id !== null) this.run({ type: "closed", socket: id });
  }

  webSocketError(socket: RoomSocket): void {
    this.webSocketClose(socket);
  }

  alarm(): void {
    this.run({ type: "alarm" });
  }

  /** The account server tells the room that an account signed out or is banned (the `RoomHost` entrypoint calls this): its sockets close. */
  account(publicId: string, reason: "signed_out" | "banned"): { closed: number } {
    const before = Object.keys(this.room.connections).length;
    this.run({ type: "account", publicId, reason });
    return { closed: before - Object.keys(this.room.connections).length };
  }

  private idOf(socket: RoomSocket): string | null {
    const attachment = socket.deserializeAttachment();
    return isAttachment(attachment) ? attachment.id : null;
  }

  /** One input: the step runs without a pause, so a message that arrives while an account-server call waits sees the state this left. */
  private run(input: RoomInput): void {
    const out = step(this.room, input, Date.now());
    this.room = out.room;
    for (const effect of out.effects) this.apply(effect);
  }

  private apply(effect: Effect): void {
    switch (effect.type) {
      case "store":
        this.ctx.storage.transactionSync(() => applyOps(this.ctx.storage.sql, effect.ops));
        return;
      case "send": {
        const text = JSON.stringify(effect.message);
        for (const id of effect.to) this.sockets.get(id)?.send(text);
        return;
      }
      case "close":
        this.sockets.get(effect.socket)?.close(CLOSE_CODES[effect.reason], effect.reason);
        this.sockets.delete(effect.socket);
        return;
      case "attach":
        this.sockets.get(effect.socket)?.serializeAttachment({ id: effect.socket, connection: effect.attachment } satisfies Attachment);
        return;
      case "alarm":
        void (effect.at === null ? this.ctx.storage.deleteAlarm() : this.ctx.storage.setAlarm(effect.at));
        return;
      case "redeem":
        void this.env.DESK.redeemTicket(effect.ticket).then(
          (answer) => this.run({ type: "ticket", socket: effect.socket, answer }),
          () => this.run({ type: "ticket", socket: effect.socket, answer: { ok: false, reason: "invalid" } }),
        );
        return;
      case "writeRow":
        void this.env.DESK.writeRoom(effect.row).then(
          (outcome) => effect.reply && this.run({ type: "rowAnswer", code: effect.row.code, outcome }),
          () => effect.reply && this.run({ type: "rowAnswer", code: effect.row.code, outcome: { ok: false, reason: "bad_row" } }),
        );
        return;
      case "deleteRow":
        void this.env.DESK.deleteRoom(effect.code).catch(() => undefined);
        return;
      case "wrongCode":
        void this.env.DESK.recordWrongCode(effect.publicId).catch(() => undefined);
        return;
      case "report":
        void this.env.DESK.reportFault(effect.publicId, effect.report).catch(() => undefined);
        return;
      case "chatAccept":
        void this.env.DESK.acceptChatRules(effect.publicId).catch(() => undefined);
        return;
      case "chatCheck":
        void this.env.DESK.chatStatus(effect.publicId).then(
          (status) => this.run({ type: "chatBan", publicId: effect.publicId, ban: status.ban }),
          () => undefined,
        );
        return;
      case "chatReport":
        void this.env.DESK.reportChat(effect.report).catch(() => undefined);
        return;
      case "count":
        count(this.env.ANALYTICS, effect.metric);
        return;
      case "end":
        void this.env.STATS?.recordOnline(effect.end).catch(() => undefined);
        return;
    }
  }
}
