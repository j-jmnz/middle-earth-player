// Stand-in sound effects and music loops for the seeded test export (`pnpm webapp build --e2e`). The real files are cut from the player's own copies and only the asset mirror holds them
// (docs/development.md, Asset mirror), so a checkout, a pull request and this smoke have none, and the release run is the first with them. With stand-ins every smoke run bundles a
// file for every sound slot and every music loop that has no real one, so the page's audio paths (fetch, decode, play, and a loop that is not on the device offline) run on every
// check. Short sine tones in an MP4 container with AAC, as the real files are, made byte for byte the same on each run. They are written into the gitignored asset folders before the
// export and removed after it, so a build that follows (a real export, a phone bundle) never carries one. Never used for the real web export.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";

import { MUSIC_LOOPS } from "../../src/ui/sound/music-map.ts";
import { SOUND_SLOTS } from "../../src/ui/sound/slots.ts";
import { MUSIC_PACK_DIR, SOUND_PACK_DIR } from "../data/paths.ts";

// A loop is longer than any sound effect (src/ui/web/web-audio.ts, LOOP_SECONDS), and a sound effect is a fraction of a second.
const SOUND_SECONDS = 0.3;
const MUSIC_SECONDS = 12;

/** Writes one file's tone: a pitch of its own, so two files differ. The muxer needs a file it can seek in. */
function tone(file: string, index: number, seconds: number): boolean {
  const run = spawnSync(
    "ffmpeg",
    ["-v", "error", "-y", "-f", "lavfi", "-i", `sine=frequency=${220 + index * 20}:sample_rate=44100:duration=${seconds}`, "-ac", "2", "-c:a", "aac", "-b:a", "24k", "-fflags", "+bitexact", "-flags:a", "+bitexact", "-f", "ipod", "-movflags", "+faststart", file],
    { maxBuffer: 16 * 1024 * 1024 },
  );
  return run.status === 0 && existsSync(file);
}

/** The folders and the names the app looks for (`<name>.m4a`), with the length of each. */
type Kind = { dir: string; names: readonly string[]; seconds: number };
export const KINDS: readonly Kind[] = [
  { dir: SOUND_PACK_DIR, names: SOUND_SLOTS as readonly string[], seconds: SOUND_SECONDS },
  { dir: MUSIC_PACK_DIR, names: MUSIC_LOOPS as readonly string[], seconds: MUSIC_SECONDS },
];

/** Writes a stand-in for each name that has no file and returns the files it wrote; throws when ffmpeg cannot make one. */
export function writeStandIns(kinds: readonly Kind[] = KINDS): string[] {
  const written: string[] = [];
  for (const { dir, names, seconds } of kinds) {
    mkdirSync(dir, { recursive: true });
    names.forEach((name, index) => {
      const file = path.join(dir, `${name}.m4a`);
      if (existsSync(file)) return;
      if (!tone(file, index, seconds)) {
        removeStandIns([...written, file]);
        throw new Error(`ffmpeg could not make the stand-in ${file}; install ffmpeg (the real packs need it as well)`);
      }
      written.push(file);
    });
  }
  return written;
}

/** Removes what `writeStandIns` wrote. */
export function removeStandIns(files: readonly string[]): void {
  for (const file of files) rmSync(file, { force: true });
}
