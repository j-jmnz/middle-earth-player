// The stand-in audio of the seeded test export (stand-in-audio.ts): one file for each name without a real one, the same bytes on each run, none written over a real file, and all gone after.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { MUSIC_LOOPS } from "../../src/ui/sound/music-map.ts";
import { SOUND_SLOTS } from "../../src/ui/sound/slots.ts";
import { KINDS, removeStandIns, writeStandIns } from "./stand-in-audio.ts";

const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;
const dirs: string[] = [];
const scratch = () => {
  const dir = mkdtempSync(path.join(tmpdir(), "stand-in-"));
  dirs.push(dir);
  return dir;
};
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe("the stand-in audio", () => {
  it("covers every sound slot and every music loop, music longer than a sound", () => {
    expect(KINDS.flatMap((kind) => kind.names)).toEqual([...SOUND_SLOTS, ...MUSIC_LOOPS]);
    expect(KINDS[1]!.seconds).toBeGreaterThan(KINDS[0]!.seconds);
  });

  it.skipIf(!hasFfmpeg)("writes the same MP4 audio on each run, leaves a real file alone and removes only what it wrote", () => {
    const [first, second] = [scratch(), scratch()];
    const kinds = [{ dir: first, names: ["a", "b"], seconds: 0.3 }];
    writeFileSync(path.join(first, "a.m4a"), "real");
    const written = writeStandIns(kinds);
    expect(written).toEqual([path.join(first, "b.m4a")]);
    expect(readFileSync(path.join(first, "a.m4a"), "utf8")).toBe("real");
    const body = readFileSync(written[0]!);
    expect(body.subarray(4, 8).toString()).toBe("ftyp");
    writeStandIns([{ dir: second, names: ["a", "b"], seconds: 0.3 }]);
    expect(readFileSync(path.join(second, "b.m4a")).equals(body)).toBe(true);
    expect(readFileSync(path.join(second, "a.m4a")).equals(body)).toBe(false);
    removeStandIns(written);
    expect(existsSync(path.join(first, "b.m4a"))).toBe(false);
    expect(existsSync(path.join(first, "a.m4a"))).toBe(true);
  });
});
