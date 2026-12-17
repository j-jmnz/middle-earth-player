// What the Settings screens list (platform.ts): the platform's own, with Storage added only in a build that downloads fan-made pictures.
import { afterEach, describe, expect, it, vi } from "vitest";

// The platform's own file reads react-native, which a test here does not load: a phone's settings stand in.
// The settings catalog names the phone's own settings by the platform.
vi.mock("react-native", () => ({ Platform: { OS: "ios", select: (choices: { ios?: string; default?: string }) => choices.ios ?? choices.default } }));

const PHONE = { haptics: true, tableList: true, saves: true, storage: false, computer: false, sounds: true, music: true };

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("../images/fan-made/available");
  vi.doUnmock("../../play/chrome/settings-platform");
});

async function load(downloads: boolean) {
  vi.resetModules();
  vi.doMock("../images/fan-made/available", () => ({ fanMadeDownloads: () => downloads }));
  vi.doMock("../../play/chrome/settings-platform", () => ({ SETTINGS_PLATFORM: PHONE }));
  return (await import("./platform")).SCREEN_PLATFORM;
}

describe("SCREEN_PLATFORM", () => {
  it("is the platform's own, Storage left out, in a build that downloads no fan-made picture", async () => {
    const platform = await load(false);
    // The platform's own, plus whether the account words are offered, which the account server's switch decides (account/host.ts; scripts/checks/account-live.test.ts holds the switch), and whether the Community category is (stats/host.ts).
    expect(platform).toEqual({ ...PHONE, accounts: expect.any(Boolean), statistics: expect.any(Boolean), onlinePlay: expect.any(Boolean) });
    expect(platform.storage).toBe(false);
    expect(platform.storageSummary).toBeUndefined();
  });

  it("adds Storage, with its own summary, in a build that downloads them", async () => {
    const { categoriesFor, categorySummary } = await import("../../play/chrome/settings-catalog");
    const { tableSettings } = await import("../../ui/table-settings");
    const platform = await load(true);
    expect(categoriesFor(platform).map((each) => each.id)).toContain("storage");
    expect(categorySummary("storage", tableSettings.getState().settings, platform)).toBe("Fan-made pictures");
    expect(categorySummary("storage", tableSettings.getState().settings, { ...platform, storageSummary: undefined as never })).toBe("Card pictures, music and booklets");
  });
});
