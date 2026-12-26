// The Italian-picture session (session.ts): nothing is offered without rows or a backend; a launch reads the folder, publishes what is held under `it:<key>` and makes no request; Download fetches the whole list, passes
// over a file the bucket lacks or whose bytes changed and says once how many; Remove withdraws only the Italian entries, never the English ones.
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Failure } from "../fan-made/keep";
import type { Backend } from "../fan-made/run";
import type { ItalianFile, PreparedFile } from "./files";

const said = vi.hoisted(() => [] as string[]);
vi.mock("../../../ui/announce", () => ({ announce: (line: string) => said.push(line) }));

const row = (key: string, letter: string): ItalianFile => ({ key, path: `01/${key.replace(".B", "B")}.jpg`, sha256: letter.repeat(64), size: 1000, width: 546, height: 781 });
const ROWS = [row("01001", "a"), row("01119.B", "b"), row("01003", "c")];

afterEach(() => {
  said.length = 0;
  vi.resetModules();
  for (const mocked of ["./it", "./es", "./de", "./backend"]) vi.doUnmock(mocked);
  vi.unstubAllEnvs();
});

function backend(answers: Record<string, Failure | null> = {}, held: [string, number][] = []): Backend & { fetches: string[] } {
  const disk = new Map<string, number>(held);
  const fetches: string[] = [];
  return {
    fetches,
    held: () => Promise.resolve(new Map(disk)),
    fetch: (sha) => {
      fetches.push(sha);
      const failure = answers[sha] ?? null;
      if (failure === null) disk.set(sha, 1000);
      return Promise.resolve(failure);
    },
    remove: (sha) => (disk.delete(sha), Promise.resolve()),
    uri: (sha) => `file:///pictures-it/${sha}`,
    free: () => Promise.resolve(null),
  };
}

async function load(options: { rows?: ItalianFile[]; backend: Backend | null; webApp?: boolean; spanish?: Backend; german?: Backend; spanishRows?: PreparedFile[]; germanRows?: PreparedFile[] }) {
  vi.resetModules();
  vi.doMock("./it", () => ({ ITALIAN_FILES: options.rows ?? ROWS }));
  vi.doMock("./es", () => ({ SPANISH_FILES: options.spanishRows ?? [] }));
  vi.doMock("./de", () => ({ GERMAN_FILES: options.germanRows ?? [] }));
  vi.doMock("./backend", () => ({ languageBackends: options.backend ? { it: options.backend, es: options.spanish ?? options.backend, de: options.german ?? options.backend } : {} }));
  if (options.webApp) vi.stubEnv("EXPO_PUBLIC_WEBAPP", "1");
  const available = await import("./available");
  const session = await import("./session");
  const images = await import("../store");
  const { tableSettings } = await import("../../../ui/table-settings");
  return { ...available, ...session, ...images, tableSettings };
}

describe("the picture language", () => {
  const HELD: [string, number][] = [["b".repeat(64), 1000]];

  it("is the first language on the device until the player chooses, and a choice downloads nothing and redraws the table", async () => {
    const files = backend({}, HELD);
    const loaded = await load({ backend: files });
    const chosen = () => loaded.tableSettings.getState().settings.pictureLanguage;
    loaded.startLanguage();
    const held = () => loaded.languageQueue?.store.getState().held ?? new Map();
    await vi.waitFor(() => expect(loaded.shownPictureLanguage(chosen(), held())).toBe("it"));
    const { revision } = loaded.imageSnapshotView();
    loaded.choosePictureLanguage("en");
    expect(loaded.shownPictureLanguage(chosen(), held())).toBe("en");
    expect(loaded.imageSnapshotView().revision).toBe(revision + 1);
    expect(loaded.tableSettings.getState().settings.language).toBe("en");
    expect(files.fetches).toEqual([]);
  });

  it("follows Download, stays on Resume, and is English again when its pictures are removed", async () => {
    const loaded = await load({ backend: backend({}, HELD) });
    const chosen = () => loaded.tableSettings.getState().settings.pictureLanguage;
    loaded.startLanguage();
    await vi.waitFor(() => expect(loaded.languageQueue?.store.getState().scanned).toBe(true));
    loaded.downloadLanguage("it");
    expect(chosen()).toBe("it");
    loaded.pauseLanguage("it");
    loaded.choosePictureLanguage("en");
    loaded.resumeLanguage("it");
    expect(chosen()).toBe("en");
    loaded.choosePictureLanguage("it");
    await loaded.removeLanguage("it");
    expect(chosen()).toBe("en");
  });
});

