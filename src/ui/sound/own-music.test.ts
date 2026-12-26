// What the player's choices of music come to: the piece of their own a scenario plays, and the lines the settings say about it and about the playlist.
import { afterAll, describe, expect, it, vi } from "vitest";

import { DEFAULT_SETTINGS } from "../table-settings.ts";
import { TABLES } from "../words/index.ts";

// Moria is not in this bundle.
vi.mock("./bundled", () => ({ bundledSounds: {}, bundledMusic: { menu: 1, shire: 2, nazgul: 3, rivendell: 4 } }));
// Loaded anew here and again after: a worker shares its modules between files (vitest.config.mts, isolate), and each file has a bundle of its own.
vi.resetModules();
afterAll(() => vi.resetModules());
const { ownPiece, playlistLine, scenarioMusicLine } = await import("./own-music.ts");

const ID = "a-shadow-of-the-past";
const en = TABLES.en;

describe("the player's own music", () => {
  it("is the piece picked for the scenario and the slot, and none for one the bundle does not carry", () => {
    const settings = { scenarioMusic: { [ID]: { calm: "rivendell", fight: "moria" } } } as const;
    expect(ownPiece(settings, ID, "calm")).toBe("rivendell");
    expect(ownPiece(settings, ID, "fight")).toBeNull();
    expect(ownPiece(settings, "the-uruk-hai", "calm")).toBeNull();
  });

  it("says for each slot the own piece, else the playlist while it plays, else the standard piece", () => {
    const own = { ...DEFAULT_SETTINGS, scenarioMusic: { [ID]: { calm: "rivendell" } } } as const;
    expect(scenarioMusicLine(own, ID, en)).toBe("Calm: Rivendell · Fight: The Black Rider");
    expect(scenarioMusicLine({ ...own, musicSource: "playlist", playlist: ["shire"] }, ID, en)).toBe("Calm: Rivendell · Fight: my playlist");
    // A playlist with no piece this bundle carries does not play.
    expect(scenarioMusicLine({ ...own, musicSource: "playlist", playlist: ["moria"] }, ID, en)).toBe("Calm: Rivendell · Fight: The Black Rider");
  });

  it("says how many pieces the playlist holds and how long they are", () => {
    expect(playlistLine(["shire", "moria"], en)).toBe("1 of 4 pieces · 2 min");
    expect(playlistLine(["moria"], en)).toBe("No pieces picked. Scenario music plays.");
  });
});
