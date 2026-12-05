// The web's and the desktop's settings lines (settings-platform.canvaskit.ts): a computer drops the battery clauses and the Music line's
// promise to pause for other audio, which it cannot hear, and keeps each line a whole sentence.
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../ui/sound/sound.ts", () => ({ SOUNDS_BUNDLED: true }));
vi.mock("../../ui/sound/music.ts", () => ({ MUSIC_BUNDLED: true }));

// The lines as settings-words.ts holds them; that file reads react-native when it loads, which a test here does not load (vitest.config.mts, isolate).
const MUSIC_LINE = "Background music for the menus and each scenario. It pauses while another app plays audio.";
const AWAKE_LINE = "Stops the screen from turning off during a game. Uses more battery.";

const FOG_LINE = "Drifting fog in the background. Turn it off to save battery.";

const { platformLine, SETTINGS_PLATFORM } = await import("./settings-platform.canvaskit.ts");

describe("the web's settings lines", () => {
  it("drops the Music line's pause for other audio", () => {
    expect(platformLine(MUSIC_LINE)).toBe("Background music for the menus and each scenario.");
  });

  it("drops a battery clause and leaves other lines as they are", () => {
    expect(platformLine(AWAKE_LINE)).toBe("Stops the screen from turning off during a game.");
    expect(platformLine(FOG_LINE)).toBe("Drifting fog in the background.");
    expect(platformLine("Short sounds when something important happens.")).toBe("Short sounds when something important happens.");
  });

  it("shows Sound when the export carries the sounds and the music", () => {
    expect(SETTINGS_PLATFORM).toMatchObject({ sounds: true, music: true, haptics: false });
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
    expect(touch.platformLine(AWAKE_LINE)).toBe(AWAKE_LINE);
    // A page still cannot hear another app's audio.
    expect(touch.platformLine(MUSIC_LINE)).not.toMatch(/another app/);
  });
});
