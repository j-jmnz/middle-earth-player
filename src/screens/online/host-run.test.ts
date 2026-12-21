// A host opening a table (host-run.ts): the open ticket, the deck sent when the room answers, the move to the room's code, a ticket refused for good and Cancel.
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { afterEach, describe, expect, it, vi } from "vitest";

import migrations from "../../../drizzle/migrations";
import { closeAllStores, onlineConfig, openSpecOf, storeOf } from "../../campaign/online";
import { ENGINE_VERSION } from "../../campaign/replay";
import { reply, signedInIo } from "../account/test-io";
import { chosenDeck } from "./chosen";
import { HOST_KEY, startHosting } from "./host-run";
import type { SocketLike } from "./socket";

vi.mock("react-native", () => ({ AppState: { addEventListener: () => ({ remove: () => undefined }) } }));

function openUser() {
  const sqlite = new Database(":memory:");
  for (const entry of migrations.journal.entries) {
    const key = `m${entry.idx.toString().padStart(4, "0")}` as keyof typeof migrations.migrations;
    for (const statement of migrations.migrations[key].split("--> statement-breakpoint")) if (statement.trim()) sqlite.exec(statement.trim());
  }
  return drizzle(sqlite);
}

class FakeWebSocket implements SocketLike {
  static made: FakeWebSocket[] = [];
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  readonly url: string;
  constructor(url: string) {
    this.url = url;
    FakeWebSocket.made.push(this);
  }
  send(text: string): void {
    this.sent.push(text);
  }
  close(): void {
    this.onclose?.();
  }
}

afterEach(() => {
  closeAllStores();
  FakeWebSocket.made = [];
});

const CODE = "C".repeat(22);
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 30));
const spec = openSpecOf("a-shadow-of-the-past", "Normal", { openHands: false, spectators: false });
const deck = { heroes: ["01001"], deck: ["01020"], side: [], ringBearer: null };
const face = { heroes: ["01001"], threat: 29, shared: [] };

const joined = {
  type: "joined",
  you: { role: "seat", seat: 0, publicId: "A".repeat(22) },
  room: { code: CODE, phase: "lobby", scenarioId: spec.scenarioId, difficulty: "Normal", isPublic: false, options: spec.options, seats: [{ seat: 0, publicId: "A".repeat(22), displayName: "Frodo", ready: false, hasDeck: false, face: null, connected: true }], spectators: 0, stamp: { engine: ENGINE_VERSION, world: null }, last: 0, stopped: null, repair: null, proposal: null },
  deal: null,
};

async function host(ticket: Response | null = null, more: { send?: boolean; kept?: boolean } = {}) {
  const io = await signedInIo({ fetch: async () => ticket ?? reply(200, { ticket: "t-1", expiresAt: 1 }) });
  const config = onlineConfig({ worldFor: () => null, nonce: "h", openSpec: spec });
  return startHosting({ user: openUser(), io, config, deck, face, deckId: "deck-1", ...more, live: true, socket: FakeWebSocket, host: "wss://rooms.test" })!;
}

describe("startHosting", () => {
  it("opens with an open ticket, sends the deck when the room answers, and moves the table to the room's code", async () => {
    const hosting = await host();
    await settle();
    const socket = FakeWebSocket.made[0]!;
    expect(socket.url).toBe("wss://rooms.test/open?ticket=t-1&counts=1&phrases=1&results=1&burglar=1&mirror=1&resources=1");
    expect(storeOf(HOST_KEY)).not.toBeNull();
    socket.onopen?.();
    socket.onmessage?.({ data: JSON.stringify(joined) });
    expect(await hosting.done).toEqual({ kind: "opened", code: CODE });
    expect(storeOf(HOST_KEY)).toBeNull();
    expect(storeOf(CODE)).not.toBeNull();
    expect(socket.sent.map((text) => JSON.parse(text).type)).toEqual(["hello", "deck"]);
    expect(JSON.parse(socket.sent[1] ?? "{}")).toMatchObject({ deck, face });
    expect(chosenDeck(CODE)).toEqual({ deckId: "deck-1", ringBearer: null, kept: false });
  });

  it("leaves the deck to the waiting room for Play again with Keep the same decks, and marks it kept", async () => {
    const hosting = await host(null, { send: false, kept: true });
    await settle();
    const socket = FakeWebSocket.made[0]!;
    socket.onopen?.();
    socket.onmessage?.({ data: JSON.stringify(joined) });
    expect(await hosting.done).toEqual({ kind: "opened", code: CODE });
    expect(socket.sent.map((text) => JSON.parse(text).type)).toEqual(["hello"]);
    expect(chosenDeck(CODE)).toEqual({ deckId: "deck-1", ringBearer: null, kept: true });
  });

  it("ends with the reason when the ticket is refused for good, and leaves no table", async () => {
    const hosting = await host(reply(409, { error: "no_name", message: "m" }));
    expect(await hosting.done).toEqual({ kind: "blocked", reason: "no_name" });
    expect(storeOf(HOST_KEY)).toBeNull();
  });

  it("closes the table on Cancel", async () => {
    const hosting = await host();
    hosting.cancel();
    expect(await hosting.done).toEqual({ kind: "blocked", reason: "cancelled" });
    expect(storeOf(HOST_KEY)).toBeNull();
  });

  it("opens nothing while online play is not live", async () => {
    const io = await signedInIo();
    const config = onlineConfig({ worldFor: () => null, nonce: "h" });
    expect(startHosting({ user: openUser(), io, config, deck, face, deckId: null, live: false })).toBeNull();
  });
});
