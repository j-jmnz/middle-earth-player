import type { Card } from "../../../src/catalog/card-facts.ts";
import { SOURCE_PUBLISHERS } from "../sources/origins.ts";

// A fan-made publisher's card pictures are pinned by the publisher's own source, keyed by the card's uuid and side (`c2411ac7-....A`, sources/alep.ts), because a
// card has no code until its set is built. A ledger entry of the set names its scan by url and sha256; a card's pin is found through the uuid its printing carries
// (`octgnGuid`, the id the Drive file name, DragnCards' `databaseId` and RingsDB's `octgnid` share).
export type PinnedFile = { path: string; url: string; sha256: string };
type SourcesFile = Readonly<Record<string, { files: readonly PinnedFile[] } | undefined>>;

/** The id of every source that holds the pictures of `publisher` (the keys of SOURCE_PUBLISHERS that name it). */
export const sourcesOf = (publisher: string, publishers: Readonly<Record<string, string>> = SOURCE_PUBLISHERS): string[] => Object.entries(publishers).flatMap(([id, owner]) => (owner === publisher ? [id] : []));

/** The picture pins of `publisher`'s sources by `<uuid>.<side>`. */
export function publisherPins(sources: SourcesFile, publisher: string, publishers: Readonly<Record<string, string>> = SOURCE_PUBLISHERS): Map<string, PinnedFile> {
  const pins = new Map<string, PinnedFile>();
  for (const id of sourcesOf(publisher, publishers)) {
    for (const file of sources[id]?.files ?? []) if (file.path.startsWith("pictures/")) pins.set(file.path.replace(/^pictures\//, "").replace(/\.(jpg|png)$/, ""), file);
  }
  return pins;
}

/** A map by `<uuid>.<side>` (`publisherPins`, say) keyed by `<code>.<side>` of the cards whose printing names a uuid it holds. */
export function pinsByCode<T>(pins: ReadonlyMap<string, T>, cards: readonly Pick<Card, "code" | "printings">[]): Map<string, T> {
  const out = new Map<string, T>();
  for (const card of cards) {
    const uuids = card.printings.flatMap((printing) => (printing.octgnGuid ? [printing.octgnGuid.toLowerCase()] : []));
    for (const side of ["A", "B"] as const) {
      const pin = uuids.map((uuid) => pins.get(`${uuid}.${side}`)).find((found) => found !== undefined);
      if (pin) out.set(`${card.code}.${side}`, pin);
    }
  }
  return out;
}
