// The menu words (docs/architecture.md, Menu words): every language of the Language setting has a complete catalogue, a catalogue never names a value English does not pass, a key is in one
// area only, and a key no file outside the table uses is stale.
import { readFileSync } from "node:fs";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { areasIn, catalogue, catalogueProblems, localesOf } from "../../../scripts/words/build.ts";
import { ROOT, tracked } from "../../../scripts/checks/tracked.ts";
import { DEFAULT_SETTINGS, parseSettings, tableSettings } from "../table-settings.ts";
import { groupWord, LANGUAGE_NAMES, LANGUAGE_OPTIONS, listWords, TABLES, wordsNow } from "./index.ts";

afterEach(() => tableSettings.getState().hydrate(DEFAULT_SETTINGS));

const english = areasIn(ROOT).flatMap((area) => catalogue(ROOT, "en", area).map((entry) => ({ area, ...entry })));
/** The key a file outside the table would name: a group's key is its first part. */
const names = [...new Set(english.map((entry) => entry.id.split(".")[0] ?? entry.id))];

describe("the catalogues", () => {
  it("match English in every locale: no key missing, none extra, no value English does not pass, every message parses", () => {
    expect(catalogueProblems(ROOT)).toEqual([]);
  });

  it("name a key in one area only", () => {
    const ids = english.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("give every language of the Language setting a catalogue of every area, and name each in itself", () => {
    const locales = localesOf(ROOT);
    for (const language of LANGUAGE_OPTIONS) {
      expect(locales, language).toContain(language);
      expect(areasIn(ROOT, language), language).toEqual(areasIn(ROOT));
      expect(LANGUAGE_NAMES[language].trim(), language).not.toBe("");
    }
  });

  it("make a table per language with the same keys and the same kind of word", () => {
    const keys = Object.keys(TABLES.en).sort();
    for (const language of LANGUAGE_OPTIONS) {
      expect(Object.keys(TABLES[language]).sort(), language).toEqual(keys);
      for (const key of keys) {
        const word = (TABLES[language] as Record<string, unknown>)[key];
        const base = (TABLES.en as Record<string, unknown>)[key];
        expect(typeof word, `${language} ${key}`).toBe(typeof base);
        if (typeof word === "string" && language !== "en") expect(word.trim(), `${language} ${key}`).not.toBe("");
      }
    }
  });

  it("have no key that a file outside the table leaves unused", () => {
    // The scripts count too: the web app build reads the invite card's words by key (scripts/webapp/site.ts, `englishWord`).
    const files = tracked(["src", "scripts"]).filter((file) => /\.(ts|tsx)$/.test(file) && (!file.startsWith("src/ui/words/") || file === "src/ui/words/list.ts") && !/\.test\.tsx?$/.test(file));
    // Every identifier in the sources, read once: one set lookup per key, where a regex per key over the whole source took over 30 s on a busy runner.
    const words = new Set(files.flatMap((file) => readFileSync(path.join(ROOT, file), "utf8").match(/[A-Za-z_$][\w$]*/g) ?? []));
    const stale = names.filter((key) => !words.has(key));
    expect(stale).toEqual([]);
  });
});

describe("the helpers a table call site uses", () => {
  it("joins a list with the table's word for and or or", () => {
    expect(listWords(["A", "B", "C"], "and", TABLES.en)).toBe("A and B and C");
    expect(listWords(["A", "B"], "or", TABLES.it)).toBe("A o B");
    expect(listWords(["A"], "and", TABLES.en)).toBe("A");
  });

  it("reads a group's word by id, or the id when the group has none", () => {
    expect(groupWord(TABLES.en.phaseName, "Combat")).toBe("Combat");
    expect(groupWord(TABLES.en.phaseName, "Odd")).toBe("Odd");
    expect(groupWord(TABLES.it.pauseShort, "plan")).toBe(TABLES.it.pauseShort.plan);
  });

  it("picks the plural form of the language", () => {
    expect(TABLES.en.unitScenario({ count: 1 })).toBe("1 scenario");
    expect(TABLES.en.unitScenario({ count: 0 })).toBe("0 scenarios");
    expect(TABLES.it.unitScenario({ count: 2 })).toBe("2 scenari");
  });

  it("writes no narrow space in a French number, which the menu faces cannot draw", () => {
    expect(TABLES.fr.languageCoversSite({ held: 0, total: 1370 })).toContain("1\u00a0370 images");
  });
});

describe("the Language setting", () => {
  it("defaults to English, and a row saved without it or with an unknown one loads as English", () => {
    expect(DEFAULT_SETTINGS.language).toBe("en");
    expect(parseSettings({ theme: "light" }).language).toBe("en");
    expect(parseSettings({ language: "xx" }).language).toBe("en");
    expect(parseSettings({ language: "it" }).language).toBe("it");
  });

  it("is apart from the picture language, which loads as not chosen when it is missing or unknown", () => {
    expect(parseSettings({ language: "it" }).pictureLanguage).toBeNull();
    expect(parseSettings({ pictureLanguage: "xx" }).pictureLanguage).toBeNull();
    expect(parseSettings({ language: "de", pictureLanguage: "es" })).toMatchObject({ language: "de", pictureLanguage: "es" });
  });

  it("switches the words at once and back", () => {
    expect(wordsNow()).toBe(TABLES.en);
    tableSettings.getState().update({ language: "it" });
    expect(wordsNow()).toBe(TABLES.it);
    expect(wordsNow().languageTitle).toBe("Lingua dei menu");
    tableSettings.getState().update({ language: "en" });
    expect(wordsNow().languageTitle).toBe("Menu language");
  });
});
