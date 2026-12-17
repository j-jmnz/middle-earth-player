// Remove over the page's session (remove.ts) with a stand-in for the browser's cache: a group's files that no other kept group uses are deleted and the space the question names is theirs,
// the music and the rules booklets are groups like a deck, the decks' row removes every deck at once, and nothing but the settings row's groups and mode is written. Under Download everything
// a Remove empties that mode's line (a real runner that never starts a fetch holds it) and the groups still kept go on.
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { OfflineList } from "../../../ui/web/offline-cache";
import { campaignIds } from "../../data/campaign-data";
import { campaignPictureCodes } from "./codes";
import { buildFiles, fileKey } from "./files";
import { heldKeys, markHeld, resetHere } from "./here";
import { BOOKLETS_GROUP, MUSIC_GROUP } from "../storage/plan";
import { bindLanguages } from "./language";
import { freedBy, freedByAll, removeEverything, removeFanMade, removeGroups } from "./remove";
import { createRunner } from "./runner";
import { entryKeys, fileKeys, session, state } from "./session";
import { DEFAULT_PICTURE_PREFS, parsePicturePrefs } from "./state";

// session.ts resolves a bundled picture through expo-asset, which loads react-native; the files here carry their own URL.
vi.mock("expo-asset", () => ({ Asset: { fromModule: () => ({ uri: "" }) } }));

const ORIGIN = "https://app.test";
const SCANS = "assets/assets/scans/";
const packed = Object.fromEntries(["a", "b", "c", "d"].map((code) => [code, { moduleId: { uri: `/${SCANS}${code}.jpg` }, width: 1, height: 1 }]));
const list: OfflineList = {
  version: 1,
  kinds: {
    pictures: [{ folder: SCANS, files: { "a.jpg": 100, "b.jpg": 200, "c.jpg": 400, "d.jpg": 800 } }],
    music: [{ folder: "assets/assets/music/", files: { "menu.mp3": 5000, "battle.mp3": 7000 } }],
    booklets: [
      { folder: "assets/assets/booklets/", files: { "rules.pdf": 9000 } },
      { folder: "pdfjs/cmaps/", files: { "x.bcmap": 30 } },
    ],
  },
};
const MUSIC = [fileKey("assets/assets/music/menu.mp3"), fileKey("assets/assets/music/battle.mp3")];
const BOOKLETS = [fileKey("assets/assets/booklets/rules.pdf"), fileKey("pdfjs/cmaps/x.bcmap")];

let deleted: string[] = [];
// The paths the stand-in cache lists besides the ones a test deletes by key.
let cached: string[] = [];
let discarded: string[][] = [];

beforeEach(() => {
  deleted = [];
  cached = [];
  discarded = [];
  resetHere();
  state().setRuntime({ listed: true });
  session.files = buildFiles(packed, (id) => (typeof id === "number" ? null : id.uri), list, ORIGIN);
  session.started = true;
  session.runner = { add: () => undefined, cancel: () => undefined, discard: async (keys: ReadonlySet<string>) => void discarded.push([...keys]), load: () => 0 } as unknown as typeof session.runner;
  state().hydrate(DEFAULT_PICTURE_PREFS);
  vi.stubGlobal("caches", {
    open: async () => ({ keys: async () => cached.map((path) => ({ url: `${ORIGIN}/${path}` })), delete: async (url: string) => (deleted.push(new URL(url).pathname.slice(1)), true) }),
  });
});

// The file runs in a worker that other files share (isolate is off) and loaded the real scenario codes: a file that mocks them must not get these modules.
afterAll(() => {
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllGlobals();
  session.started = false;
  session.runner = null;
  session.files = buildFiles({}, () => null, null, "");
  state().hydrate(DEFAULT_PICTURE_PREFS);
  resetHere();
});

const keep = (entries: unknown[], mode = "play") => state().hydrate(parsePicturePrefs({ mode, asked: true, entries }));

