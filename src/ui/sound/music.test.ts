// The music player: the menu's loop, a table's loop crossfading in, the repeat that loads and starts the next copy in step, a loop
// that comes back where it was, the Music setting, another app's audio, the sting's quiet, the pause while the app is not in front, and the playlist.
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// `reads` counts what the music asks of the player's state: on Android each read holds JS until the phone's main thread answers it.
type FakePlayer = { reads: number; source: number; volume: number; readonly currentTime: number; readonly duration: number; readonly isLoaded: boolean; playing: boolean; removed: boolean; seeks: number[]; play: () => void; pause: () => void; remove: () => void; seekTo: (at: number) => Promise<void> };

const audio = vi.hoisted(() => ({ players: [] as FakePlayer[], appState: null as ((state: string) => void) | null, other: false, reader: false, stops: false, unready: null as [number, number] | null, missing: 0 }));
vi.mock("react-native", () => ({
  AppState: {
    currentState: "active",
    addEventListener: (_: string, listener: (state: string) => void) => {
      audio.appState = listener;
      return { remove: () => (audio.appState = null) };
    },
  },
}));
vi.mock("./other-audio", () => ({ otherAudioPlaying: () => audio.other }));
// Mocked whole: loaded here with the mocked react-native, it would stay in the shared module cache (vitest.config.mts, isolate).
vi.mock("../accessibility.ts", () => ({ accessibility: () => ({ screenReader: audio.reader }) }));
// `stops`: the Pause other apps' audio setting as the session reads it. Off here but in its own test, so the music waits for other audio.
vi.mock("./session.ts", () => ({ startAudioSession: () => undefined, audioFailed: () => undefined, stopsOtherAudio: () => audio.stops }));
vi.mock("./bundled", () => ({ bundledSounds: {}, bundledMusic: { menu: 1, shire: 2, nazgul: 3 } }));
vi.mock("./audio-player", () => ({
  // A player that plays in step with the test's clock, from where a pause or a seek left it.
  createAudioPlayer: (source: number) => {
    let at = 0;
    let since: number | null = null;
    const position = () => at + (since == null ? 0 : (performance.now() - since) / 1000);
    const hold = (next: number) => {
      at = next;
      if (since != null) since = performance.now();
    };
    const read = <T>(value: T): T => {
      player.reads += 1;
      return value;
    };
    const player: FakePlayer = {
      reads: 0,
      source,
      volume: 0,
      get currentTime() {
        return read(position());
      },
      get duration() {
        return read(60);
      },
      get isLoaded() {
        // `missing`: the file that never loads. `unready`: the times between which a player that has run dry says it is not loaded, as Android does while it fills its buffer.
        const now = performance.now();
        return read(source !== audio.missing && (audio.unready == null || now < audio.unready[0] || now > audio.unready[1]));
      },
      playing: false,
      removed: false,
      seeks: [],
      play: () => {
        since ??= performance.now();
        player.playing = true;
      },
      pause: () => {
        at = position();
        since = null;
        player.playing = false;
      },
      remove: () => (player.removed = true),
      seekTo: (to: number) => {
        player.seeks.push(to);
        hold(to);
        return Promise.resolve();
      },
    };
    audio.players.push(player);
    return player;
  },
}));

// Loaded anew here and again after: each file that mocks the bundle has one of its own (vitest.config.mts, isolate).
vi.resetModules();
afterAll(() => vi.resetModules());
const { tableSettings } = await import("../table-settings.ts");
const { fadeLevel, MUSIC_TICK_MS, quietMusic, setTableMusic, startMusic } = await import("./music.ts");
const { musicPreview, previewMusic } = await import("./music-preview.ts");

const FADE = MUSIC_TICK_MS * 20; // Long enough for any fade (1.5 s) to finish.
const REPEAT = 58_500; // When a 60 s loop reaches its last 1.5 s, where its next copy starts.
const live = () => audio.players.filter((player) => !player.removed);
const playing = () => live().filter((player) => player.playing);
let stop: () => void = () => undefined;

beforeEach(() => {
  vi.useFakeTimers();
  audio.players.length = 0;
  audio.other = false;
  audio.reader = false;
  audio.stops = false;
  audio.missing = 0;
  audio.unready = null;
  tableSettings.getState().update({ music: true, musicVolume: 0.5, menuShuffle: false, musicSource: "score", playlist: [], playlistOrder: "order" });
  stop = startMusic();
});

