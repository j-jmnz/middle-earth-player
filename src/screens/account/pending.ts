// The sign-in that waits for the browser to come back: the verifier whose hash went to the server, and what the page needs to finish. It is kept in memory, or for the web app, whose
// sign-in leaves the page and reloads it, in the tab's session storage, which no other tab reads and the tab's end clears. It never goes to user.db or the token store.
import { isProvider, type Provider } from "./facts";

export type ReturnKind = "web" | "app" | "poll";

export type PendingSignIn = { verifier: string; provider: Provider; returnKind: ReturnKind; adding: boolean; startedAt: number };

/** `keep` replaces any earlier one; `take` returns it once and forgets it. */
export type PendingStore = { keep(pending: PendingSignIn): void; take(): PendingSignIn | null; peek(): PendingSignIn | null };

export function memoryPending(): PendingStore {
  let held: PendingSignIn | null = null;
  return {
    keep: (pending) => {
      held = pending;
    },
    take: () => {
      const taken = held;
      held = null;
      return taken;
    },
    peek: () => held,
  };
}

const KEY = "middle-earth-player.sign-in";

/** What `sessionStorage` offers the store; a test passes a plain object. */
export type SessionStorageLike = { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void };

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

export function sessionPending(storage: () => SessionStorageLike | null): PendingStore {
  const peek = (): PendingSignIn | null => {
    try {
      return parsePending(storage()?.getItem(KEY) ?? null);
    } catch {
      return null;
    }
  };
  return {
    keep: (pending) => {
      try {
        storage()?.setItem(KEY, JSON.stringify(pending));
      } catch {
        // A browser that blocks storage cannot finish a sign-in that leaves the page: the page finds nothing waiting and says so.
      }
    },
    peek,
    take: () => {
      const found = peek();
      try {
        storage()?.removeItem(KEY);
      } catch {
        // Nothing to remove.
      }
      return found;
    },
  };
}
