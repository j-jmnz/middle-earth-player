// The fan-made session (session.ts) and its gate (available.ts): in a build that lists no fan-made picture (every checkout until the pack runs) nothing is offered and nothing is read; in one that does, a launch
// reads the folder and makes no request, the Collection's change stops a publisher whose last set went off, and a set that is on shows its pictures in the image store.
import { afterEach, describe, expect, it, vi } from "vitest";

import type { FanMadeFile } from "./files";
import type { Backend } from "./run";

const said = vi.hoisted(() => [] as string[]);
vi.mock("../../../ui/announce", () => ({ announce: (line: string) => said.push(line) }));

const ROW: FanMadeFile = { key: "123", publisher: "alep", sha256: "a".repeat(64), size: 1000, width: 750, height: 1050 };

afterEach(() => {
  said.length = 0;
  vi.resetModules();
  vi.doUnmock("./list");
  vi.doUnmock("./backend");
  vi.unstubAllEnvs();
});

async function load(options: { rows: FanMadeFile[]; backend: Backend | null; webApp?: boolean }) {
  vi.resetModules();
  vi.doMock("./list", () => ({ FAN_MADE_FILES: options.rows }));
  vi.doMock("./backend", () => ({ fanBackend: options.backend }));
  if (options.webApp) vi.stubEnv("EXPO_PUBLIC_WEBAPP", "1");
  const available = await import("./available");
  const session = await import("./session");
  const images = await import("../store");
  const collection = await import("../../collection/store");
  return { ...available, ...session, ...images, ...collection };
}

const backend = (held: [string, number][] = []): Backend & { fetches: string[] } => {
  const fetches: string[] = [];
  return { fetches, held: () => Promise.resolve(new Map(held)), fetch: (sha) => (fetches.push(sha), Promise.resolve(null)), remove: () => Promise.resolve(), uri: (sha) => `file:///${sha}`, free: () => Promise.resolve(null) };
};

describe("the fan-made session", () => {
  it("is off in a build that lists no picture: no queue, nothing offered, and starting reads nothing", async () => {
    const files = backend();
    const loaded = await load({ rows: [], backend: files });
    expect(loaded.fanMadeDownloads()).toBe(false);
    expect(loaded.fanMadeQueue).toBeNull();
    loaded.startFanMade();
    expect(files.fetches).toEqual([]);
  });

  it("is off with no backend (the browser dev build, tests) and in the web app, which has its own queue", async () => {
    expect((await load({ rows: [ROW], backend: null })).fanMadeDownloads()).toBe(false);
    expect((await load({ rows: [ROW], backend: backend(), webApp: true })).fanMadeDownloads()).toBe(false);
  });

  it("reads the folder at launch, shows what is held, makes no request and does not touch a picture that is not held", async () => {
    const files = backend([[ROW.sha256, 1000]]);
    const loaded = await load({ rows: [ROW], backend: files });
    expect(loaded.fanMadeDownloads()).toBe(true);
    loaded.startFanMade();
    loaded.startFanMade();
    await vi.waitFor(() => expect(loaded.cachedImage("123")).toEqual({ uri: `file:///${ROW.sha256}`, width: 750, height: 1050 }));
    expect(files.fetches).toEqual([]);
  });

  it("downloads only on a start, and only for a publisher with a set on in the Collection", async () => {
    const files = backend();
    const loaded = await load({ rows: [ROW], backend: files });
    loaded.startFanMade();
    await loaded.fanMadeQueue?.start("alep");
    expect(files.fetches).toEqual([]);
    loaded.collectionStore.setState({ publishersOn: new Set(["alep"]) });
    await loaded.fanMadeQueue?.start("alep");
    expect(files.fetches).toEqual([ROW.sha256]);
    expect(loaded.cachedImage("123")?.uri).toBe(`file:///${ROW.sha256}`);
    await loaded.fanMadeQueue?.remove("alep");
    expect(loaded.cachedImage("123")).toBeNull();
  });

  it("says a run that ended by itself aloud: its failure line, or that the pictures are ready", async () => {
    const files = backend();
    const loaded = await load({ rows: [ROW], backend: files });
    loaded.startFanMade();
    loaded.collectionStore.setState({ publishersOn: new Set(["alep"]) });
    await loaded.fanMadeQueue?.start("alep");
    expect(said).toEqual(["Fan-made pictures downloaded. They are ready offline."]);
    said.length = 0;
    const failing = { ...backend(), fetch: () => Promise.resolve("offline" as const) };
    const second = await load({ rows: [ROW], backend: failing });
    second.startFanMade();
    second.collectionStore.setState({ publishersOn: new Set(["alep"]) });
    await second.fanMadeQueue?.start("alep");
    expect(said).toEqual(["No connection to the site. Try again when you are online."]);
  });
});
