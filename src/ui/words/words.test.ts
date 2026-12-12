// The menu words table (docs/design-system.md, Settings): every key has an Italian entry, a function takes the same parameters in both
// languages, a key is unique across the areas, and a key no file outside the table uses is stale.
import { readFileSync } from "node:fs";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { ROOT, tracked } from "../../../scripts/checks/tracked.ts";
import { DEFAULT_SETTINGS, parseSettings, tableSettings } from "../table-settings.ts";
import { AREAS as EN_AREAS, en } from "./en/index.ts";
import { AREAS as IT_AREAS, it as italian } from "./it/index.ts";
import { plural, TABLES, wordsNow, type WordKey } from "./index.ts";

const keys = Object.keys(en) as WordKey[];

afterEach(() => tableSettings.getState().hydrate(DEFAULT_SETTINGS));

describe("the words tables", () => {
  it("holds a non-empty Italian entry for every key, of the same kind and parameter count", () => {
    expect(Object.keys(italian).sort()).toEqual([...keys].sort());
    for (const key of keys) {
      const english = en[key] as string | ((...args: never[]) => string);
      const word = italian[key] as string | ((...args: never[]) => string);
      expect(typeof word, key).toBe(typeof english);
      if (typeof word === "string") expect(word.trim(), key).not.toBe("");
      if (typeof word === "function" && typeof english === "function") expect(word.length, key).toBe(english.length);
    }
  });

  it("names a key in one area only, and the same areas in both languages", () => {
    expect(Object.keys(IT_AREAS)).toEqual(Object.keys(EN_AREAS));
    const all = Object.values(EN_AREAS).flatMap((area) => Object.keys(area));
    expect(new Set(all).size).toBe(all.length);
    expect(all.sort()).toEqual([...keys].sort());
  });

  it("has no key that a file outside the table leaves unused", () => {
    const files = tracked(["src"]).filter((file) => /\.(ts|tsx)$/.test(file) && !file.startsWith("src/ui/words/") && !/\.test\.tsx?$/.test(file));
    const source = files.map((file) => readFileSync(path.join(ROOT, file), "utf8")).join("\n");
    const stale = keys.filter((key) => !new RegExp(`\\b${key}\\b`).test(source));
    expect(stale).toEqual([]);
  }, 30_000);
});

describe("plural", () => {
  it("is the one form for exactly one and the other for any other count", () => {
    expect(plural(1, "card", "cards")).toBe("card");
    expect(plural(0, "card", "cards")).toBe("cards");
    expect(plural(2, "carta", "carte")).toBe("carte");
  });
});

describe("the Language setting", () => {
  it("defaults to English, and a row saved without it or with an unknown one loads as English", () => {
    expect(DEFAULT_SETTINGS.language).toBe("en");
    expect(parseSettings({ theme: "light" }).language).toBe("en");
    expect(parseSettings({ language: "fr" }).language).toBe("en");
    expect(parseSettings({ language: "it" }).language).toBe("it");
  });

  it("switches the words at once and back", () => {
    expect(wordsNow()).toBe(TABLES.en);
    tableSettings.getState().update({ language: "it" });
    expect(wordsNow()).toBe(TABLES.it);
    expect(wordsNow().languageTitle).toBe("Lingua");
    tableSettings.getState().update({ language: "en" });
    expect(wordsNow().languageTitle).toBe("Language");
  });
});
