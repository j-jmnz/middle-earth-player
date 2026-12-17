// The menu words' build (scripts/words): the values an ICU message names and their types, the typed table's source, the plural forms of the six menu languages, and a build that refuses
// a broken brace or a value English does not pass (docs/architecture.md, Menu words).
import { cpSync, mkdirSync, readFileSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { setupI18n } from "@lingui/core";
import { compileMessage } from "@lingui/message-utils/compileMessage";
import { describe, expect, it } from "vitest";

import { createLog } from "../log.ts";
import { buildWords } from "./build.ts";
import { annotationParts, compareCatalogue, declaredValues, parsePo, renderWords, valuesIn, type Entry } from "./catalogue.ts";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const entry = (id: string, message: string, extra: Partial<Entry> = {}): Entry => ({ id, message, values: null, derived: [], ...extra });
const types = (message: string): Record<string, string> => Object.fromEntries(valuesIn(message));

describe("the values an ICU message names", () => {
  it("reads a plain value as a string and a plural or ordinal value as a number, with # for the number in a branch", () => {
    expect(types("Hello {name}")).toEqual({ name: "string" });
    expect(types("{count, plural, one {# card} other {# cards}}")).toEqual({ count: "number" });
    expect(types("You are {place, selectordinal, one {#st} two {#nd} few {#rd} other {#th}}")).toEqual({ place: "number" });
  });

  it("reads a select value as the union of its options, a boolean for true and other, and a nullable string for null and other", () => {
    expect(types("{kind, select, deck {a deck} list {a list} other {x}}")).toEqual({ kind: '"deck" | "list" | "other"' });
    expect(types("{on, select, true {on} other {off}}")).toEqual({ on: "boolean" });
    expect(types("{name, select, null {nobody} other {{name}}}")).toEqual({ name: "string | null" });
  });

  it("reads values nested in a branch, and a value used as a plural anywhere is a number", () => {
    expect(types("{n, plural, one {{who} has one} other {{who} has # {what}}}")).toEqual({ n: "number", who: "string", what: "string" });
    expect(types("{n, plural, one {a} other {b}} and {n}")).toEqual({ n: "number" });
  });

  it("reads a quoted brace and a doubled apostrophe as text", () => {
    expect(types("couldn''t '{x}' {y}")).toEqual({ y: "string" });
  });
});

describe("the annotation that types a key", () => {
  it("splits at the commas outside brackets and quotes", () => {
    expect(annotationParts('kind: "deck" | "decklist", names?: readonly string[], map: Record<string, number>')).toEqual([
      { name: "kind", optional: false, type: '"deck" | "decklist"' },
      { name: "names", optional: true, type: "readonly string[]" },
      { name: "map", optional: false, type: "Record<string, number>" },
    ]);
  });

  it("wins over what the message shows", () => {
    expect(declaredValues(entry("k", "{x} {y}", { values: "x: number" }))).toEqual([{ name: "x", optional: false, type: "number" }]);
    expect(declaredValues(entry("k", "{x} {y}")).map((value) => value.name)).toEqual(["x", "y"]);
  });
});

describe("the typed table's source", () => {
  const source = renderWords([
    {
      area: "demo",
      entries: [
        entry("plain", "Plain"),
        entry("count", "{n, plural, one {# card} other {# cards}}"),
        entry("who", "{who} left", { values: "who: string | null" }),
        entry("lower", "{labelLower}", { values: "label: string", derived: ["labelLower = label.toLowerCase()"] }),
        entry("pause.plan", "Plan"),
        entry("pause.3.3", "Resolve"),
      ],
    },
  ]);
  it("makes a string of a key with no value and a function of one object of the others", () => {
    expect(source).toContain('plain: text("plain"),');
    expect(source).toContain('count: (values: { n: number }): string => i18n._("count", values),');
    expect(source).toContain('who: (values: { who: string | null }): string => {');
    expect(source).toContain('who: values.who ?? "null"');
    expect(source).toContain("const { label } = values;");
    expect(source).toContain("labelLower: label.toLowerCase()");
  });
  it("makes a group of the keys that share what is before their first dot", () => {
    expect(source).toContain('pause: group("pause", GROUP_pause),');
    expect(source).toContain('const GROUP_pause: readonly string[] = ["plan","3.3"];');
  });
  it("refuses a key in two areas", () => {
    expect(() =>
      renderWords([
        { area: "a", entries: [entry("k", "x")] },
        { area: "b", entries: [entry("k", "y")] },
      ]),
    ).toThrow(/k is in a and in b/);
  });
});

describe("a .po file", () => {
  it("reads ids, messages split over lines, escapes and the comments that type a key", () => {
    const text = [
      "# translator comment",
      'msgid ""',
      'msgstr ""',
      '"Language: en\\n"',
      "",
      "#. values: n: number",
      "#. derived: nLabel = String(n)",
      "#. js-lingui-explicit-id",
      'msgid "count"',
      'msgstr ""',
      '"{n, plural, one {# a} "',
      '"other {# b}}"',
      "",
      "#. js-lingui-explicit-id",
      'msgid "quote"',
      'msgstr "say \\"hi\\"\\nnow"',
      "",
    ].join("\n");
    expect(parsePo(text)).toEqual([
      { id: "count", message: "{n, plural, one {# a} other {# b}}", values: "n: number", derived: ["nLabel = String(n)"] },
      { id: "quote", message: 'say "hi"\nnow', values: null, derived: [] },
    ]);
  });
});

describe("a translation checked against English", () => {
  const english = [entry("a", "Hello {name}"), entry("b", "{n, plural, one {# card} other {# cards}}"), entry("c", "x {label}", { derived: ["labelLower = label.toLowerCase()"], values: "label: string" })];
  it("accepts the same keys with the same values, and a derived value", () => {
    expect(compareCatalogue("demo", "it", english, [entry("a", "Ciao {name}"), entry("b", "{n, plural, one {# carta} other {# carte}}"), entry("c", "{labelLower} {label}")])).toEqual([]);
  });
  it("names a missing key, an extra key, an unknown value, an empty message and a broken brace", () => {
    const problems = compareCatalogue("demo", "it", english, [entry("a", "Ciao {nome}"), entry("c", ""), entry("d", "x"), entry("b", "{n, plural, one {# carta} other {# carte}")]);
    expect(problems.join("\n")).toMatch(/a names \{nome\}/);
    expect(problems.join("\n")).toMatch(/c is empty/);
    expect(problems.join("\n")).toMatch(/d is not in English/);
    expect(problems.join("\n")).toMatch(/b does not parse/);
    expect(compareCatalogue("demo", "it", english, [entry("a", "x")]).join("\n")).toMatch(/b is missing/);
  });
  it("names a key written twice, in a translation or in English", () => {
    const twice = [entry("a", "Ciao {name}"), entry("b", "x {n}"), entry("c", "{labelLower} {label}"), entry("a", "Salve {name}")];
    expect(compareCatalogue("demo", "it", english, twice)).toContain("it/demo: a is written twice");
    expect(compareCatalogue("demo", "it", [...english, entry("a", "Hello again {name}")], twice.slice(0, 3))).toContain("en/demo: a is written twice");
  });
});

describe("plural forms of the six menu languages", () => {
  // CLDR plural categories of the whole numbers a menu counts with: one (1), other, and many for a round million in the Romance languages (docs/architecture.md, Menu words).
  const FORMS: Record<string, Record<number, string>> = {
    en: { 0: "other", 1: "one", 2: "other", 5: "other", 21: "other", 1_000_000: "other" },
    it: { 0: "other", 1: "one", 2: "other", 5: "other", 21: "other", 1_000_000: "many" },
    de: { 0: "other", 1: "one", 2: "other", 5: "other", 21: "other", 1_000_000: "other" },
    es: { 0: "other", 1: "one", 2: "other", 5: "other", 21: "other", 1_000_000: "many" },
    fr: { 0: "one", 1: "one", 2: "other", 5: "other", 21: "other", 1_000_000: "many" },
    "pt-BR": { 0: "one", 1: "one", 2: "other", 5: "other", 21: "other", 1_000_000: "many" },
  };
  const MESSAGE = "{n, plural, zero {zero} one {one} two {two} few {few} many {many} other {other}}";
  for (const [locale, forms] of Object.entries(FORMS)) {
    it(`${locale}: Lingui picks the form CLDR names`, () => {
      const i18n = setupI18n({ locale, messages: { [locale]: { m: compileMessage(MESSAGE) } } });
      for (const [count, form] of Object.entries(forms)) expect(i18n._("m", { n: Number(count) }), `${locale} ${count}`).toBe(form);
    });
  }
});

describe("pnpm words build", () => {
  const log = createLog("test");
  function scratch(files: Record<string, string>): string {
    const dir = mkdtempSync(path.join(tmpdir(), "words-test-"));
    for (const [name, text] of Object.entries(files)) {
      mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
      writeFileSync(path.join(dir, name), text);
    }
    cpSync(path.join(ROOT, "lingui.config.ts"), path.join(dir, "lingui.config.ts"));
    symlinkSync(path.join(ROOT, "node_modules"), path.join(dir, "node_modules"));
    return dir;
  }
  const po = (...entries: [string, string][]): string => `msgid ""\nmsgstr ""\n"Language: x\\n"\n\n${entries.map(([id, text]) => `#. js-lingui-explicit-id\nmsgid "${id}"\nmsgstr "${text}"\n`).join("\n")}`;
  const M = "src/ui/words/messages";

  it("compiles two languages and writes the typed table", () => {
    const dir = scratch({ [`${M}/en/demo.po`]: po(["hello", "Hello {name}"]), [`${M}/it/demo.po`]: po(["hello", "Ciao {name}"]) });
    try {
      buildWords(dir, log);
      expect(compileSource(dir)).toContain('hello: (values: { name: string }): string => i18n._("hello", values),');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("refuses a broken brace", () => {
    const dir = scratch({ [`${M}/en/demo.po`]: po(["hello", "Hello {name"]), [`${M}/it/demo.po`]: po(["hello", "Ciao {name}"]) });
    try {
      expect(() => buildWords(dir, log)).toThrow(/does not parse|failed/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("refuses a value English does not pass, and a key a language lacks", () => {
    const dir = scratch({ [`${M}/en/demo.po`]: po(["hello", "Hello {name}"], ["bye", "Bye"]), [`${M}/it/demo.po`]: po(["hello", "Ciao {who}"]) });
    try {
      expect(() => buildWords(dir, log)).toThrow(/names \{who\}[\s\S]*bye is missing|bye is missing[\s\S]*names \{who\}/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

function compileSource(dir: string): string {
  return readFileSync(path.join(dir, "src/ui/words/generated/words.ts"), "utf8");
}
