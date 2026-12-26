// `pnpm assets full` (docs/development.md, Fan-made pictures in a build): adds the fan-made pictures to what `pnpm assets` packed, for a full build (docs/releasing.md, Full builds). It is the twin of
// `pnpm assets thin` (thin-map.ts), and the one place a fan-made picture enters a bundle (user instruction, 2026-12-26): every other build leaves them out (pack-origin.ts) and offers them for download.
// Each pinned picture is taken from `.cache/pictures`, the site or its publisher's source, checked against its pin, and written to assets/fan-made as a JPEG: the PNG originals are more than a gigabyte, which
// would put the installers over GitHub's 2 GiB asset limit. The scan map then names the packed official pictures and these, the download list is empty and `FAN_MADE_BUNDLED` is true, so the app shows
// fan-made content and offers no download of it. `pnpm assets scans` undoes it for the next build.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import { sniffImage } from "../../src/screens/images/policy.ts";
import { PICTURE_CACHE_DIR } from "../data/paths.ts";
import { bytes, isDirectRun, runScript, type Log } from "../log.ts";
import { loadFanMadePins, loadSourcedFanMade } from "../webapp/fan-made-data.ts";
import { writeBundled, writeFanMadeList } from "./pack-fan-made.ts";
import { packedScans, shrinkToMaxSide, writeScanMap, type PackedScan } from "./pack-scans.ts";

/** The folder of assets/ the pictures are written to, apart from the official ones, whose folder the pack's cache keeps. */
export const FAN_MADE_FOLDER = "fan-made";

const AT_ONCE = 8;

export type FullPackOptions = {
  root: string;
  /** Every fan-made picture: the key the app draws it under and its file's name. */
  pictures: readonly { key: string; file: string }[];
  read: (file: string) => Uint8Array;
  log: Pick<Log, "notice">;
};

/** Writes the fan-made pictures and the three files that make the next build a full one; throws, with nothing changed in src/, when the official pictures are not packed or there is no fan-made one. */
export async function packFull(options: FullPackOptions): Promise<PackedScan[]> {
  const official = packedScans(path.join(options.root, "assets/scans"));
  if (official.length === 0) throw new Error("assets/scans holds no finished pack: run pnpm assets first");
  if (options.pictures.length === 0) throw new Error("this checkout pins no fan-made picture, so there is nothing for a full build to add");
  const dir = path.join(options.root, "assets", FAN_MADE_FOLDER);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  let total = 0;
  const packed: PackedScan[] = [];
  for (let at = 0; at < options.pictures.length; at += AT_ONCE) {
    packed.push(
      ...(await Promise.all(
        options.pictures.slice(at, at + AT_ONCE).map(async ({ key, file }) => {
          // No card type: the publisher's pictures already lie the way the app draws them, and they are cut to the card.
          const body = await shrinkToMaxSide(options.read(file));
          const media = sniffImage(body);
          if (!media) throw new Error(`${file} (${key}) is not a JPEG or PNG`);
          const filename = `${key}.${media.extension}`;
          writeFileSync(path.join(dir, filename), body);
          total += body.byteLength;
          return { code: key, filename, folder: FAN_MADE_FOLDER, width: media.width, height: media.height };
        }),
      )),
    );
  }
  const images = path.join(options.root, "src/screens/images");
  writeScanMap(path.join(images, "scan-map.ts"), [...official, ...packed]);
  writeFanMadeList(path.join(images, "fan-made/list.ts"), []);
  writeBundled(path.join(images, "fan-made/bundled.ts"), true);
  options.log.notice(`${packed.length} fan-made pictures (${bytes(total)}) added to the ${official.length} official ones: the next build bundles both and downloads neither`);
  return packed;
}

if (isDirectRun(import.meta.url)) {
  void runScript("pack-full", async (log) => {
    // Fills the cache with each pinned file it lacks, and fails on one that neither the site nor its source gives.
    await loadSourcedFanMade(log);
    await packFull({
      root: path.resolve(import.meta.dirname, "..", ".."),
      pictures: loadFanMadePins().map(({ key, file }) => ({ key, file })),
      read: (file) => new Uint8Array(readFileSync(path.join(PICTURE_CACHE_DIR, file))),
      log,
    });
  });
}
