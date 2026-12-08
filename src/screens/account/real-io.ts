// The parts of an `AccountIo` that are the same wherever the app runs in a browser engine: `fetch`, the page's own crypto and the tab's storage. The phone has no `crypto` (Hermes has
// none), so its random bytes and SHA-256 come from the next task, with the browser opener and the return of each client (docs/architecture.md, Accounts).
import type { AccountFetch, AccountIo } from "./io";
import { memoryPending, sessionPending } from "./pending";

const encoder = new TextEncoder();

/** The platform's `fetch`. It sends no cookie and no credentials of its own: the token goes in a header the call sets. */
export const platformFetch: AccountFetch = (url, init) => fetch(url, { method: init.method, headers: init.headers, body: init.body as BodyInit | undefined, signal: init.signal, credentials: "omit" });

/** Random bytes from the page's crypto, or a refusal to run when it has none: a verifier from `Math.random` would be guessable. */
export function pageRandom(length: number): Uint8Array {
  if (typeof crypto === "undefined" || typeof crypto.getRandomValues !== "function") throw new Error("This device has no secure random source");
  return crypto.getRandomValues(new Uint8Array(length));
}

export async function pageSha256(text: string): Promise<Uint8Array> {
  if (typeof crypto === "undefined" || !crypto.subtle) throw new Error("This device cannot make the sign-in's hash");
  return new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(text)));
}

/** The web app's way out: the page itself goes to `url` and the account server brings it back to Saves with the claim in the address. */
export async function openInThisTab(url: string): Promise<void> {
  globalThis.location.assign(url);
}

/** The waiting sign-in of a client: the tab's session storage in the web app (the page leaves and reloads), memory elsewhere. */
export const pendingFor = (returnKind: AccountIo["returnKind"]) => (returnKind === "web" ? sessionPending(() => (typeof sessionStorage === "undefined" ? null : sessionStorage)) : memoryPending());
