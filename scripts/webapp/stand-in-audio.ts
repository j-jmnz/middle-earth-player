// Stand-in sound effects and music loops for a web export the smoke checks (`pnpm webapp build --stand-in-audio`). The real files are cut from the player's own copies and only the asset
// mirror holds them (docs/development.md, Asset mirror), so a checkout, a pull request and a run without the mirror's secrets have none, and a release run is the first with them. With
// stand-ins every smoke run bundles a file for every sound slot and every music loop that has no real one, so the page's audio paths (fetch, decode, play, and a loop that is not on the
// device offline) run on every check. A stand-in is a fixed tone in an MP4 container with AAC (stand-in-audio-data.ts, bytes and no ffmpeg), followed by a `free` box that names the file, so
// two files differ (Metro names an asset by its content) and each carries the marker `STAND_IN_MARKER`. They are written into the gitignored asset folders before the export and removed
// after it, so a build that follows (a real export, a phone bundle) never carries one. A deploy refuses an export that holds one (`standInFilesIn`, deploy.ts): the public site plays real audio.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import { MUSIC_LOOPS } from "../../src/ui/sound/music-map.ts";
import { SOUND_SLOTS } from "../../src/ui/sound/slots.ts";
import { MUSIC_PACK_DIR, SOUND_PACK_DIR } from "../data/paths.ts";
import { filesIn } from "./export-files.ts";
import { MUSIC_TONE_BASE64, SOUND_TONE_BASE64 } from "./stand-in-audio-data.ts";

/** What a stand-in's `free` box starts with: the text a scan of an export looks for. */
export const STAND_IN_MARKER = "STAND-IN AUDIO, NOT FOR A DEPLOY: ";

const SOUND_TONE = Buffer.from(SOUND_TONE_BASE64, "base64");
const MUSIC_TONE = Buffer.from(MUSIC_TONE_BASE64, "base64");

/** The folders and the names the app looks for (`<name>.m4a`), with the tone of each. */
type Kind = { dir: string; names: readonly string[]; tone: Buffer };
export const KINDS: readonly Kind[] = [
  { dir: SOUND_PACK_DIR, names: SOUND_SLOTS as readonly string[], tone: SOUND_TONE },
  { dir: MUSIC_PACK_DIR, names: MUSIC_LOOPS as readonly string[], tone: MUSIC_TONE },
];

/** The stand-in for `name`: the tone, then a `free` box (size, type, text) holding the marker and the name. A decoder skips it. */
export function standIn(tone: Buffer, name: string): Buffer {
  const text = Buffer.from(`${STAND_IN_MARKER}${name}`);
  const box = Buffer.alloc(8);
  box.writeUInt32BE(8 + text.length, 0);
  box.write("free", 4, "latin1");
  return Buffer.concat([tone, box, text]);
}

/** Whether `bytes` is a stand-in: it ends with the marker's box. */
export function isStandIn(bytes: Uint8Array): boolean {
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).includes(STAND_IN_MARKER);
}

/** Writes a stand-in for each name that has no file and returns the files it wrote. */
export function writeStandIns(kinds: readonly Kind[] = KINDS): string[] {
  const written: string[] = [];
  for (const { dir, names, tone } of kinds) {
    mkdirSync(dir, { recursive: true });
    for (const name of names) {
      const file = path.join(dir, `${name}.m4a`);
      if (existsSync(file)) continue;
      writeFileSync(file, standIn(tone, name));
      written.push(file);
    }
  }
  return written;
}

/** Removes what `writeStandIns` wrote. */
export function removeStandIns(files: readonly string[]): void {
  for (const file of files) rmSync(file, { force: true });
}

/** The audio files of the export in `dir` that are stand-ins, by path. */
export function standInFilesIn(dir: string): string[] {
  return filesIn(dir)
    .filter((file) => file.path.endsWith(".m4a") && isStandIn(readFileSync(path.join(dir, file.path))))
    .map((file) => file.path);
}
