// The Language row's line on Settings' first page (language-summary.ts), in the order of the page: menus, card text, card pictures.
import { describe, expect, it, vi } from "vitest";

import { DEFAULT_SETTINGS } from "../../ui/table-settings.ts";
import { wordsNow } from "../../ui/words/index.ts";

// The language queue downloads pictures, which takes the phone's modules.
vi.mock("../images/language/session", () => ({ languageQueue: null, shownPictureLanguage: () => "en" }));

const { languageDetail } = await import("./language-summary.ts");

describe("languageDetail", () => {
  it("says the card text only where it is not English, before the pictures", () => {
    const line = (settings: Partial<typeof DEFAULT_SETTINGS>, pictures: string) => languageDetail("language", { ...DEFAULT_SETTINGS, ...settings }, pictures, wordsNow());
    expect(line({}, "")).toBe("Menus: English");
    expect(line({ cardTextLanguage: "es" }, "Italiano")).toBe("Menus: English · Text: Español · Pictures: Italiano");
    expect(languageDetail("sound", DEFAULT_SETTINGS, "", wordsNow())).toBeNull();
  });
});
