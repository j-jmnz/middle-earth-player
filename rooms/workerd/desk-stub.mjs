// The account server's `RoomDesk` as the room's workerd tests see it (rooms/workerd/vitest.config.mts binds it as DESK): it answers a ticket from the ticket's own text and keeps the rows the room writes, so a test reads
// what the shell asked. A ticket is `<open|join>:<name>[:<delay ms>]`; the public id is the name padded to 22 characters. A ticket is spent by the first answer, as the real one is.
import { WorkerEntrypoint } from "cloudflare:workers";

const spent = new Set();
const rows = new Map();
const deleted = [];
const wrong = [];

export class RoomDesk extends WorkerEntrypoint {
  async redeemTicket(ticket) {
    const [purpose, name, delay, room] = String(ticket).split(":");
    if ((purpose !== "open" && purpose !== "join") || !name || spent.has(ticket)) return { ok: false, reason: "invalid" };
    spent.add(ticket);
    if (delay) await new Promise((resolve) => setTimeout(resolve, Number(delay)));
    return { ok: true, publicId: name.padEnd(22, "_").slice(0, 22), displayName: name, purpose, room: purpose === "join" ? (room ?? null) : null };
  }

  async writeRoom(row) {
    rows.set(row.code, row);
    return { ok: true };
  }

  async deleteRoom(code) {
    deleted.push(code);
    return { deleted: rows.delete(code) };
  }

  async recordWrongCode(publicId) {
    wrong.push(publicId);
    return { ok: true, limited: false };
  }

  /** What the room wrote, for a test: the rows now, the codes deleted and the accounts that sent a wrong code. */
  snapshot() {
    return { rows: [...rows.values()], deleted: [...deleted], wrong: [...wrong] };
  }
}

export default { fetch: () => new Response(null, { status: 404 }) };
