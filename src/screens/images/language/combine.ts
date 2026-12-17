// One backend over the folders of several languages (docs/architecture.md, Language pictures on every platform): the queue (images/fan-made/run.ts) names a file by its SHA-256 alone, so this routes each call to the
// language whose list names the hash. A hash the lists do not name (a stale file the scan removes) is routed to the folder that reported it. Pure over its parts, so combine.test.ts runs it with fake backends.
import type { Backend } from "../fan-made/run";

/** One language's backend and the hashes its list names. */
export type Part = { backend: Backend; listed: ReadonlySet<string> };

export function combineBackends(parts: readonly Part[]): Backend {
  // The folder each held hash was found in, set by the last `held`.
  const found = new Map<string, Backend>();
  const ownerOf = (sha256: string): Backend | undefined => parts.find((part) => part.listed.has(sha256))?.backend ?? found.get(sha256);
  return {
    held: async () => {
      const held = new Map<string, number>();
      found.clear();
      for (const part of parts) {
        for (const [sha256, size] of await part.backend.held()) {
          held.set(sha256, size);
          found.set(sha256, part.backend);
        }
      }
      return held;
    },
    fetch: (sha256, size) => ownerOf(sha256)?.fetch(sha256, size) ?? Promise.resolve("failed"),
    // A hash nobody owns is removed from every folder, so a stale file never stays.
    remove: async (sha256) => {
      const owner = ownerOf(sha256);
      if (owner) await owner.remove(sha256);
      else await Promise.all(parts.map((part) => part.backend.remove(sha256)));
    },
    uri: (sha256) => {
      const owner = ownerOf(sha256) ?? parts[0]?.backend;
      if (!owner) throw new Error("No language folder holds this picture");
      return owner.uri(sha256);
    },
    free: async () => {
      for (const part of parts) {
        const free = await part.backend.free();
        if (free !== null) return free;
      }
      return null;
    },
  };
}