describe("the music and the rules booklets as groups", () => {
  it("cover every file of their kind, a booklet's own files with the booklets", () => {
    expect(fileKeys("music")).toEqual(MUSIC);
    expect(fileKeys("booklets")).toEqual(BOOKLETS);
    expect(entryKeys({ id: MUSIC_GROUP })).toEqual(MUSIC);
    expect(entryKeys({ id: BOOKLETS_GROUP })).toEqual(BOOKLETS);
  });

  it("Remove of the music frees its files and leaves the booklets, the pictures and the other groups", async () => {
    keep([{ id: MUSIC_GROUP }, { id: BOOKLETS_GROUP }, { id: "deck:1", codes: ["a"] }]);
    markHeld([...MUSIC, ...BOOKLETS, "a"]);
    expect(freedBy([MUSIC_GROUP])).toBe(12000);
    await removeGroups([MUSIC_GROUP]);
    expect(deleted.sort()).toEqual(["assets/assets/music/battle.mp3", "assets/assets/music/menu.mp3"]);
    expect(discarded).toEqual([MUSIC]);
    expect([...heldKeys()].sort()).toEqual([...BOOKLETS, "a"].sort());
    expect(state().prefs.entries.map((entry) => entry.id)).toEqual([BOOKLETS_GROUP, "deck:1"]);
  });

  it("Remove of the booklets works with no kept group of them (they came with Download everything), and turns that mode off", async () => {
    keep([], "everything");
    markHeld([...BOOKLETS, MUSIC[0] ?? ""]);
    expect(freedBy([BOOKLETS_GROUP])).toBe(9030);
    await removeGroups([BOOKLETS_GROUP]);
    expect(deleted.sort()).toEqual(["assets/assets/booklets/rules.pdf", "pdfjs/cmaps/x.bcmap"]);
    expect(state().prefs.mode).toBe("play");
    expect([...heldKeys()]).toEqual([MUSIC[0]]);
  });
});

describe("Remove deletes only what no other kept group uses", () => {
  it("frees a deck's own pictures and keeps the one another deck holds", async () => {
    keep([{ id: "deck:1", codes: ["a", "b"] }, { id: "deck:2", codes: ["b", "c"] }]);
    markHeld(["a", "b", "c"]);
    expect(freedBy(["deck:1"])).toBe(100);
    await removeGroups(["deck:1"]);
    expect(deleted).toEqual([`${SCANS}a.jpg`]);
    expect([...heldKeys()].sort()).toEqual(["b", "c"]);
  });

  it("removes every deck at once for the decks' row: a picture only they share goes too, and one a third deck keeps stays", async () => {
    keep([{ id: "deck:1", codes: ["a", "b"] }, { id: "deck:2", codes: ["b", "c"] }, { id: "deck:3", codes: ["c", "d"] }]);
    markHeld(["a", "b", "c"]);
    // d is not on the device, so it frees nothing; c is the third deck's too.
    expect(freedBy(["deck:1", "deck:2"])).toBe(300);
    await removeGroups(["deck:1", "deck:2"]);
    expect(deleted.sort()).toEqual([`${SCANS}a.jpg`, `${SCANS}b.jpg`]);
    expect(state().prefs.entries.map((entry) => entry.id)).toEqual(["deck:3"]);
  });

  it("Remove all frees every file the page kept and keeps the mode a player chose", async () => {
    keep([{ id: MUSIC_GROUP }, { id: "deck:1", codes: ["a"] }], "ask");
    markHeld(["a", "d", ...MUSIC]);
    expect(freedByAll()).toBe(12900);
    await removeEverything();
    expect(deleted).toHaveLength(4);
    expect(heldKeys().size).toBe(0);
    expect(state().prefs).toMatchObject({ mode: "ask", entries: [] });
  });
});

describe("Remove all takes the language pictures too", () => {
  it("counts their bytes in what it frees and removes them after the page's own files", async () => {
    keep([{ id: "deck:1", codes: ["a"] }]);
    markHeld(["a"]);
    const calls: string[] = [];
    bindLanguages({ bytes: () => 7000, subscribe: () => () => undefined, remove: async () => void calls.push("languages") });
    expect(freedByAll()).toBe(7100);
    await removeEverything();
    expect(calls).toEqual(["languages"]);
    expect(heldKeys().size).toBe(0);
    bindLanguages(null);
  });
});

