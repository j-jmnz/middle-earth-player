// The room server's Worker (docs/architecture.md, Room server, The Worker): the one HTTP route of the room, an upgrade to a WebSocket. `GET /open` makes a room code and a seed from the runtime's random
// numbers and sends the request to a new room; `GET /room/<code>` sends it to that room. Both carry the player's ticket in the query (a browser cannot set a header on a WebSocket) and, from a browser, an
// `Origin` that must be one of the app's (a phone app sends the Worker's own, or none). The room's object checks the ticket with the account server; this Worker checks nothing about the player.
import { RoomCodeSchema } from "../src/campaign/online/protocol/index.ts";
import type { Env } from "./env.ts";
import { newRoomCode, newSeed } from "./ids.ts";
import { originAllowed } from "./origins.ts";

export { RoomObject } from "./shell.ts";
export { RoomHost } from "./rpc.ts";

const MAX_TICKET_CHARS = 200;
const refuse = (status: number): Response => new Response(null, { status });

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method !== "GET") return refuse(405);
    if (request.headers.get("upgrade") !== "websocket") return refuse(426);
    const url = new URL(request.url);
    // A phone app sends this Worker's own origin (rooms/origins.ts); the scheme is https whatever the request's was, as React Native writes it for a wss address.
    if (!originAllowed(request.headers.get("origin"), env.ALLOWED_ORIGINS, `https://${url.host}`)) return refuse(403);
    const ticket = url.searchParams.get("ticket");
    if (ticket === null || ticket === "" || ticket.length > MAX_TICKET_CHARS) return refuse(400);
    const opening = url.pathname === "/open";
    const joined = /^\/room\/([^/]+)$/.exec(url.pathname)?.[1];
    const code = opening ? newRoomCode() : joined;
    if (code === undefined || !RoomCodeSchema.safeParse(code).success) return refuse(404);
    // Fresh headers: the object trusts the code and the seed, so nothing a client sent is passed on.
    const headers = new Headers({ upgrade: "websocket", "x-room-code": code });
    if (opening) headers.set("x-room-seed", String(newSeed()));
    // A client that reads the count asks with `counts=1`; an older one does not, and gets a picture without `dealAt` (rooms/audience.ts).
    if (url.searchParams.get("counts") === "1") headers.set("x-room-counts", "1");
    // A client that reads the fixed phrases asks with `phrases=1`; an older one is sent no phrase, no `RoomView.talk` and no phrase signal (rooms/audience.ts, rooms/chat.ts).
    if (url.searchParams.get("phrases") === "1") headers.set("x-room-phrases", "1");
    // A client that tells the room how its game ended asks with `results=1`; an older one gets a picture without `RoomView.results` (rooms/audience.ts, rooms/ends.ts).
    if (url.searchParams.get("results") === "1") headers.set("x-room-results", "1");
    // A client that reads a deck's `masterBurglar` asks with `burglar=1`; an older one gets a picture without `RoomView.burglar`, and the newer clients send the field only when every seat asked (rooms/audience.ts).
    if (url.searchParams.get("burglar") === "1") headers.set("x-room-burglar", "1");
    // A client that reads a deck's `mirrorLog` asks with `mirror=1`; an older one gets a picture without `RoomView.mirror`, and a deal that holds the field is refused to it (rooms/audience.ts).
    if (url.searchParams.get("mirror") === "1") headers.set("x-room-mirror", "1");
    // A client that reads `RoomView.startingResources` asks with `resources=1`; a room at a house rule table refuses one that did not (rooms/join.ts).
    if (url.searchParams.get("resources") === "1") headers.set("x-room-resources", "1");
    return env.ROOM.get(env.ROOM.idFromName(code)).fetch(new Request(`https://room.invalid/?ticket=${encodeURIComponent(ticket)}`, { headers }));
  },
};
