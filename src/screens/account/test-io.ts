// An `AccountIo` for tests: the network is a function the test gives, the record and the waiting sign-in are in memory, the clock is fixed and `open` records the address. Not part of the app.
import type { AccountFetch, AccountIo } from "./io";
import { memoryPending } from "./pending";
import { createSessionStore } from "./session";
import { storeOver } from "./stored";

export const NOW = Date.UTC(2026, 11, 8, 12, 0, 0);

export type TestIo = AccountIo & { opened: string[]; reloads: number; kept: { value: string | null }; clock: { at: number } };

export function testIo(over: Partial<AccountIo> & { fetch?: AccountFetch } = {}): TestIo {
  const kept = { value: null as string | null };
  const clock = { at: NOW };
  const opened: string[] = [];
  const state = { reloads: 0 };
  const io: AccountIo = {
    fetch: async () => {
      throw new Error("no network in this test");
    },
    tokens: storeOver({
      get: async () => kept.value,
      set: async (value) => {
        kept.value = value;
      },
      remove: async () => {
        kept.value = null;
      },
    }),
    pending: memoryPending(() => clock.at),
    session: createSessionStore(),
    open: async (url) => {
      opened.push(url);
    },
    returnKind: "app",
    random: (length) => crypto.getRandomValues(new Uint8Array(length)),
    sha256: async (text) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))),
    now: () => clock.at,
    client: "phone",
    appVersion: "1.2.3",
    place: "this device",
    reload: () => {
      state.reloads += 1;
    },
    ...over,
  };
  return Object.defineProperty(Object.assign(io, { opened, kept, clock }), "reloads", { get: () => state.reloads }) as TestIo;
}

/** A signed-in record, so a call that needs the session has one. */
export async function signedInIo(over: Partial<AccountIo> = {}): Promise<TestIo> {
  const io = testIo(over);
  await io.tokens.merge({ token: "tok", expiresAt: NOW + 10_000_000, label: "frodo@shire.example", provider: "google", providers: ["google"] });
  io.session.getState().set({ kind: "signed-in", label: "frodo@shire.example", provider: "google", providers: ["google"], expiresAt: NOW + 10_000_000 });
  return io;
}

/** A `Response` as the calls read it. */
export const reply = (status: number, body: unknown = null, headers: Record<string, string> = {}): Response =>
  new Response(body === null || status === 204 ? null : body instanceof Uint8Array ? (body as BodyInit) : JSON.stringify(body), { status, headers });

/** A `Storage` in memory: `localStorage` and `sessionStorage` for the tests of the token store and the waiting sign-in. */
export function memoryStorage(): { items: Map<string, string>; getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void } {
  const items = new Map<string, string>();
  return { items, getItem: (key) => items.get(key) ?? null, setItem: (key, value) => void items.set(key, value), removeItem: (key) => void items.delete(key) };
}

/** A storage that refuses every call, as a browser that blocks storage does. */
export function blockedStorage(): { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void } {
  const refuse = (): never => {
    throw new Error("blocked");
  };
  return { getItem: refuse, setItem: refuse, removeItem: refuse };
}