describe("Remove under Download everything stops that download", () => {
  // A real runner that is never ready: what is asked for stays in its line, where `load` counts it.
  const queue = () => {
    const runner = createRunner({
      fetch: async () => new Response(""),
      cache: async () => ({ has: async () => false, put: async () => undefined, delete: async () => true }),
      wait: async () => undefined,
      ready: () => false,
      landed: () => undefined,
      failed: () => undefined,
      noRoom: () => undefined,
    });
    session.runner = runner;
    return runner;
  };
  const everything = () => [...session.files.pictureKeys, ...session.files.extra.map((file) => file.key)].map((key) => ({ key, url: session.files.urlOf(key) ?? "" }));

  it("empties the line of what only everything wanted, and the deck still kept goes on", async () => {
    keep([{ id: "deck:1", codes: ["a", "b"] }, { id: MUSIC_GROUP }], "everything");
    markHeld(["a", ...MUSIC]);
    const runner = queue();
    runner.add(everything());
    // Four pictures, two music loops and two booklet files.
    expect(runner.load()).toBe(8);
    await removeGroups([MUSIC_GROUP]);
    expect(state().prefs.mode).toBe("play");
    // The deck's missing picture is asked for again; nothing else is, the removed music included.
    await vi.waitFor(() => expect(runner.load()).toBe(1));
    runner.cancel(new Set(["b"]));
    expect(runner.load()).toBe(0);
    expect(deleted.sort()).toEqual(["assets/assets/music/battle.mp3", "assets/assets/music/menu.mp3"]);
  });

  it("leaves a line with nothing in it when no group is kept", async () => {
    keep([], "everything");
    const runner = queue();
    runner.add(everything());
    await removeGroups([BOOKLETS_GROUP]);
    expect(runner.load()).toBe(0);
    expect(state().prefs).toMatchObject({ mode: "play", entries: [] });
  });

  it("does not touch another mode's line beyond the removed group's own files", async () => {
    keep([{ id: "deck:1", codes: ["a", "b"] }, { id: "deck:2", codes: ["b", "c"] }], "play");
    const runner = queue();
    runner.add(everything().filter((job) => ["a", "b", "c"].includes(job.key)));
    await removeGroups(["deck:1"]);
    // a was the removed deck's alone; b is the second deck's too, so its fetch stays in the line.
    expect(runner.load()).toBe(2);
    expect(state().prefs.mode).toBe("play");
  });
});

// A fan-made group: a real campaign stands in as the fan-made one, its first card a picture of publisher alep in the publisher's folder under its hash. A path of the same shape the list does not
// name is a stale one.
const CAMPAIGN = campaignIds()[0] ?? "";
const DEALT = campaignPictureCodes(CAMPAIGN)[0] ?? "";
const HASH = "a".repeat(64);
const STALE = `fan-made/${"b".repeat(64)}`;
const fanList: OfflineList = {
  version: 1,
  kinds: { pictures: [...list.kinds.pictures, { folder: "fan-made/", files: { [HASH]: 300 }, origin: "alep", pictures: { [DEALT]: [HASH, 1, 1] } }], music: [], booklets: [] },
  campaigns: { [CAMPAIGN]: "alep" },
};

describe("Remove of the Fan-made group", () => {
  beforeEach(() => {
    session.files = buildFiles(packed, (id) => (typeof id === "number" ? null : id.uri), fanList, ORIGIN);
  });

  it("deletes the group's pictures and the fan-made ones in the cache the list does not name, and leaves an official picture", async () => {
    keep([{ id: `campaign:${CAMPAIGN}` }]);
    markHeld([DEALT, "a"]);
    cached = ["fan-made/" + HASH, STALE, `${SCANS}a.jpg`];
    await removeFanMade([`campaign:${CAMPAIGN}`]);
    expect(deleted.sort()).toEqual([`fan-made/${HASH}`, STALE].sort());
    expect([...heldKeys()]).toEqual(["a"]);
    expect(state().prefs.entries).toEqual([]);
  });

  it("deletes a stale fan-made picture on Remove all downloads too, and none while the file list did not load", async () => {
    cached = [STALE];
    state().setRuntime({ listed: false });
    await removeEverything();
    expect(deleted).toEqual([]);
    state().setRuntime({ listed: true });
    await removeEverything();
    expect(deleted).toEqual([STALE]);
  });

  it("leaves a stale fan-made picture alone when an official group is removed", async () => {
    keep([{ id: "deck:1", codes: ["a"] }]);
    markHeld(["a"]);
    cached = [STALE];
    await removeGroups(["deck:1"]);
    expect(deleted).toEqual([`${SCANS}a.jpg`]);
  });
});
