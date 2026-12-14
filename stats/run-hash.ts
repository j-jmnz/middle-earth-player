// The key of a game row: the SHA-256 of the run's id as lowercase hex of the digest of its UTF-8 bytes (docs/architecture.md, Statistics). The account server hashes the run ids of an online save with it, and the app's own client
// hashes the id of a finished game the same way, so a game both of them send is one row. The run id is random and names nothing outside the save. This file imports no Worker module; `src/` may import it.

/** The digest of some bytes. The default is the platform's `crypto.subtle` (Workers, Node, the web app); a phone gives its own. */
export type Sha256 = (bytes: Uint8Array) => Promise<Uint8Array>;

const subtle: Sha256 = async (bytes) => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes as Uint8Array<ArrayBuffer>));

export const hex = (bytes: Uint8Array): string => [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");

/** The row key of a run id. */
export async function runHash(id: string, sha256: Sha256 = subtle): Promise<string> {
  return hex(await sha256(new TextEncoder().encode(id)));
}
