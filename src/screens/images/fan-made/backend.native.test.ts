// The phone's backend (backend.native.ts) over an in-memory stand-in for expo-file-system: a picture is downloaded to a part file, checked against its hash and renamed to it; a wrong hash, a 404, no network and a
// full disk leave no file; reading the folder deletes part files and strays; Remove deletes; the address asked is the site's fan-made address and no other.
import { createHash } from "node:crypto";

import { beforeEach, describe, expect, it, vi } from "vitest";

const disk = vi.hoisted(() => ({ files: new Map<string, Uint8Array>(), dirs: new Set<string>(), body: new Uint8Array(), failure: null as Error | null, asked: [] as string[], excluded: [] as string[] }));

vi.mock("image-backup-exclusion", () => ({ excludeImageDirectoryFromBackup: (uri: string) => disk.excluded.push(uri) }));
vi.mock("expo-file-system", () => {
  class Directory {
    uri: string;
    constructor(parent: { uri: string } | string, name?: string) {
      this.uri = `${typeof parent === "string" ? parent : parent.uri}${name ? `${name}/` : ""}`;
    }
    get exists(): boolean {
      return disk.dirs.has(this.uri);
    }
    create(): void {
      disk.dirs.add(this.uri);
    }
    list(): File[] {
      return [...disk.files.keys()].filter((uri) => uri.startsWith(this.uri)).map((uri) => new File(uri));
    }
  }
  class File {
    uri: string;
    constructor(parent: { uri: string } | string, name?: string) {
      this.uri = name === undefined ? (parent as string) : `${(parent as { uri: string }).uri}${name}`;
    }
    get name(): string {
      return this.uri.slice(this.uri.lastIndexOf("/") + 1);
    }
    get exists(): boolean {
      return disk.files.has(this.uri);
    }
    get size(): number {
      return disk.files.get(this.uri)?.length ?? 0;
    }
    delete(): void {
      disk.files.delete(this.uri);
    }
    rename(name: string): void {
      const bytes = disk.files.get(this.uri);
      if (!bytes) throw new Error("no such file");
      disk.files.delete(this.uri);
      this.uri = `${this.uri.slice(0, this.uri.lastIndexOf("/") + 1)}${name}`;
      disk.files.set(this.uri, bytes);
    }
    digest(): Promise<string> {
      return Promise.resolve(createHash("sha256").update(disk.files.get(this.uri) ?? new Uint8Array()).digest("hex").toUpperCase());
    }
    static downloadFileAsync(url: string, destination: File): Promise<File> {
      disk.asked.push(url);
      if (disk.failure) return Promise.reject(disk.failure);
      disk.files.set(destination.uri, disk.body);
      return Promise.resolve(destination);
    }
  }
  return { Directory, File, Paths: { document: { uri: "file:///docs/" }, availableDiskSpace: 5_000_000_000 } };
});

const BODY = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
const SHA = createHash("sha256").update(BODY).digest("hex");
const FOLDER = "file:///docs/fan-made/";

beforeEach(() => {
  vi.resetModules();
  disk.files.clear();
  disk.dirs.clear();
  disk.asked.length = 0;
  disk.excluded.length = 0;
  disk.body = BODY;
  disk.failure = null;
});

const load = async () => (await import("./backend.native")).fanBackend;

