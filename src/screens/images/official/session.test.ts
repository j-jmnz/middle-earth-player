// The official-picture session (session.ts): a launch reads the folder and fetches by itself only while the stored answer is Download; Download, Pause and Remove keep the answer; a launch's own run does not
// say again that the site lacks a picture, and a download the player asks for does. `officialKey` names the keys a build downloads.
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Failure } from "../fan-made/keep";
import type { Backend } from "../fan-made/run";
import type { OfficialFile } from "./files";
import type { OfficialAnswer } from "./prefs";
import { DONE_LINE, failureLine } from "./words";

const said = vi.hoisted(() => [] as string[]);
vi.mock("../../../ui/announce", () => ({ announce: (line: string) => said.push(line) }));

const row = (key: string, letter: string): OfficialFile => ({ key, name: `${key}.${"0".repeat(32)}.jpg`, sha256: letter.repeat(64), size: 1000, width: 800, height: 1200 });
const ROWS = [row("01001", "a"), row("01001.B", "b")];

afterEach(() => {
  said.length = 0;
  vi.resetModules();
  for (const mocked of ["./list", "./backend", "./prefs"]) vi.doUnmock(mocked);
});

function backend(answers: Record<string, Failure | null> = {}): Backend & { fetches: string[] } {
  const held = new Map<string, number>();
  const fetches: string[] = [];
  return {
    fetches,
    held: () => Promise.resolve(new Map(held)),
    fetch: (sha, size) => {
      fetches.push(sha);
      const failure = answers[sha] ?? null;
      if (failure === null) held.set(sha, size);
      return Promise.resolve(failure);
    },
    remove: (sha) => (held.delete(sha), Promise.resolve()),
    uri: (sha) => `file:///${sha}`,
    free: () => Promise.resolve(null),
  };
}

async function load(options: { rows?: OfficialFile[]; files: Backend | null; stored: OfficialAnswer | null }) {
  vi.resetModules();
  const answers: OfficialAnswer[] = [];
  vi.doMock("./list", () => ({ OFFICIAL_FILES: options.rows ?? ROWS }));
  vi.doMock("./backend", () => ({ officialBackend: options.files }));
  vi.doMock("./prefs", () => ({ bindOfficialPrefs: () => options.stored, answerOfficial: (answer: OfficialAnswer) => answers.push(answer) }));
  const session = await import("./session");
  const available = await import("./available");
  const images = await import("../store");
  return { ...session, ...available, ...images, answers };
}

const idle = async (loaded: { officialQueue: { store: { getState(): { runs: Record<string, { running: boolean }> } } } | null }) =>
  vi.waitFor(() => expect(Object.values(loaded.officialQueue?.store.getState().runs ?? {}).some((run) => run.running)).toBe(false));

describe("the official-picture session", () => {
  it("has no queue and names no key in a build that lists no picture", async () => {
    const files = backend();
    const loaded = await load({ rows: [], files, stored: "download" });
    expect(loaded.officialQueue).toBeNull();
    expect(loaded.officialKey("01001.B")).toBe(false);
    loaded.startOfficial({} as never);
    expect(files.fetches).toEqual([]);
  });

  it("names the keys the build downloads", async () => {
    const loaded = await load({ files: backend(), stored: null });
    expect(loaded.officialKey("01001.B")).toBe(true);
    expect(loaded.officialKey("01002")).toBe(false);
  });

  it("fetches nothing at a launch with no answer or Later, and everything with Download", async () => {
    for (const stored of [null, "later"] as const) {
      const files = backend();
      const loaded = await load({ files, stored });
      loaded.startOfficial({} as never);
      await vi.waitFor(() => expect(loaded.officialQueue?.store.getState().scanned).toBe(true));
      expect(files.fetches).toEqual([]);
    }
    const files = backend();
    const loaded = await load({ files, stored: "download" });
    loaded.startOfficial({} as never);
    loaded.startOfficial({} as never);
    await vi.waitFor(() => expect(loaded.cachedImage("01001.B")).toEqual({ uri: `file:///${"b".repeat(64)}`, width: 800, height: 1200 }));
    expect([...files.fetches].sort()).toEqual(["a".repeat(64), "b".repeat(64)]);
    await vi.waitFor(() => expect(said).toEqual([DONE_LINE]));
  });

  it("does not say at a launch that the site lacks a picture, and says it when the player asks", async () => {
    const files = backend({ ["b".repeat(64)]: "missing" });
    const loaded = await load({ files, stored: "download" });
    loaded.startOfficial({} as never);
    await vi.waitFor(() => expect(loaded.cachedImage("01001")).not.toBeNull());
    await idle(loaded);
    expect(said).toEqual([]);
    loaded.downloadOfficial();
    await vi.waitFor(() => expect(said).toEqual([failureLine("missing")]));
    expect(loaded.answers).toEqual(["download"]);
  });

  it("stores Later on Pause and on Remove, and Remove takes the pictures away", async () => {
    const loaded = await load({ files: backend(), stored: "download" });
    loaded.startOfficial({} as never);
    await vi.waitFor(() => expect(loaded.cachedImage("01001")).not.toBeNull());
    await idle(loaded);
    loaded.pauseOfficial();
    loaded.removeOfficial();
    expect(loaded.answers).toEqual(["later", "later"]);
    await vi.waitFor(() => expect(loaded.cachedImage("01001")).toBeNull());
  });
});
