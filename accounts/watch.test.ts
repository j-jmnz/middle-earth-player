// The ticket to watch a table (accounts/routes-rooms.ts, store-blocks.ts `blockedAround`): a spectator's ticket needs a table that takes spectators and is not closed, never goes to a seat's account, and is refused with the words of a
// full table when a block lies between the spectator and either seat, in either direction. A join ticket for a table with both seats held is a spectator's too, and the same rule applies.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RoomDesk } from "./room-desk.ts";
import { makeKit, send, signIn, stubProviders, type Kit } from "./test-kit.ts";

let kit: Kit;
let desk: RoomDesk;
beforeEach(() => {
  kit = makeKit();
  desk = new RoomDesk({ waitUntil: () => undefined } as never, kit.env);
  stubProviders({
    "g-1": { provider: "google", id: "google-sub-1", label: "a@x.example" },
    "g-2": { provider: "google", id: "google-sub-2", label: "b@x.example" },
    "g-3": { provider: "google", id: "google-sub-3", label: "c@x.example" },
    "g-4": { provider: "google", id: "google-sub-4", label: "d@x.example" },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const code = (n: number): string => `W${String(n).padStart(21, "0")}`;
interface Player {
  token: string;
  publicId: string;
}
async function player(provider: string, name: string): Promise<Player> {
  const { token } = await signIn(kit.env, "google", provider);
  const publicId = String((await send(kit.env, "GET", "/profile", { token })).at("publicId"));
  await send(kit.env, "PUT", "/profile/name", { token, json: { name } });
  return { token, publicId };
}
const table = (seats: Player[], n: number, extra: Record<string, unknown> = {}) => ({
  code: code(n), state: seats.length === 2 ? "playing" : "open", seats: seats.map((one) => one.publicId), isPublic: true, scenarioId: "a-journey-along-the-anduin", difficulty: "Normal", hostConnected: true,
  heroes: ["01001", "01002"], threat: 28, options: { openHands: false, spectators: true }, engine: 27, announce: false, ...extra,
});
const ticket = (who: Player, purpose: "watch" | "join", n: number) => send(kit.env, "POST", "/rooms/ticket", { token: who.token, json: { purpose, room: code(n) } });
const block = (blocker: Player, blocked: Player) => send(kit.env, "POST", "/blocks", { token: blocker.token, json: { publicId: blocked.publicId } });

describe("a watch ticket", () => {
  it("is for a table that takes spectators and is not closed, and redeems as a watch ticket for the room", async () => {
    const host = await player("g-1", "Aragorn");
    const guest = await player("g-2", "Gimli");
    const watcher = await player("g-3", "Bree-Anna");
    await desk.writeRoom(table([host, guest], 1));
    const given = await ticket(watcher, "watch", 1);
    expect(given.status).toBe(200);
    expect(await desk.redeemTicket(String(given.at("ticket")))).toEqual({ ok: true, publicId: watcher.publicId, displayName: "Bree-Anna", purpose: "watch", room: code(1), chat: { accepted: false, ban: null, blocked: [] } });
    await desk.writeRoom(table([host, guest], 2, { options: { openHands: false, spectators: false } }));
    expect((await ticket(watcher, "watch", 2)).at("error")).toBe("no_spectators");
    await desk.writeRoom(table([host, guest], 3, { state: "closed" }));
    expect((await ticket(watcher, "watch", 3)).at("error")).toBe("no_spectators");
    expect((await ticket(watcher, "watch", 9)).at("error")).toBe("no_spectators");
  });

  it("is never given to a seat's account, and a table with one seat can be watched", async () => {
    const host = await player("g-1", "Aragorn");
    const guest = await player("g-2", "Gimli");
    await desk.writeRoom(table([host, guest], 1));
    expect((await ticket(guest, "watch", 1)).at("error")).toBe("no_spectators");
    await desk.writeRoom(table([host], 2));
    expect((await ticket(guest, "watch", 2)).status).toBe(200);
  });

  it("is refused with the words of a full table when either seat blocked the spectator or the spectator blocked either seat", async () => {
    const host = await player("g-1", "Aragorn");
    const guest = await player("g-2", "Gimli");
    const one = await player("g-3", "Bree-Anna");
    const two = await player("g-4", "Halbarad");
    await desk.writeRoom(table([host, guest], 1));
    await block(guest, one);
    expect((await ticket(one, "watch", 1)).at("error")).toBe("table_full");
    await block(two, host);
    expect((await ticket(two, "watch", 1)).at("error")).toBe("table_full");
    // The same rule holds for the link: a join ticket at a table with both seats held.
    expect((await ticket(one, "join", 1)).at("error")).toBe("table_full");
    expect((await ticket(two, "join", 1)).at("error")).toBe("table_full");
  });

  it("lets a seat's own account join its table, and a player nobody blocked follow the link to a full table", async () => {
    const host = await player("g-1", "Aragorn");
    const guest = await player("g-2", "Gimli");
    const free = await player("g-3", "Bree-Anna");
    await desk.writeRoom(table([host, guest], 1));
    expect((await ticket(guest, "join", 1)).status).toBe(200);
    expect((await ticket(free, "join", 1)).status).toBe(200);
  });
});
