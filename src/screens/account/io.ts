// What the account calls need of the outside, so a test runs them with no network, no browser and no phone (the way phone-backup-run.ts is run over `PhoneIo`): the network, the
// device's account record, the waiting sign-in, the system browser, random bytes, SHA-256, the clock and the app itself.
import type { PendingStore, ReturnKind } from "./pending";
import type { SessionStore } from "./session";
import type { TokenStore } from "./stored";

/** The part of `fetch`'s answer the calls read. A `Response` is one. */
export type AccountResponse = {
  status: number;
  headers: { get(name: string): string | null };
  json(): Promise<unknown>;
  arrayBuffer(): Promise<ArrayBuffer>;
  /** The body as a stream, when the platform has one: it is read in pieces and stops at the size limit (api.ts). */
  body?: { getReader(): { read(): Promise<{ done: boolean; value?: Uint8Array }>; cancel(): Promise<void> } } | null;
};

export type AccountRequest = { method: string; headers?: Record<string, string>; body?: string | Uint8Array; signal: AbortSignal };
export type AccountFetch = (url: string, init: AccountRequest) => Promise<AccountResponse>;

export type AccountIo = {
  fetch: AccountFetch;
  tokens: TokenStore;
  pending: PendingStore;
  session: SessionStore;
  /**
   * Sends the player to `url`, the provider's page by way of the account server. The web app leaves its page (the answer comes back as `?claim=` on the Saves page); the phone opens the
   * system browser (the answer comes back through the app's link, `middleearthplayer://settings/saves?claim=`); the desktop app opens the system browser and the player types the code
   * its page shows. Resolves when the page is opened, not when the player has signed in.
   */
  open(url: string): Promise<void>;
  /** How this client gets the answer back: the `return` of the sign-in route. */
  returnKind: ReturnKind;
  random(length: number): Uint8Array;
  sha256(text: string): Promise<Uint8Array>;
  now(): number;
  /** The client's name for the server and for the other device's page: `phone`, `web` or `desktop` (`accounts/routes-save.ts`: letters, digits, space, dot, underscore, hyphen; up to 32). */
  client: string;
  appVersion: string;
  /** Where the saves are, as the page says it: `this device`, or `this computer` where Restore says so (settings/web/where.ts). */
  place: string;
  /** Starts the app again, so every screen reads the restored games (the file restore's `reload`). */
  reload(): void;
};
