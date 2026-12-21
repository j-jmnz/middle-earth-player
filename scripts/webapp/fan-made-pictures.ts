// The fan-made pictures of a web build (docs/architecture.md, Web app, Which pictures). A card with an origin is in no bundle (scripts/build/pack-origin.ts); its picture is the file its
// publisher's source pins (`pictures/<uuid>.<side>.png`, scripts/data/printed/fan-made-pins.ts), kept in `.cache/pictures`, stored in the publisher's bucket under its SHA-256 and asked for
// at `/fan-made/<sha256>` (webapp/fan-made.ts). This turns the cards, the pins and the cached files into the list of pictures the web app's list of files and the push command read.
// Pure over its arguments, so fan-made-pictures.test.ts runs it.
import type { Card } from "../../src/catalog/card-facts.ts";
import { sniffImage } from "../../src/screens/images/policy.ts";
import { pinsByCode, publisherPins, sourcesOf, type PinnedFile } from "../data/printed/fan-made-pins.ts";
import { sha256 } from "../data/sources/fetch.ts";

export type FanMadePicture = {
  /** The picture key the app asks for: the card's code for side A, `<code>.B` for side B (src/play/canvas/picture-key.ts). */
  key: string;
  publisher: string;
  sha256: string;
  size: number;
  width: number;
  height: number;
  /** The media type the bucket stores it with. */
  type: string;
  /** The file's name in `.cache/pictures`. */
  file: string;
};

/** What a list needs of a picture's file with no read of it: the bucket's manifest holds these for each SHA-256 (fan-made-push.ts), so a release reads no picture the manifest names. */
export type KnownFile = Pick<FanMadePicture, "size" | "width" | "height" | "type">;

export type FanMadePlan = {
  /** Every picture, by key. A picture that a card's other side or another card already lists under the same hash is in `shared`, not here. */
  pictures: FanMadePicture[];
  /** The keys left out because another key already names the same bytes: one file has one path, so one key can hold it. */
  shared: string[];
  /** A fan-made campaign's id and its publisher's. */
  campaigns: Record<string, string>;
};

export type FanMadeCard = Pick<Card, "code" | "printings"> & { origin?: { publisher: string } | undefined };
type SourcesFile = Readonly<Record<string, { files: readonly PinnedFile[] } | undefined>>;

/** One side's pin: the picture key, the publisher, the pin and the file's name in `.cache/pictures`. */
export type FanMadePin = { key: string; publisher: string; pin: PinnedFile; file: string };

/** The pin of each side of every fan-made card that its publisher's source pins, by publisher, then by `<code>.<side>`. */
export function fanMadePins(input: { cards: readonly FanMadeCard[]; sources: SourcesFile }): FanMadePin[] {
  const out: FanMadePin[] = [];
  const publishers = [...new Set(input.cards.flatMap((card) => (card.origin ? [card.origin.publisher] : [])))].sort();
  for (const publisher of publishers) {
    const pins = pinsByCode(publisherPins(input.sources, publisher), input.cards.filter((card) => card.origin?.publisher === publisher));
    for (const [side, pin] of [...pins].sort(([a], [b]) => (a < b ? -1 : 1))) {
      out.push({ key: side.endsWith(".B") ? side : side.replace(/\.A$/, ""), publisher, pin, file: pin.path.replace(/^pictures\//, "") });
    }
  }
  return out;
}

/**
 * The picture of each side of every fan-made card that its publisher's source pins, read from the cache (`read` gives a cached file's bytes by name, or null). A file the cache lacks at its pin
 * throws, naming the sync command; with `skipMissing` it is left out (a release's pack, which takes the files from the site and lists only what the site holds: scripts/build/pack-fan-made.ts).
 * A file whose SHA-256 is in `known` is not read: its size, pixels and type are the known ones.
 */
export function planFanMade(input: {
  cards: readonly FanMadeCard[];
  sources: SourcesFile;
  campaigns: readonly { id: string; origin?: { publisher: string } | undefined }[];
  read(file: string): Uint8Array | null;
  skipMissing?: boolean;
  known?: ReadonlyMap<string, KnownFile>;
}): FanMadePlan {
  const pictures: FanMadePicture[] = [];
  const shared: string[] = [];
  const named = new Map<string, string>();
  for (const { key, publisher, pin, file } of fanMadePins(input)) {
    let facts = input.known?.get(pin.sha256);
    if (!facts) {
      const body = input.read(file);
      if (!body || sha256(body) !== pin.sha256) {
        if (input.skipMissing) continue;
        throw new Error(`${pin.path} is not in .cache/pictures at its pin (${pin.sha256}): run pnpm data sync ${sourcesOf(publisher)[0] ?? publisher} and build again`);
      }
      const media = sniffImage(body);
      if (!media) throw new Error(`${pin.path} is not a JPEG or PNG`);
      facts = { size: body.byteLength, width: media.width, height: media.height, type: media.extension === "png" ? "image/png" : "image/jpeg" };
    }
    if (named.has(pin.sha256)) {
      shared.push(key);
      continue;
    }
    named.set(pin.sha256, key);
    pictures.push({ key, publisher, sha256: pin.sha256, size: facts.size, width: facts.width, height: facts.height, type: facts.type, file });
  }
  const campaigns = Object.fromEntries(input.campaigns.flatMap((campaign) => (campaign.origin ? [[campaign.id, campaign.origin.publisher] as const] : [])).sort(([a], [b]) => (a < b ? -1 : 1)));
  return { pictures, shared, campaigns };
}
