// The socket opener (socket.ts) with a fake WebSocket and the account module's fake fetch: the address each connect uses, a new ticket for each connect, no token in the address, and what a refused ticket does.
import { afterEach, describe, expect, it, vi } from "vitest";

import { ACCOUNT_HOST } from "../account/host";
import { reply, signedInIo } from "../account/test-io";
import { CONNECT_MS, socketUrl, webSocketOpener, type SocketLike } from "./socket";

const CODE = "C".repeat(22);

class FakeWebSocket implements SocketLike {
  static made: FakeWebSocket[] = [];
  sent: string[] = [];
  closes = 0;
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
    this.closes += 1;
    this.onclose?.();
  }
}

afterEach(() => {
  FakeWebSocket.made = [];
  vi.useRealTimers();
});

async function rig(fetchBody: (n: number) => Response, request = () => ({ purpose: "open" }) as { purpose: "open" } | { purpose: "join"; room: string }) {
  const calls: { url: string; auth: string | undefined }[] = [];
  let n = 0;
  const io = await signedInIo({
    fetch: async (url, init) => {
      calls.push({ url, auth: init.headers?.["authorization"] });
      n += 1;
      return fetchBody(n);
    },
  });
  const refusals: string[] = [];
  const open = webSocketOpener({ io, request, onRefusal: (refusal) => refusals.push(refusal.reason), socket: FakeWebSocket, host: "wss://rooms.test", live: true });
  return { open, calls, refusals };
}

describe("the address", () => {
  it("opens a room on /open and joins one on /room/<code>, with the ticket in the query", () => {
    expect(socketUrl({ purpose: "open" }, "t 1/x", "wss://rooms.test")).toBe("wss://rooms.test/open?ticket=t%201%2Fx&counts=1&phrases=1&results=1&burglar=1&mirror=1&resources=1");
    expect(socketUrl({ purpose: "join", room: CODE }, "t1", "wss://rooms.test")).toBe(`wss://rooms.test/room/${CODE}?ticket=t1&counts=1&phrases=1&results=1&burglar=1&mirror=1&resources=1`);
  });
});

describe("the opener", () => {
  it("asks for a ticket at each connect, puts it in the address and keeps the session token out of it", async () => {
    const r = await rig((n) => reply(200, { ticket: `ticket-${n}`, expiresAt: 1 }));
    await r.open();
    await r.open();
    expect(FakeWebSocket.made.map((socket) => socket.url)).toEqual(["wss://rooms.test/open?ticket=ticket-1&counts=1&phrases=1&results=1&burglar=1&mirror=1&resources=1", "wss://rooms.test/open?ticket=ticket-2&counts=1&phrases=1&results=1&burglar=1&mirror=1&resources=1"]);
    expect(r.calls).toEqual([
      { url: `${ACCOUNT_HOST}/rooms/ticket`, auth: "Bearer tok" },
      { url: `${ACCOUNT_HOST}/rooms/ticket`, auth: "Bearer tok" },
    ]);
    for (const socket of FakeWebSocket.made) expect(socket.url).not.toContain("tok");
  });

  it("reads what the connect is for each time: a host opens first and joins after", async () => {
    let joined = false;
    const bodies: unknown[] = [];
    const io = await signedInIo({ fetch: async (_url, init) => (bodies.push(JSON.parse(String(init.body))), reply(200, { ticket: "t", expiresAt: 1 })) });
    const open = webSocketOpener({ io, request: () => (joined ? { purpose: "join", room: CODE } : { purpose: "open" }), socket: FakeWebSocket, host: "wss://rooms.test", live: true });
    await open();
    joined = true;
    await open();
    expect(bodies).toEqual([{ purpose: "open" }, { purpose: "join", room: CODE }]);
    expect(FakeWebSocket.made[1]?.url).toBe(`wss://rooms.test/room/${CODE}?ticket=t&counts=1&phrases=1&results=1&burglar=1&mirror=1&resources=1`);
  });

  it("hands the link a socket that passes text, ignores a binary frame and closes once", async () => {
    const r = await rig(() => reply(200, { ticket: "t", expiresAt: 1 }));
    const link = await r.open();
    const raw = FakeWebSocket.made[0]!;
    const seen: string[] = [];
    let opens = 0;
    let closes = 0;
    link.onopen = () => (opens += 1);
    link.onmessage = (text) => seen.push(text);
    link.onclose = () => (closes += 1);
    raw.onopen?.();
    raw.onmessage?.({ data: '{"type":"room"}' });
    raw.onmessage?.({ data: new ArrayBuffer(2) });
    link.send("hello");
    raw.onclose?.();
    raw.onclose?.();
    expect([opens, seen, raw.sent, closes]).toEqual([1, ['{"type":"room"}'], ["hello"], 1]);
  });

  it("closes a socket that does not open in time, and not one that did", async () => {
    vi.useFakeTimers();
    const r = await rig(() => reply(200, { ticket: "t", expiresAt: 1 }));
    await r.open();
    await r.open();
    FakeWebSocket.made[1]?.onopen?.();
    vi.advanceTimersByTime(CONNECT_MS + 1);
    expect(FakeWebSocket.made.map((socket) => socket.closes)).toEqual([1, 0]);
  });

  it("ends the link's socket when the wait runs out on a platform that sends no close event, and keeps a late open shut", async () => {
    vi.useFakeTimers();
    const r = await rig(() => reply(200, { ticket: "t", expiresAt: 1 }));
    const link = await r.open();
    const raw = FakeWebSocket.made[0]!;
    raw.close = () => void (raw.closes += 1);
    const seen: string[] = [];
    link.onopen = () => seen.push("open");
    link.onclose = () => seen.push("close");
    vi.advanceTimersByTime(CONNECT_MS + 1);
    raw.onopen?.();
    raw.onclose?.();
    expect([seen, raw.closes]).toEqual([["close"], 2]);
  });

  it("closes a late open of a socket the link let go while it connected", async () => {
    const r = await rig(() => reply(200, { ticket: "t", expiresAt: 1 }));
    const link = await r.open();
    const raw = FakeWebSocket.made[0]!;
    raw.close = () => void (raw.closes += 1);
    const opens = vi.fn();
    link.onopen = opens;
    link.close();
    raw.onopen?.();
    expect([opens.mock.calls.length, raw.closes]).toEqual([0, 2]);
  });

  it("rejects when the ticket is refused and says why, with no socket made", async () => {
    const r = await rig(() => reply(409, { error: "no_name", message: "m" }));
    await expect(r.open()).rejects.toThrow("no_name");
    expect(r.refusals).toEqual(["no_name"]);
    expect(FakeWebSocket.made).toEqual([]);
  });

  it("does nothing while online play is not live: no ticket request and no socket", async () => {
    const io = await signedInIo({ fetch: async () => reply(200, { ticket: "t", expiresAt: 1 }) });
    const open = webSocketOpener({ io, request: () => ({ purpose: "open" }), socket: FakeWebSocket, live: false });
    await expect(open()).rejects.toThrow();
    expect(FakeWebSocket.made).toEqual([]);
  });
});
