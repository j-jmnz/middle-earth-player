// The web's and the desktop's settings lines (settings-platform.canvaskit.ts): a computer drops the battery clauses and the Music line's
// promise to pause for other audio, which it cannot hear; the rows ask for each clause (PLATFORM_CLAUSES) and each line stays a whole sentence.
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../ui/sound/sound.ts", () => ({ SOUNDS_BUNDLED: true }));
vi.mock("../../ui/sound/music.ts", () => ({ MUSIC_BUNDLED: true }));
vi.mock("../../ui/playmats/bundled", () => ({ bundledPlaymats: { "hobbit-dark": 1, "hobbit-light": 2 } }));

const { PLATFORM_CLAUSES, SETTINGS_PLATFORM, tableListDetail } = await import("./settings-platform.canvaskit.ts");
const { TABLES } = await import("../../ui/words/index.ts");

describe("the web's settings lines", () => {
  it("drops the Music line's pause for other audio", () => {
    expect(PLATFORM_CLAUSES.audio).toBe(false);
    expect(TABLES.en.setLineMusic({ audio: PLATFORM_CLAUSES.audio })).toBe("Music for the menus and each scenario.");
  });

  it("drops a battery clause on a computer and leaves other lines as they are", () => {
    expect(PLATFORM_CLAUSES.battery).toBe(false);
    expect(TABLES.en.setLineAwake({ battery: PLATFORM_CLAUSES.battery })).toBe("Keeps the screen on during a game.");
    expect(TABLES.en.setLineFogDark({ battery: PLATFORM_CLAUSES.battery })).toBe("Drifting fog in the background.");
    expect(TABLES.en.setLineSounds).toBe("Short sounds when something important happens.");
  });

  it("words Show the table as a list for a browser", () => {
    expect(tableListDetail(TABLES.en)).toContain("In a browser, pick On");
    expect(tableListDetail(TABLES.it)).toContain("In un browser");
  });

  it("shows Sound when the export carries the sounds and the music", () => {
    expect(SETTINGS_PLATFORM).toMatchObject({ sounds: true, music: true, haptics: false });
  });

  it("shows Table background when the export carries a playmat in both tones", () => {
    expect(SETTINGS_PLATFORM.playmats).toBe(true);
  });
});

// The web app on a phone or a tablet (a coarse main pointer) is not a computer: it has a battery and no keys (ui/web/main-pointer.ts). The desktop and the dev build always are one.
describe("the web app by its main pointer", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  const load = async (webApp: boolean, coarse: boolean) => {
    vi.resetModules();
    vi.unstubAllEnvs();
    if (webApp) vi.stubEnv("EXPO_PUBLIC_WEBAPP", "1");
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(pointer: coarse)" && coarse }));
    return import("./settings-platform.canvaskit.ts");
  };

  it("is a computer with a mouse, in the desktop and in the dev build whatever the screen", async () => {
    expect((await load(true, false)).SETTINGS_PLATFORM.computer).toBe(true);
    expect((await load(false, true)).SETTINGS_PLATFORM.computer).toBe(true);
  });

  it("shows Storage in the web app's build only, where the files are downloaded", async () => {
    expect((await load(true, false)).SETTINGS_PLATFORM.storage).toBe(true);
    expect((await load(true, true)).SETTINGS_PLATFORM.storage).toBe(true);
    expect((await load(false, false)).SETTINGS_PLATFORM.storage).toBe(false);
  });

  it("is not a computer on a touch screen: Save battery and the battery clause stay", async () => {
    const touch = await load(true, true);
    expect(touch.SETTINGS_PLATFORM.computer).toBe(false);
    expect(touch.PLATFORM_CLAUSES.battery).toBe(true);
    // A page still cannot hear another app's audio.
    expect(touch.PLATFORM_CLAUSES.audio).toBe(false);
  });
});