describe("the phone's fan-made backend", () => {
  it("keeps a picture that matches its hash under its hash, asks only its address and leaves no part file", async () => {
    const backend = await load();
    expect(await backend.fetch(SHA, BODY.length)).toBeNull();
    expect(disk.asked).toEqual([`https://ringsplayer.app/fan-made/${SHA}`]);
    expect([...disk.files.keys()]).toEqual([`${FOLDER}${SHA}`]);
    expect(backend.uri(SHA)).toBe(`${FOLDER}${SHA}`);
    expect(await backend.held()).toEqual(new Map([[SHA, BODY.length]]));
    expect(disk.excluded).toEqual([FOLDER]);
  });

  it("keeps nothing for a body of another hash", async () => {
    disk.body = new Uint8Array([9, 9, 9]);
    expect(await (await load()).fetch(SHA, BODY.length)).toBe("damaged");
    expect([...disk.files.keys()]).toEqual([]);
  });

  it("keeps nothing for a file larger than its listed size, though its hash matches", async () => {
    const backend = await load();
    expect(await backend.fetch(SHA, BODY.length - 1)).toBe("damaged");
    expect([...disk.files.keys()]).toEqual([]);
  });

  it("builds no file name from anything but a hash", async () => {
    const backend = await load();
    disk.files.set(`${FOLDER}secret`, BODY);
    expect(await backend.fetch("../../x", 10)).toBe("failed");
    expect(disk.asked).toEqual([]);
    await backend.remove("secret");
    expect(disk.files.has(`${FOLDER}secret`)).toBe(true);
    expect(() => backend.uri("../x")).toThrow();
  });

  const failures: [string, Error, string][] = [
    ["a 404", new Error("Download failed: HTTP 404"), "missing"],
    ["no network", new Error("Network request failed"), "offline"],
    ["a full disk", new Error("ENOSPC: no space left on device"), "no-room"],
  ];
  it.each(failures)("keeps nothing and says why for %s", async (_name, error, failure) => {
    disk.failure = error;
    expect(await (await load()).fetch(SHA, BODY.length)).toBe(failure);
    expect([...disk.files.keys()]).toEqual([]);
  });

  it("deletes a part file and any stray when it reads the folder, and keeps whole files", async () => {
    const backend = await load();
    await backend.held();
    disk.files.set(`${FOLDER}${SHA}`, BODY);
    disk.files.set(`${FOLDER}${"b".repeat(64)}.part`, new Uint8Array([1]));
    disk.files.set(`${FOLDER}notes.txt`, new Uint8Array([1]));
    expect(await backend.held()).toEqual(new Map([[SHA, BODY.length]]));
    expect([...disk.files.keys()]).toEqual([`${FOLDER}${SHA}`]);
  });

  it("removes a file and reports the free space", async () => {
    const backend = await load();
    await backend.fetch(SHA, BODY.length);
    await backend.remove(SHA);
    await backend.remove("c".repeat(64));
    expect([...disk.files.keys()]).toEqual([]);
    expect(await backend.free()).toBe(5_000_000_000);
  });
});

// The official pictures' backend is the same folder code over its own folder and address (../official/backend.native.ts).
describe("the phone's official backend", () => {
  const NAME = `01001.${"0".repeat(32)}.jpg`;
  const PICTURES = "file:///docs/pictures/";
  const loadOfficial = async (size = BODY.length) => {
    vi.doMock("../official/list", () => ({ OFFICIAL_FILES: [{ key: "01001", name: NAME, sha256: SHA, size, width: 1, height: 1 }] }));
    return (await import("../official/backend.native")).officialBackend;
  };

  it("asks a listed picture at its site name, keeps it under its hash in its own folder, and never asks for a hash the list does not name", async () => {
    const backend = await loadOfficial();
    expect(await backend.fetch(SHA, BODY.length)).toBeNull();
    expect(disk.asked).toEqual([`https://ringsplayer.app/assets/assets/scans/${NAME}`]);
    expect([...disk.files.keys()]).toEqual([`${PICTURES}${SHA}`]);
    expect(disk.excluded).toEqual([PICTURES]);
    expect(await backend.fetch("b".repeat(64), 10)).toBe("failed");
    expect(disk.asked).toHaveLength(1);
  });

  it("takes a listed file's size from the list when it reads the folder", async () => {
    const backend = await loadOfficial(4242);
    disk.files.set(`${PICTURES}${SHA}`, BODY);
    disk.files.set(`${PICTURES}${"c".repeat(64)}`, new Uint8Array([1, 2]));
    expect(await backend.held()).toEqual(
      new Map([
        [SHA, 4242],
        ["c".repeat(64), 2],
      ]),
    );
  });
});
