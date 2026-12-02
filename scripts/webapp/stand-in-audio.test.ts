// The stand-in audio of the web export the smoke checks (stand-in-audio.ts): one file for each name without a real one, the same bytes on each run, none written over a real file, all gone
// after, a marker that tells a deploy it holds one, and tones that decode (with no ffmpeg at build time: the bytes are a constant, pinned here).
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { MUSIC_LOOPS } from "../../src/ui/sound/music-map.ts";
import { SOUND_SLOTS } from "../../src/ui/sound/slots.ts";
import { KINDS, isStandIn, removeStandIns, standIn, standInFilesIn, STAND_IN_MARKER, writeStandIns } from "./stand-in-audio.ts";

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

const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
const [SOUND, MUSIC] = [KINDS[0]!, KINDS[1]!];

// The length in seconds the MP4 says it has: the `mvhd` box holds the timescale and the duration (version 0).
function seconds(bytes: Buffer): number {
  const at = bytes.indexOf("mvhd") + 4;
  return bytes.readUInt32BE(at + 4 + 8 + 4) / bytes.readUInt32BE(at + 4 + 8);
}

describe("the stand-in audio", () => {
  it("covers every sound slot and every music loop", () => {
    expect(KINDS.flatMap((kind) => kind.names)).toEqual([...SOUND_SLOTS, ...MUSIC_LOOPS]);
  });

  it("is two pinned tones in an MP4 container, a sound under a second and a loop over ten (a loop is longer than 10 s in web-audio.ts)", () => {
    expect(sha256(SOUND.tone)).toBe("2efa86c747f0602ac42a73110441a381c53628251e2d4913ccd350cef3021e9c");
    expect(sha256(MUSIC.tone)).toBe("a7a115cc90612b423632f5467eed6c6524e4c6f73d3fff9a50d37cc46f3cb814");
    for (const { tone } of KINDS) expect(tone.subarray(4, 8).toString()).toBe("ftyp");
    expect(seconds(SOUND.tone)).toBeCloseTo(0.3, 1);
    expect(seconds(MUSIC.tone)).toBeCloseTo(12, 1);
  });

  it("makes a file of its own for each name, the same on each run, ending in a box that holds the marker", () => {
    const a = standIn(SOUND.tone, "a");
    expect(standIn(SOUND.tone, "a").equals(a)).toBe(true);
    expect(standIn(SOUND.tone, "b").equals(a)).toBe(false);
    expect(a.subarray(0, SOUND.tone.length).equals(SOUND.tone)).toBe(true);
    const box = a.subarray(SOUND.tone.length);
    expect(box.readUInt32BE(0)).toBe(box.length);
    expect(box.subarray(4, 8).toString("latin1")).toBe("free");
    expect(box.subarray(8).toString()).toBe(`${STAND_IN_MARKER}a`);
    expect(isStandIn(a)).toBe(true);
    expect(isStandIn(SOUND.tone)).toBe(false);
  });

  it.skipIf(!hasFfmpeg)("decodes: the tone and a stand-in made of it", () => {
    const dir = scratch();
    for (const [name, bytes] of [["tone-sound", SOUND.tone], ["tone-music", MUSIC.tone], ["stand-in", standIn(MUSIC.tone, "x")]] as const) {
      const file = path.join(dir, `${name}.m4a`);
      writeFileSync(file, bytes);
      const run = spawnSync("ffmpeg", ["-v", "error", "-i", file, "-f", "null", "-"], { encoding: "utf8" });
      expect(run.stderr, name).toBe("");
      expect(run.status, name).toBe(0);
    }
  });

  it("writes a file for each name that has none, leaves a real file alone and removes only what it wrote", () => {
    const dir = scratch();
    const kinds = [{ dir, names: ["a", "b"], tone: SOUND.tone }];
    writeFileSync(path.join(dir, "a.m4a"), "real");
    const written = writeStandIns(kinds);
    expect(written).toEqual([path.join(dir, "b.m4a")]);
    expect(readFileSync(path.join(dir, "a.m4a"), "utf8")).toBe("real");
    expect(isStandIn(readFileSync(written[0]!))).toBe(true);
    removeStandIns(written);
    expect(existsSync(path.join(dir, "b.m4a"))).toBe(false);
    expect(existsSync(path.join(dir, "a.m4a"))).toBe(true);
  });

  it("finds the stand-ins in an export by their audio files, and no real audio", () => {
    const dir = scratch();
    mkdirSync(path.join(dir, "assets", "music"), { recursive: true });
    writeFileSync(path.join(dir, "assets", "music", "loop.abc.m4a"), standIn(MUSIC.tone, "loop"));
    writeFileSync(path.join(dir, "assets", "music", "real.def.m4a"), MUSIC.tone);
    writeFileSync(path.join(dir, "notes.txt"), STAND_IN_MARKER);
    expect(standInFilesIn(dir)).toEqual(["assets/music/loop.abc.m4a"]);
  });
});
