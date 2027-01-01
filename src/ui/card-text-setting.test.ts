// The Card text setting (table-settings.ts, cardTextLanguage; docs/architecture.md, Spanish card text): unset until the player chooses, and then it follows the menus.
import { describe, expect, it } from "vitest";

import { DEFAULT_SETTINGS, parseSettings } from "./table-settings.ts";
import { shownCardTextLanguage } from "./words/languages.ts";

describe("cardTextLanguage", () => {
  it("is unset by default, and survives the save only as a language it knows", () => {
    expect(DEFAULT_SETTINGS.cardTextLanguage).toBeNull();
    expect(parseSettings({ cardTextLanguage: "es" }).cardTextLanguage).toBe("es");
    expect(parseSettings({ cardTextLanguage: "it" }).cardTextLanguage).toBeNull();
    expect(parseSettings({}).cardTextLanguage).toBeNull();
  });

  it("follows the menus until the player chooses", () => {
    expect(shownCardTextLanguage(null, "es")).toBe("es");
    expect(shownCardTextLanguage(null, "it")).toBe("en");
    expect(shownCardTextLanguage("en", "es")).toBe("en");
    expect(shownCardTextLanguage("es", "en")).toBe("es");
  });
});
