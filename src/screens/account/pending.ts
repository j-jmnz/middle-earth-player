// The sign-in that waits for the browser to come back: the verifier whose hash went to the server, and what the page needs to finish. It is kept in memory (the desktop), in the tab's session storage (the web app, whose sign-in leaves the page and
// reloads it) or in the system's secure storage (the phone, which Android may end while the browser is in front). It never goes to user.db or the token store, and one older than
// PENDING_MS is dropped when it is read: the server's state and grant are gone by then.
import { isProvider, type Provider } from "./facts";

export type ReturnKind = "web" | "app" | "poll";

export type PendingSignIn = { verifier: string; provider: Provider; returnKind: ReturnKind; adding: boolean; startedAt: number };

/** How long a waiting sign-in stays: the state (STATE_MS) and the grant (GRANT_MS) of accounts/limits.ts together, with a little over. */
export const PENDING_MS = 20 * 60 * 1000;

/** `keep` replaces any earlier one; `take` returns it once and forgets it; `peek` returns it and leaves it. A pending sign-in older than PENDING_MS reads as none. */
export type PendingStore = { keep(pending: PendingSignIn): Promise<void>; take(): Promise<PendingSignIn | null>; peek(): Promise<PendingSignIn | null> };

/** A place that keeps one string. */
export type PendingPlace = { get(): Promise<string | null>; set(value: string): Promise<void>; remove(): Promise<void> };

function parsePending(raw: string | null): PendingSignIn | null {
  if (raw === null) return null;
  try {
    const row: unknown = JSON.parse(raw);
    if (typeof row !== "object" || row === null) return null;
    const { verifier, provider, returnKind, adding, startedAt } = row as Record<string, unknown>;
    const kind = returnKind === "web" || returnKind === "app" || returnKind === "poll" ? returnKind : null;
    if (typeof verifier !== "string" || !isProvider(provider) || !kind || typeof adding !== "boolean" || typeof startedAt !== "number") return null;
    return { verifier, provider, returnKind: kind, adding, startedAt };
  } catch {
    return null;
  }
}

async function safely<T>(run: () => Promise<T>, otherwise: T): Promise<T> {
  try {
    return await run();
  } catch {
    // A place that fails (a browser that blocks storage) cannot keep a sign-in that leaves the page: the page finds nothing waiting and says so.
    return otherwise;
  }
}

/** The waiting sign-in over `place`; one that outlived PENDING_MS is removed when it is read. */
export function pendingOver(place: PendingPlace, now: () => number): PendingStore {
  const peek = async (): Promise<PendingSignIn | null> => {
    const found = parsePending(await safely(() => place.get(), null));
    if (found && now() - found.startedAt > PENDING_MS) {
      await safely(() => place.remove(), undefined);
      return null;
    }
    return found;
  };
  return {
    keep: (pending) => safely(() => place.set(JSON.stringify(pending)), undefined),
    peek,
    take: async () => {
      const found = await peek();
      await safely(() => place.remove(), undefined);
      return found;
    },
  };
}

export function memoryPending(now: () => number = Date.now): PendingStore {
  let held: string | null = null;
  return pendingOver({ get: async () => held, set: async (value) => void (held = value), remove: async () => void (held = null) }, now);
}

const KEY = "middle-earth-player.sign-in";

/** What `sessionStorage` offers the store; a test passes a plain object. */
export type SessionStorageLike = { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void };

export function sessionPending(storage: () => SessionStorageLike | null, now: () => number = Date.now): PendingStore {
  return pendingOver({ get: async () => storage()?.getItem(KEY) ?? null, set: async (value) => void storage()?.setItem(KEY, value), remove: async () => void storage()?.removeItem(KEY) }, now);
}

/** The phone's: the system's secure storage, so a sign-in survives the app being ended while the browser is in front. `place` is expo-secure-store's calls. */
export function securePending(place: { read(key: string): Promise<string | null>; write(key: string, value: string): Promise<void>; remove(key: string): Promise<void> }, now: () => number = Date.now): PendingStore {
  return pendingOver({ get: () => place.read(KEY), set: (value) => place.write(KEY, value), remove: () => place.remove(KEY) }, now);
}
