// My playlist and the player's own pieces for a scenario: which piece comes next, what the lists say, and what the settings keep.
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_SETTINGS, parseSettings, restoreDefaults } from "../table-settings.ts";
import type { MusicLoop } from "./music-map.ts";
import { lengthWords, pieceName, playlistMinutes, togglePiece } from "./music-pieces.ts";
import { chooseMusic, resetMusic, standardMusic } from "./scenario-music.ts";

// A bundle packed without Edoras.
vi.mock("./bundled", () => ({ bundledSounds: {}, bundledMusic: { menu: 1, shire: 2, moria: 3, gondor: 4 } }));

// Loaded anew here and again after: a worker shares its modules between files (vitest.config.mts, isolate), and each file has a bundle of its own.
vi.resetModules();
afterAll(() => vi.resetModules());
const { advancePlaylist, BUNDLED_PIECES, nextPiece, pieceAfter, playlistPiece, resetPlaylist } = await import("./playlist.ts");

const LIST: readonly MusicLoop[] = ["menu", "shire", "moria", "gondor"];

describe("the playlist", () => {
  beforeEach(() => resetPlaylist());

  it("lists only the pieces the bundle carries, and plays only those", () => {
    expect(BUNDLED_PIECES.map((piece) => piece.loop)).toEqual(LIST);
    expect(playlistPiece({ musicSource: "playlist", playlist: ["rohan"], playlistOrder: "order" })).toBeNull();
    expect(playlistPiece({ musicSource: "score", playlist: LIST, playlistOrder: "order" })).toBeNull();
  });

  it("goes in the lists' order and round, also from a piece no longer in it", () => {
    expect(pieceAfter(LIST, null, "order", [])).toBe("menu");
    expect(pieceAfter(LIST, "gondor", "order", [])).toBe("menu");
    expect(pieceAfter(["menu", "gondor"], "shire", "order", [])).toBe("gondor");
    expect(pieceAfter([], "shire", "order", [])).toBeNull();
  });

  it("shuffled, plays every piece before one comes again, and never the same one twice in a row", () => {
    const settings = { musicSource: "playlist", playlist: LIST, playlistOrder: "shuffle" } as const;
    const played: (MusicLoop | null)[] = [];
    for (let i = 0; i < 24; i += 1) {
      const piece = playlistPiece(settings);
      played.push(piece);
      const next = nextPiece(settings);
      // Drawn once: the piece loaded early is the piece that starts.
      expect(nextPiece(settings)).toBe(next);
      expect(next).not.toBe(piece);
      advancePlaylist(settings);
      expect(playlistPiece(settings)).toBe(next);
    }
    for (let round = 0; round < 24; round += 4) expect(new Set(played.slice(round, round + 4)).size).toBe(4);
  });
});

describe("the pieces a list says", () => {
  it("keeps a playlist in the lists' order as pieces go in and out", () => {
    const two = togglePiece(togglePiece([], "gondor"), "shire");
    expect(two).toEqual(["shire", "gondor"]);
    expect(togglePiece(two, "shire")).toEqual(["gondor"]);
  });

  it("says names, lengths and minutes", () => {
    expect(pieceName("chase")).toBe("Flight to the Ford");
    expect(lengthWords(123)).toBe("2:03");
    expect(playlistMinutes([])).toBe(0);
    expect(playlistMinutes(["shire", "gondor"])).toBe(5);
  });
});

describe("the player's own music for a scenario", () => {
  const id = "a-shadow-of-the-past";

  it("sets each slot alone, and forgets a scenario with none left", () => {
    const calm = chooseMusic({}, id, "calm", "moria");
    expect(calm).toEqual({ [id]: { calm: "moria" } });
    const both = chooseMusic(calm, id, "fight", "siege");
    expect(both).toEqual({ [id]: { calm: "moria", fight: "siege" } });
    expect(chooseMusic(chooseMusic(both, id, "calm", null), id, "fight", null)).toEqual({});
    expect(resetMusic({ ...both, "mount-doom": { calm: "shire" } }, id)).toEqual({ "mount-doom": { calm: "shire" } });
    expect([standardMusic(id, "calm"), standardMusic(id, "fight")]).toEqual(["shire", "nazgul"]);
  });
});

describe("the music settings read back", () => {
  it("keep the score by default, and Reset all settings goes back to it", () => {
    expect(parseSettings({})).toMatchObject({ musicSource: "score", playlist: [], playlistOrder: "order", scenarioMusic: {} });
    expect(restoreDefaults({ ...DEFAULT_SETTINGS, musicSource: "playlist", playlist: ["shire"], scenarioMusic: { x: { calm: "shire" } } })).toEqual(DEFAULT_SETTINGS);
  });

  it("drop what names no piece, and put the playlist in order", () => {
    const read = parseSettings({ musicSource: "playlist", playlistOrder: "shuffle", playlist: ["gondor", "gone", "shire", "shire"], scenarioMusic: { a: { calm: "shire", fight: "gone" }, b: { calm: 3 }, c: null } });
    expect(read).toMatchObject({ musicSource: "playlist", playlistOrder: "shuffle", playlist: ["shire", "gondor"], scenarioMusic: { a: { calm: "shire" } } });
    expect(Object.keys(read.scenarioMusic)).toEqual(["a"]);
    expect(parseSettings({ musicSource: "x", playlistOrder: 1, playlist: "shire", scenarioMusic: [] })).toMatchObject({ musicSource: "score", playlistOrder: "order", playlist: [], scenarioMusic: {} });
  });
});
