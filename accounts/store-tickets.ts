// The ticket of one WebSocket of the room server (migrations/0008_rooms.sql). It is random and shown once; the table keeps its SHA-256, as a session token is kept (store-accounts.ts). It is bound to the account,
// to a purpose (`open`, `join` or `watch`) and for `join` and `watch` to one room code, lives `TICKET_MS` and is spent when it is redeemed, in one statement, so two redeems at once give one success.
import type { D1Db } from "./env.ts";
import { randomId, sha256hex } from "./encode.ts";
import { TICKET_MS } from "./limits.ts";

export type TicketPurpose = "open" | "join" | "watch";

/** A new ticket for the account. An earlier ticket of the same account, purpose and room is deleted, so an account holds one live ticket for each of them. Returned once. */
export async function createTicket(db: D1Db, accountId: string, purpose: TicketPurpose, room: string | null, now: number): Promise<{ ticket: string; expiresAt: number }> {
  const ticket = randomId(24);
  const expiresAt = now + TICKET_MS;
  await db.prepare("DELETE FROM room_tickets WHERE account_id = ? AND purpose = ? AND COALESCE(room_code, '') = ?").bind(accountId, purpose, room ?? "").run();
  await db.prepare("INSERT INTO room_tickets (ticket_hash, account_id, purpose, room_code, expires_at) VALUES (?, ?, ?, ?, ?)").bind(await sha256hex(ticket), accountId, purpose, room, expiresAt).run();
  return { ticket, expiresAt };
}

export interface TicketFacts {
  accountId: string;
  purpose: TicketPurpose;
  room: string | null;
}

/** The facts of a ticket, which is spent by this call. Null for a ticket that is unknown, used or expired. */
export async function spendTicket(db: D1Db, ticket: unknown, now: number): Promise<TicketFacts | null> {
  if (typeof ticket !== "string" || ticket.length < 20 || ticket.length > 200) return null;
  const row = await db
    .prepare("DELETE FROM room_tickets WHERE ticket_hash = ? AND expires_at > ? RETURNING account_id, purpose, room_code")
    .bind(await sha256hex(ticket), now)
    .first<{ account_id: string; purpose: string; room_code: string | null }>();
  if (!row || (row.purpose !== "open" && row.purpose !== "join" && row.purpose !== "watch")) return null;
  return { accountId: row.account_id, purpose: row.purpose, room: row.room_code };
}
