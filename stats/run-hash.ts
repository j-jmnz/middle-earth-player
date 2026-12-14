// The key of a game row: the SHA-256 of the run's random report key as lowercase hex of the digest of its UTF-8 bytes (docs/architecture.md, Statistics). The report key is made on the device when the run is written and is
// made from nothing of the game (the run id holds the deal's seed and times, so it is never the key). The account server hashes the report keys of an online save with it, and the app's own client hashes the key of a
// finished game the same way, so a game both of them send is one row. This file imports no Worker module; `src/` may import it.

/** The digest of some bytes. The default is the platform's `crypto.subtle` (Workers, Node, the web app); a phone gives its own. */
export type Sha256 = (bytes: Uint8Array) => Promise<Uint8Array>;

const subtle: Sha256 = async (bytes) => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes as Uint8Array<ArrayBuffer>));

export const hex = (bytes: Uint8Array): string => [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");

/** The row key of a run's report key. */
export async function runHash(key: string, sha256: Sha256 = subtle): Promise<string> {
  return hex(await sha256(new TextEncoder().encode(key)));
}