afterEach(() => {
  setTableMusic(null);
  stop();
  vi.useRealTimers();
});

describe("music", () => {
  // The bundle here holds two calm loops, the menu's (1) and Shire (2), and the Nazgûl's combat loop (3).
  // Opens the app again with Shuffle menu music stored on, the draw landing on Shire.
  function reopenShuffled(): void {
    stop();
    tableSettings.getState().update({ menuShuffle: true });
    const random = vi.spyOn(Math, "random").mockReturnValue(0.99);
    stop = startMusic();
    random.mockRestore();
  }

  it("draws one calm loop as the app opens with Shuffle menu music on, and repeats it with no new draw", () => {
    const before = audio.players.length;
    reopenShuffled();
    // The menu's loop is not heard first: the only player made at open is the drawn loop's.
    expect(audio.players.slice(before).map((player) => player.source)).toEqual([2]);
    vi.advanceTimersByTime(FADE);
    const shire = playing()[0];
    expect(playing().map((player) => player.source)).toEqual([2]);
    vi.advanceTimersByTime(REPEAT);
    expect(playing().map((player) => player.source)).toEqual([2]);
    expect(shire?.removed).toBe(true);
  });

  it("goes back to the drawn loop when a table closes", () => {
    reopenShuffled();
    vi.advanceTimersByTime(FADE);
    setTableMusic("nazgul");
    vi.advanceTimersByTime(FADE);
    expect(playing().map((player) => player.source)).toEqual([3]);
    const before = audio.players.length;
    setTableMusic(null);
    vi.advanceTimersByTime(FADE);
    expect(playing().map((player) => player.source)).toEqual([2]);
    // The drawn loop was parked when the table opened and comes back: no player is made that no one hears.
    expect(audio.players.length).toBe(before);
  });

  it("draws away from the menu's loop when the setting is turned on, and keeps that draw until the app closes", () => {
    vi.advanceTimersByTime(FADE);
    tableSettings.getState().update({ menuShuffle: true });
    vi.advanceTimersByTime(FADE);
    expect(playing().map((player) => player.source)).toEqual([2]);
    tableSettings.getState().update({ menuShuffle: false });
    vi.advanceTimersByTime(FADE);
    expect(playing().map((player) => player.source)).toEqual([1]);
    tableSettings.getState().update({ menuShuffle: true });
    vi.advanceTimersByTime(FADE);
    expect(playing().map((player) => player.source)).toEqual([2]);
  });

  it("fades the menu's loop in to the music volume, equal-power", () => {
    expect(playing().map((player) => player.source)).toEqual([1]);
    vi.advanceTimersByTime(FADE);
    expect(live()[0]?.volume).toBeCloseTo(0.5);
    expect(fadeLevel(0.5)).toBeCloseTo(Math.SQRT1_2);
  });

  it("halves the volume while a screen reader runs", () => {
    audio.reader = true;
    vi.advanceTimersByTime(FADE);
    expect(live()[0]?.volume).toBeCloseTo(0.25);
  });

  it("crossfades to a table's loop and pauses the menu's where it was", () => {
    vi.advanceTimersByTime(FADE);
    setTableMusic("shire");
    vi.advanceTimersByTime(FADE);
    const [menu, shire] = audio.players;
    expect(menu?.playing).toBe(false);
    expect(menu?.removed).toBe(false);
    expect(shire?.playing).toBe(true);
  });

  it("takes back a loop still fading out, with no second copy", () => {
    setTableMusic("shire");
    vi.advanceTimersByTime(FADE);
    setTableMusic("nazgul");
    vi.advanceTimersByTime(MUSIC_TICK_MS * 3);
    setTableMusic("shire");
    vi.advanceTimersByTime(FADE);
    expect(audio.players.filter((player) => player.source === 2)).toHaveLength(1);
    expect(playing().map((player) => player.source)).toEqual([2]);
  });

  it("goes on from where a loop was paused when it comes back", () => {
    setTableMusic("shire");
    vi.advanceTimersByTime(FADE);
    setTableMusic("nazgul");
    vi.advanceTimersByTime(FADE);
    const shire = audio.players.find((player) => player.source === 2);
    setTableMusic("shire");
    expect(audio.players.filter((player) => player.source === 2)).toHaveLength(1);
    expect(shire?.playing).toBe(true);
  });

  it("loads the next copy early and starts it at the matching point, so the repeat has no gap", () => {
    const first = audio.players[0];
    vi.advanceTimersByTime(REPEAT - 5000 - MUSIC_TICK_MS);
    expect(audio.players).toHaveLength(1);
    vi.advanceTimersByTime(MUSIC_TICK_MS * 2);
    const next = audio.players[1];
    expect(next?.playing).toBe(false);
    vi.advanceTimersByTime(5000);
    expect(next?.playing).toBe(true);
    // Where the first copy was past its own repeat point, at most a tick or two of the clock.
    expect(next?.seeks[0]).toBeGreaterThanOrEqual(0);
    expect(next?.seeks[0]).toBeLessThanOrEqual((MUSIC_TICK_MS * 2) / 1000);
    vi.advanceTimersByTime(FADE);
    expect(first?.removed).toBe(true);
    expect(playing()).toEqual([next]);
  });

  // User report (issue 706): the clock asked the player where it was at every step, so while a phone's main thread was busy opening the
  // Defeat screen, the fade under the sting held every tap.
  it("asks nothing of a player while its loop fades out under a sting", () => {
    setTableMusic("shire");
    vi.advanceTimersByTime(FADE);
    const before = audio.players.map((player) => player.reads);
    quietMusic(5000);
    vi.advanceTimersByTime(FADE);
    expect(playing()).toHaveLength(0);
    expect(audio.players.map((player) => player.reads)).toEqual(before);
  });

  it("asks where a loop is only when it can have reached its next copy's load or start", () => {
    vi.advanceTimersByTime(REPEAT + FADE);
    const [first, next] = audio.players;
    expect(first?.removed).toBe(true);
    expect(next?.playing).toBe(true);
    // Three values a look, and a few looks in a minute, not one at each of the clock's 600 steps.
    expect(first?.reads).toBeLessThanOrEqual(3 * 6);
  });

  it("starts the next copy though the player is not ready for a moment at the repeat", () => {
    const start = performance.now();
    audio.unready = [start + REPEAT - 200, start + REPEAT + 200];
    vi.advanceTimersByTime(REPEAT + FADE);
    expect(playing()).toEqual([audio.players[1]]);
  });

  it("asks again of a player whose file has not loaded", () => {
    const start = performance.now();
    audio.unready = [start, start + 4000];
    vi.advanceTimersByTime(REPEAT + FADE);
    expect(playing()).toEqual([audio.players[1]]);
  });

  it("loads the next copy at once for a loop that comes back near its end", () => {
    setTableMusic("shire");
    vi.advanceTimersByTime(54_000);
    setTableMusic("nazgul");
    vi.advanceTimersByTime(FADE);
    const shire = () => audio.players.filter((player) => player.source === 2 && !player.removed);
    expect(shire()).toHaveLength(1);
    setTableMusic("shire");
    vi.advanceTimersByTime(MUSIC_TICK_MS);
    expect(shire().map((player) => player.playing)).toEqual([true, false]);
  });

  it("starts the next copy in step after the app was not in front", () => {
    vi.advanceTimersByTime(30_000);
    audio.appState?.("background");
    vi.advanceTimersByTime(60_000);
    audio.appState?.("active");
    vi.advanceTimersByTime(REPEAT - 30_000 - MUSIC_TICK_MS * 2);
    expect(playing()).toEqual([audio.players[0]]);
    vi.advanceTimersByTime(MUSIC_TICK_MS * 4 + FADE);
    expect(playing()).toEqual([audio.players[1]]);
  });

  it("starts the next copy in step after a loop was paused and came back", () => {
    setTableMusic("shire");
    vi.advanceTimersByTime(40_000);
    setTableMusic("nazgul");
    vi.advanceTimersByTime(30_000);
    setTableMusic("shire");
    // 40 s heard and 1.5 s of fading out, so 17 s are left before the repeat.
    vi.advanceTimersByTime(16_500);
    const shire = audio.players.filter((player) => player.source === 2);
    expect(shire.map((player) => player.playing)).toEqual([true, false]);
    vi.advanceTimersByTime(1000 + FADE);
    expect(shire.map((player) => player.removed)).toEqual([true, false]);
    expect(shire[1]?.playing).toBe(true);
  });

  it("fades out when Music is turned off, and back in when it is turned on", () => {
    vi.advanceTimersByTime(FADE);
    tableSettings.getState().update({ music: false });
    vi.advanceTimersByTime(FADE);
    expect(playing()).toHaveLength(0);
    tableSettings.getState().update({ music: true });
    expect(playing()).toHaveLength(1);
  });

  it("starts nothing while another app's audio plays, and checks again on return", () => {
    setTableMusic(null);
    stop();
    audio.players.length = 0;
    audio.other = true;
    stop = startMusic();
    expect(playing()).toHaveLength(0);
    audio.appState?.("background");
    audio.other = false;
    audio.appState?.("active");
    expect(playing().map((player) => player.source)).toEqual([1]);
  });

  it("does not wait for another app's audio while Pause other apps' audio is on", () => {
    setTableMusic(null);
    stop();
    audio.players.length = 0;
    // The phone can still say the other app plays for a moment after it was told to stop.
    audio.other = true;
    audio.stops = true;
    stop = startMusic();
    expect(playing().map((player) => player.source)).toEqual([1]);
  });

  it("stays silent while a sting plays, then fades back in", () => {
    vi.advanceTimersByTime(FADE);
    quietMusic(5000);
    vi.advanceTimersByTime(FADE);
    expect(playing()).toHaveLength(0);
    vi.advanceTimersByTime(5000);
    expect(playing()).toHaveLength(1);
  });

  it("pauses while the app is not in front and plays again on return", () => {
    vi.advanceTimersByTime(FADE);
    audio.appState?.("background");
    expect(live()[0]?.playing).toBe(false);
    audio.appState?.("active");
    expect(live()[0]?.playing).toBe(true);
  });
});