describe("the Italian session", () => {
  it("is off with no rows and with no backend, and the web app downloads in the page", async () => {
    const files = backend();
    const empty = await load({ rows: [], backend: files });
    expect(empty.languagePictures()).toBe(false);
    expect(empty.languageQueue).toBeNull();
    empty.startLanguage();
    expect((await load({ backend: null })).languagePictures()).toBe(false);
    const web = await load({ backend: backend(), webApp: true });
    expect(web.languagePictures()).toBe(true);
    expect(web.languageQueue).not.toBeNull();
    expect(files.fetches).toEqual([]);
  });

  it("publishes a held picture under it:<key> at launch, makes no request and leaves the English key alone", async () => {
    const files = backend({}, [["b".repeat(64), 1000]]);
    const loaded = await load({ backend: files });
    loaded.publishCachedImage("01119.B", { uri: "english", width: 1, height: 1 });
    loaded.startLanguage();
    loaded.startLanguage();
    await vi.waitFor(() => expect(loaded.cachedImage("it:01119.B")).toEqual({ uri: `file:///pictures-it/${"b".repeat(64)}`, width: 546, height: 781 }));
    expect(loaded.cachedImage("it:01001")).toBeNull();
    expect(loaded.cachedImage("01119.B")?.uri).toBe("english");
    expect(files.fetches).toEqual([]);
  });

  it("deletes a held file the list no longer names", async () => {
    const files = backend({}, [["f".repeat(64), 1000]]);
    const loaded = await load({ backend: files });
    loaded.startLanguage();
    await vi.waitFor(() => expect(loaded.languageQueue?.store.getState().scanned).toBe(true));
    expect(loaded.languageQueue?.store.getState().held.size).toBe(0);
  });

  it("downloads only on Download, publishes each picture under it:<key> and says the run is done", async () => {
    const files = backend();
    const loaded = await load({ backend: files });
    loaded.startLanguage();
    await loaded.languageQueue?.scan();
    expect(files.fetches).toEqual([]);
    loaded.downloadLanguage("it");
    await vi.waitFor(() => expect(said).toHaveLength(1));
    expect(files.fetches.sort()).toEqual(["a".repeat(64), "b".repeat(64), "c".repeat(64)]);
    for (const key of ["01001", "01119.B", "01003"]) expect(loaded.cachedImage(`it:${key}`)?.uri).toContain("file:///pictures-it/");
    expect(loaded.cachedImage("01001")).toBeNull();
    expect(said[0]).toMatch(/downloaded and ready offline/);
  });

  it("passes over a file the bucket lacks and a file whose bytes changed, keeps the rest and says once how many", async () => {
    const files = backend({ ["a".repeat(64)]: "missing", ["c".repeat(64)]: "damaged" });
    const loaded = await load({ backend: files });
    loaded.startLanguage();
    await loaded.languageQueue?.scan();
    loaded.downloadLanguage("it");
    await vi.waitFor(() => expect(said).toHaveLength(1));
    expect(files.fetches.sort()).toEqual(["a".repeat(64), "b".repeat(64), "c".repeat(64)]);
    expect(loaded.cachedImage("it:01119.B")).not.toBeNull();
    expect(loaded.cachedImage("it:01001")).toBeNull();
    expect(loaded.cachedImage("it:01003")).toBeNull();
    expect(said[0]).toContain("2 pictures were not available");
    expect(loaded.languageQueue?.store.getState().runs["language:it"]).toEqual({ running: false, paused: false, failure: "missing" });
  });

  it("stops the run on a failure that is not a missing or a changed file", async () => {
    const loaded = await load({ backend: backend({ ["a".repeat(64)]: "offline", ["b".repeat(64)]: "offline", ["c".repeat(64)]: "offline" }) });
    loaded.startLanguage();
    await loaded.languageQueue?.scan();
    loaded.downloadLanguage("it");
    await vi.waitFor(() => expect(said).toHaveLength(1));
    expect(loaded.languageQueue?.store.getState().runs["language:it"]?.failure).toBe("offline");
  });

  it("Remove withdraws the Italian entries and keeps the English ones", async () => {
    const loaded = await load({ backend: backend() });
    loaded.publishCachedImage("01001", { uri: "english", width: 1, height: 1 });
    loaded.startLanguage();
    await loaded.languageQueue?.scan();
    loaded.downloadLanguage("it");
    await vi.waitFor(() => expect(said).toHaveLength(1));
    expect(loaded.cachedImage("it:01001")).not.toBeNull();
    loaded.removeLanguage("it");
    await vi.waitFor(() => expect(loaded.cachedImage("it:01001")).toBeNull());
    expect(loaded.cachedImage("01001")?.uri).toBe("english");
  });
});

