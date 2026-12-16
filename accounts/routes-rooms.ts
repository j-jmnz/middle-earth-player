// The player's tables: `POST /rooms/ticket` asks for the ticket of one socket of the room server and `GET /rooms` lists the tables the player sits at (docs/architecture.md, Accounts, Online tables). The room
// server redeems the ticket and writes the rows through `RoomDesk` (room-desk.ts); a client never writes a row.
import { limited, signedIn } from "./auth.ts";
import { fail, json, readObject } from "./http.ts";
import { MAX_OPEN_ROOMS, RATES } from "./limits.ts";
import { countRequest, readCount } from "./rates.ts";
import { isRoomCode } from "./room-code.ts";
import { readProfile } from "./store-profiles.ts";
import { blockedAround, blockedFrom } from "./store-blocks.ts";
import { activeBan } from "./store-chat.ts";
import { heldBoth, hostedOpen, listTables, roomOfShortCode, watchFacts } from "./store-rooms.ts";
import { readShortCode } from "./short-code.ts";
import { createTicket } from "./store-tickets.ts";

/**
 * Body `{ purpose: "open" }`, `{ purpose: "join", room }` or `{ purpose: "watch", room }` (a spectator: it never takes a seat). The answer is `{ ticket, expiresAt }`: random, one use, 60 seconds, for the one socket of that purpose (and room). Refused with `no_name` (409) before a
 * display name is set, `table_full` (409) when the host of the room blocked the player (a watcher: when either seat blocked the player or the player blocked either), `no_spectators` (409) when a table to watch takes none or is closed, `room_limit` (409) when the player hosts five tables that are not closed, `rate_limited` (429, `Retry-After`) at twenty tickets that open a room in a day or ten wrong room codes in ten minutes.
 */
export const askTicket = signedIn(async (call) => {
  const refused = await limited(call, "ticket");
  if (refused) return refused;
  const { env, session, now } = call;
  const body = await readObject(call.request);
  const purpose = body?.["purpose"];
  const room = body?.["room"];
  if (purpose !== "open" && purpose !== "join" && purpose !== "watch") return fail(400, "bad_request", "purpose is open, join or watch");
  const named = purpose !== "open";
  if (named ? !isRoomCode(room) : room !== undefined) return fail(400, "bad_request", named ? "room is the room code" : "An open ticket names no room");
  const profile = await readProfile(env.DB, session.accountId, now);
  if (profile.displayName === null) return fail(409, "no_name", "Pick a display name first");
  // A player banned from online play gets no ticket, and the answer carries the ban as the statement of reasons (docs/online-chat-duties.md, What the owner must do).
  const ban = await activeBan(env.DB, env.BAN_KEY, session.accountId, now, "play");
  if (ban) return fail(403, "banned", "You are banned from online play", { ban });
  if (purpose === "open") {
    if ((await hostedOpen(env.DB, session.accountId)) >= MAX_OPEN_ROOMS) return fail(409, "room_limit", `At most ${MAX_OPEN_ROOMS} open tables: close one first`);
    const daily = await limited(call, "opened");
    if (daily) return daily;
    return json(await createTicket(env.DB, session.accountId, "open", null, now));
  }
  const facts = typeof room === "string" ? await watchFacts(env.DB, room, session.accountId) : null;
  // A player the host blocked gets the sentence of a full table: the block is never told. A player who already holds a seat keeps it: the block hides tables, it never ends a game.
  if (typeof room === "string" && !facts?.seated && (await blockedFrom(env.DB, room, session.accountId))) return fail(409, "table_full", "This table is full");
  if (purpose === "watch" && typeof room === "string") {
    if (!facts?.open || facts.seated) return fail(409, "no_spectators", "This table does not take spectators");
    if (await blockedAround(env.DB, room, session.accountId)) return fail(409, "table_full", "This table is full");
  } else if (purpose === "join" && typeof room === "string") {
    // A join ticket for a table with both seats held can only be a spectator's (the room decides): the block rule of watching applies.
    if (facts && !facts.seated && (await heldBoth(env.DB, room)) && (await blockedAround(env.DB, room, session.accountId))) return fail(409, "table_full", "This table is full");
  }
  const wrong = await readCount(env.DB, session.accountId, "wrongCode", now);
  if (!wrong.ok) {
    const response = fail(429, "rate_limited", `At most ${RATES.wrongCode.max} wrong room codes in each window: try again later`);
    response.headers.set("retry-after", String(wrong.retryAfter));
    return response;
  }
  return json(await createTicket(env.DB, session.accountId, purpose, typeof room === "string" ? room : null, now));
});

/**
 * Body `{ code }`: a table's short code in any letter case, with or without a separator. The answer is `{ room }`, the long code of the open table that holds it, which the app then asks a join ticket for (so a block, a full table
 * and every other check stay where they are). A short code is guessable, so a code no open table holds counts as a wrong room code against the player's limit (`RATES.wrongCode`, the count a wrong long code feeds), and a player at the
 * limit is refused before any lookup: `rate_limited` (429, `Retry-After`). `not_found` (404) is the answer for a code no open table holds: a full, started or closed table is the same as no table. Needs a sign-in.
 */
export const resolveShortCode = signedIn(async (call) => {
  const refused = await limited(call, "ticket");
  if (refused) return refused;
  const { env, session, now } = call;
  const body = await readObject(call.request);
  const code = readShortCode(body?.["code"]);
  if (code === null) return fail(400, "bad_request", "code is a table's short code");
  const wrong = await readCount(env.DB, session.accountId, "wrongCode", now);
  if (!wrong.ok) {
    const response = fail(429, "rate_limited", `At most ${RATES.wrongCode.max} wrong room codes in each window: try again later`);
    response.headers.set("retry-after", String(wrong.retryAfter));
    return response;
  }
  const room = await roomOfShortCode(env.DB, code);
  if (room === null) {
    await countRequest(env.DB, session.accountId, "wrongCode", now);
    return fail(404, "not_found", "No table has that code");
  }
  return json({ room });
});

/** The tables the player sits at that are not closed: `{ rooms: [{ code, state, isPublic, scenarioId, difficulty, hostConnected, updatedAt, mySeat, other: { seat, publicId, displayName } | null, shortCode }] }`. `shortCode` is the table's short code while the player hosts it and it is open, else null. */
export const getRooms = signedIn(async (call) => {
  const refused = await limited(call, "rooms");
  if (refused) return refused;
  return json({ rooms: await listTables(call.env.DB, call.session.accountId) });
});