describe("My playlist", () => {
  const sources = () => playing().map((player) => player.source);
  const list = (change: Parameters<ReturnType<typeof tableSettings.getState>["update"]>[0]) => tableSettings.getState().update({ musicSource: "playlist", ...change });

  it("plays its pieces one after another from the first, each from its start, and then the first again", () => {
    list({ playlist: ["shire", "nazgul"] });
    vi.advanceTimersByTime(FADE);
    expect(sources()).toEqual([2]);
    vi.advanceTimersByTime(REPEAT);
    expect(sources()).toEqual([3]);
    expect(playing()[0]?.seeks).toEqual([]);
    vi.advanceTimersByTime(REPEAT);
    expect(sources()).toEqual([2]);
    // A piece that played to its end is not kept: only the menu's loop, left mid-piece, waits.
    expect(live().map((player) => player.source).sort()).toEqual([1, 2]);
  });

  it("goes on at a table, and a fight does not change it", () => {
    list({ playlist: ["shire", "nazgul"] });
    vi.advanceTimersByTime(FADE);
    const made = audio.players.length;
    setTableMusic("menu");
    setTableMusic("nazgul");
    vi.advanceTimersByTime(FADE);
    expect(sources()).toEqual([2]);
    expect(audio.players).toHaveLength(made);
  });

  it("gives way to the player's own piece for a scenario, and goes on from where it was after it", () => {
    list({ playlist: ["shire"] });
    vi.advanceTimersByTime(FADE);
    setTableMusic("nazgul", true);
    vi.advanceTimersByTime(FADE);
    expect(sources()).toEqual([3]);
    // The own piece repeats: it is not the playlist's to move on from.
    vi.advanceTimersByTime(REPEAT);
    expect(sources()).toEqual([3]);
    setTableMusic("menu");
    vi.advanceTimersByTime(FADE);
    expect(sources()).toEqual([2]);
    expect(audio.players.filter((player) => player.source === 2)).toHaveLength(1);
  });

  it("repeats a single piece without a seam", () => {
    list({ playlist: ["shire"] });
    vi.advanceTimersByTime(REPEAT + FADE);
    expect(playing().map((player) => [player.source, player.seeks.length])).toEqual([[2, 1]]);
  });

  it("plays the standard music while it is empty, and again when Music source goes back", () => {
    list({ playlist: [] });
    vi.advanceTimersByTime(FADE);
    expect(sources()).toEqual([1]);
    tableSettings.getState().update({ playlist: ["shire"] });
    vi.advanceTimersByTime(FADE);
    expect(sources()).toEqual([2]);
    tableSettings.getState().update({ musicSource: "score" });
    vi.advanceTimersByTime(FADE);
    expect(sources()).toEqual([1]);
  });

  it("moves on at once when the piece that plays is taken out, and drops a next piece that was", () => {
    list({ playlist: ["menu", "shire", "nazgul"] });
    vi.advanceTimersByTime(REPEAT - 2000);
    // The Shire is loaded to come next; it is taken out before it starts.
    tableSettings.getState().update({ playlist: ["menu", "nazgul"] });
    vi.advanceTimersByTime(2000 + FADE);
    expect([sources(), live().map((player) => player.source)]).toEqual([[3], [3]]);
    tableSettings.getState().update({ playlist: ["menu"] });
    vi.advanceTimersByTime(FADE);
    expect(sources()).toEqual([1]);
  });

  it("repeats the piece that plays while the next one has not loaded, then moves on", () => {
    audio.missing = 3;
    list({ playlist: ["shire", "nazgul"] });
    vi.advanceTimersByTime(REPEAT + FADE);
    expect(sources()).toEqual([2]);
    audio.missing = 0;
    vi.advanceTimersByTime(REPEAT);
    expect(sources()).toEqual([3]);
  });

  it("starts the next piece once when a copy of it heard from the list still fades", () => {
    list({ playlist: ["shire", "nazgul"] });
    vi.advanceTimersByTime(56_500);
    previewMusic("nazgul");
    vi.advanceTimersByTime(FADE);
    previewMusic(null);
    vi.advanceTimersByTime(700);
    list({ playlist: ["menu", "shire", "nazgul"] });
    vi.advanceTimersByTime(FADE);
    expect(sources()).toEqual([3]);
  });
});