// A Spanish and a German list beside the Italian one: each language is a group of the one queue, with its own folder and its own entries in the image store.
const prepared = (key: string, letter: string): PreparedFile => ({ key, sha256: letter.repeat(64), size: 1000, width: 336, height: 480 });

describe("the Spanish and German sessions", () => {
  const SPANISH = [prepared("01001", "d"), prepared("01001.B", "e")];
  const GERMAN = [prepared("01001", "f")];

  it("offers a language only when its list has a row and a backend is there", async () => {
    const none = await load({ backend: backend() });
    expect(none.offeredLanguages()).toEqual(["it"]);
    const some = await load({ backend: backend(), spanishRows: SPANISH });
    expect(some.offeredLanguages()).toEqual(["it", "es"]);
    const spanishOnly = await load({ rows: [], backend: backend(), spanishRows: SPANISH, germanRows: GERMAN });
    expect(spanishOnly.offeredLanguages()).toEqual(["es", "de"]);
    expect((await load({ rows: [], backend: null, spanishRows: SPANISH })).languagePictures()).toBe(false);
  });

  it("downloads each language by itself under es:<key> and de:<key>, and Remove takes only that language's entries", async () => {
    const italian = backend();
    const spanish = backend();
    const german = backend();
    const loaded = await load({ backend: italian, spanish, german, spanishRows: SPANISH, germanRows: GERMAN });
    loaded.startLanguage();
    await loaded.languageQueue?.scan();
    loaded.downloadLanguage("es");
    await vi.waitFor(() => expect(said).toHaveLength(1));
    expect(said[0]).toBe("Spanish card pictures downloaded and ready offline.");
    // The one hash of each list goes to its own language's backend: the queue is over the three lists.
    expect(spanish.fetches.sort()).toEqual(["d".repeat(64), "e".repeat(64)]);
    expect(italian.fetches).toEqual([]);
    expect(german.fetches).toEqual([]);
    expect(loaded.cachedImage("es:01001")).not.toBeNull();
    expect(loaded.cachedImage("es:01001.B")).not.toBeNull();
    expect(loaded.cachedImage("it:01001")).toBeNull();
    expect(loaded.cachedImage("de:01001")).toBeNull();
    loaded.downloadLanguage("de");
    await vi.waitFor(() => expect(said).toHaveLength(2));
    expect(said[1]).toBe("German card pictures downloaded and ready offline.");
    expect(loaded.cachedImage("de:01001")).not.toBeNull();
    await loaded.removeLanguage("es");
    expect(loaded.cachedImage("es:01001")).toBeNull();
    expect(loaded.cachedImage("de:01001")).not.toBeNull();
    expect(loaded.languageHeldBytes()).toBe(1000);
    await loaded.removeLanguages();
    expect(loaded.cachedImage("de:01001")).toBeNull();
    expect(loaded.languageHeldBytes()).toBe(0);
  });

  it("passes over a Spanish picture the site lacks and says so in Spanish's own line", async () => {
    const loaded = await load({ rows: [], backend: backend(), spanish: backend({ ["d".repeat(64)]: "missing" }), spanishRows: SPANISH });
    loaded.startLanguage();
    await loaded.languageQueue?.scan();
    loaded.downloadLanguage("es");
    await vi.waitFor(() => expect(said).toHaveLength(1));
    expect(said[0]).toContain("Spanish card pictures downloaded. One picture was not available");
    expect(loaded.cachedImage("es:01001.B")).not.toBeNull();
    expect(loaded.cachedImage("es:01001")).toBeNull();
  });
});
