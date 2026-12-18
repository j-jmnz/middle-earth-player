// Keeping one fan-made picture (keep.ts) with a fake disk: a good picture is kept, and each failure (offline, a 404, a bad hash, a full disk, a read that fails) leaves no part file and no kept file.
import { describe, expect, it } from "vitest";

import { failureOf, keepPicture, partOf, type Disk } from "./keep";

const SHA = "a".repeat(64);

function fakeDisk(over: Partial<Disk> = {}): { disk: Disk; files: Set<string>; calls: string[] } {
  const files = new Set<string>();
  const calls: string[] = [];
  const disk: Disk = {
    download: (url, part) => {
      calls.push(`download ${url}`);
      files.add(part);
      return Promise.resolve();
    },
    size: () => Promise.resolve(100),
    digest: () => Promise.resolve(SHA),
    settle: (part, sha) => {
      files.delete(part);
      files.add(sha);
      return Promise.resolve();
    },
    discard: (part) => {
      files.delete(part);
      return Promise.resolve();
    },
    ...over,
  };
  return { disk, files, calls };
}

describe("keepPicture", () => {
  it("keeps a picture whose hash matches, under its hash, with no part file left", async () => {
    const { disk, files, calls } = fakeDisk();
    expect(await keepPicture(disk, SHA, `https://ringsplayer.app/fan-made/${SHA}`, 100)).toBeNull();
    expect([...files]).toEqual([SHA]);
    expect(calls).toEqual([`download https://ringsplayer.app/fan-made/${SHA}`]);
  });

  it("does not keep a picture whose hash differs", async () => {
    const { disk, files } = fakeDisk({ digest: () => Promise.resolve("b".repeat(64)) });
    expect(await keepPicture(disk, SHA, "u", 100)).toBe("damaged");
    expect([...files]).toEqual([]);
  });

  const downloads: [string, Error, string][] = [
    ["offline", new Error("Network request failed"), "offline"],
    ["a 404", new Error("Request failed: HTTP 404"), "missing"],
    ["a 410", new Error("Download failed, status: 410"), "missing"],
    ["a 500", new Error("HTTP 500"), "failed"],
    ["a full disk", new Error("write failed: ENOSPC: no space left on device"), "no-room"],
  ];
  it.each(downloads)("leaves nothing after a download that ends in %s", async (_name, error, failure) => {
    const { disk, files } = fakeDisk({
      download: (_url, part) => {
        files.add(part);
        return Promise.reject(error);
      },
    });
    expect(await keepPicture(disk, SHA, "u", 100)).toBe(failure);
    expect([...files]).toEqual([]);
  });

  it("leaves nothing when the file cannot be read or moved, and says no room for a full disk", async () => {
    const unreadable = fakeDisk({ digest: () => Promise.reject(new Error("read failed")) });
    expect(await keepPicture(unreadable.disk, SHA, "u", 100)).toBe("failed");
    expect([...unreadable.files]).toEqual([]);
    const full = fakeDisk({ settle: () => Promise.reject(new Error("ENOSPC")) });
    expect(await keepPicture(full.disk, SHA, "u", 100)).toBe("no-room");
    expect([...full.files]).toEqual([]);
    // A move that fails on a network-looking message is not the network's failure: the file had arrived.
    const odd = fakeDisk({ settle: () => Promise.reject(new Error("Network request failed")) });
    expect(await keepPicture(odd.disk, SHA, "u", 100)).toBe("failed");
  });

  it("names the part file by its hash and reads a failure from a message or a string", () => {
    expect(partOf(SHA)).toBe(`${SHA}.part`);
    expect(failureOf("HTTP 404")).toBe("missing");
    expect(failureOf(undefined)).toBe("offline");
  });

  it("reads a status the caller names as absent as a missing picture, and leaves the default to 404 and 410", async () => {
    expect(failureOf("HTTP 403")).toBe("failed");
    expect(failureOf("HTTP 403", [403, 404, 410])).toBe("missing");
    expect(failureOf("HTTP 500", [403, 404, 410])).toBe("failed");
    const { disk, files } = fakeDisk({ download: () => Promise.reject(new Error("HTTP 403")) });
    expect(await keepPicture(disk, SHA, "u", 100, [403])).toBe("missing");
    expect(await keepPicture(disk, SHA, "u", 100)).toBe("failed");
    expect([...files]).toEqual([]);
  });
});