describe("a piece heard from a list", () => {
  it("plays over the music that is on, once, and hands back to it where it was", () => {
    vi.advanceTimersByTime(FADE);
    previewMusic("nazgul");
    vi.advanceTimersByTime(FADE);
    expect(playing().map((player) => player.source)).toEqual([3]);
    vi.advanceTimersByTime(REPEAT);
    expect(musicPreview.getState().loop).toBeNull();
    expect(playing().map((player) => player.source)).toEqual([1]);
    expect(audio.players.map((player) => player.source)).toEqual([1, 3]);
    expect(live().map((player) => player.source)).toEqual([1]);
  });

  it("starts at its beginning each time, and stops when the player stops it", () => {
    for (let round = 0; round < 2; round += 1) {
      previewMusic("nazgul");
      vi.advanceTimersByTime(10_000);
      previewMusic(null);
      vi.advanceTimersByTime(FADE);
    }
    expect(audio.players.filter((player) => player.source === 3)).toHaveLength(2);
    expect(playing().map((player) => player.source)).toEqual([1]);
  });

  it("is heard with Music off and its volume at 0, and leaves silence after it", () => {
    tableSettings.getState().update({ music: false, musicVolume: 0 });
    vi.advanceTimersByTime(FADE);
    previewMusic("nazgul");
    vi.advanceTimersByTime(FADE);
    expect(playing().map((player) => player.volume)).toEqual([0.5]);
    previewMusic(null);
    vi.advanceTimersByTime(FADE);
    expect(playing()).toEqual([]);
  });

  it("goes on when it becomes the music of the table", () => {
    setTableMusic("shire");
    previewMusic("nazgul");
    vi.advanceTimersByTime(FADE);
    setTableMusic("nazgul", true);
    previewMusic(null);
    vi.advanceTimersByTime(FADE);
    expect(playing().map((player) => player.source)).toEqual([3]);
    expect(audio.players.filter((player) => player.source === 3)).toHaveLength(1);
    // From then on it is kept as any other: the calm loop and back.
    setTableMusic("shire");
    vi.advanceTimersByTime(FADE);
    setTableMusic("nazgul", true);
    vi.advanceTimersByTime(FADE);
    expect(audio.players.filter((player) => player.source === 3)).toHaveLength(1);
  });

  it("repeats when it is also the music that is on", () => {
    previewMusic("menu");
    vi.advanceTimersByTime(REPEAT + FADE);
    expect(musicPreview.getState().loop).toBeNull();
    expect(playing()).toEqual([audio.players[1]]);
    expect(audio.players.map((player) => player.source)).toEqual([1, 1]);
  });
});
