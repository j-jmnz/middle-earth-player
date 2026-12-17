// The room Worker's RPC surface (docs/architecture.md, Room server, The Worker): the account server's service binding calls it when an account signs out or is banned, and the sockets of that account in the
// room close. Nothing else calls it, and the Worker's HTTP routes stay for the app. It names no account id: the public id is the account's name here.
import { WorkerEntrypoint } from "cloudflare:workers";

import { PublicIdSchema, RoomCodeSchema } from "../src/campaign/online/protocol/index.ts";
import type { Env } from "./env.ts";

export class RoomHost extends WorkerEntrypoint<Env> {
  /** Closes the sockets of the player `publicId` in the room `code`, with the reason (`signed_out` or `banned`), and says how many it closed. A code or an id of another shape closes nothing and creates no room. */
  async closeAccount(code: string, publicId: string, reason: "signed_out" | "banned"): Promise<{ closed: number }> {
    if (!RoomCodeSchema.safeParse(code).success || !PublicIdSchema.safeParse(publicId).success || (reason !== "signed_out" && reason !== "banned")) return { closed: 0 };
    return this.env.ROOM.get(this.env.ROOM.idFromName(code)).account(publicId, reason);
  }
}
