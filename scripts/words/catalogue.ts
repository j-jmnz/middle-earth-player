// The menu words' catalogues (docs/architecture.md, Menu words): reads a `.po` area file, finds the named values an ICU message uses, and writes the typed table from the English
// catalogue. Pure functions over text, so a test can hold each rule; `build.ts` does the file work.
import { parse, type Token } from "@messageformat/parser";

/** One catalogue entry: the message, and the comments the English entry carries to type it. */
export type Entry = { id: string; message: string; values: string | null; derived: readonly string[] };

/** The `.po` text of one area as entries, in file order. A header entry (empty id) is skipped. */
export function parsePo(text: string): Entry[] {
  const entries: Entry[] = [];
  for (const block of text.split(/\n{2,}/)) {
    const id = /^msgid "((?:[^"\\]|\\.)*)"$/m.exec(block)?.[1];
    if (id === undefined || id === "") continue;
    const message = /^msgstr (?:"(?:[^"\\]|\\.)*"\n?)+/m.exec(block);
    if (!message) throw new Error(`${id}: no msgstr`);
    const joined = [...message[0].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((part) => unescape(part[1] ?? "")).join("");
    const comments = [...block.matchAll(/^#\. (.*)$/gm)].map((line) => line[1] ?? "");
    entries.push({
      id: unescape(id),
      message: joined,
      values: comments.find((line) => line.startsWith("values:"))?.slice("values:".length).trim() ?? null,
      derived: comments.filter((line) => line.startsWith("derived:")).map((line) => line.slice("derived:".length).trim()),
    });
  }
  return entries;
}

function unescape(text: string): string {
  return text.replace(/\\(.)/g, (_all, char: string) => (char === "n" ? "\n" : char === "t" ? "\t" : char));
}

/** The named values a message uses, each with the type its use gives it: a plural or ordinal value is a number, a select value is the union of its options (a boolean for true and other), the rest are strings. */
export function valuesIn(message: string): Map<string, string> {
  const found = new Map<string, string>();
  const note = (name: string, type: string): void => {
    const before = found.get(name);
    if (before === undefined || (before === "string" && type !== "string") || (before !== "number" && type === "number")) found.set(name, type);
  };
  const walk = (tokens: readonly Token[]): void => {
    for (const token of tokens) {
      if (token.type === "argument") note(token.arg, "string");
      else if (token.type === "function") note(token.arg, "string");
      else if (token.type === "plural" || token.type === "selectordinal") {
        note(token.arg, "number");
        for (const one of token.cases) walk(one.tokens);
      } else if (token.type === "select") {
        const keys = token.cases.map((one) => one.key);
        const bare = keys.filter((key) => key !== "other");
        const boolean = bare.length > 0 && bare.every((key) => key === "true" || key === "false");
        const nullable = bare.length === 1 && bare[0] === "null";
        note(token.arg, boolean ? "boolean" : nullable ? "string | null" : keys.map((key) => JSON.stringify(key)).join(" | "));
        for (const one of token.cases) walk(one.tokens);
      }
    }
  };
  walk(parse(message));
  return found;
}

/** The names of the values a message uses. */
export function valueNames(message: string): string[] {
  return [...valuesIn(message).keys()];
}

/** The parts of an annotation `name: type, other?: type`, split where the comma is outside brackets and quotes. */
export function annotationParts(values: string): { name: string; optional: boolean; type: string }[] {
  const parts: string[] = [];
  let depth = 0;
  let quote = "";
  let start = 0;
  for (let at = 0; at < values.length; at++) {
    const char = values.charAt(at);
    if (quote !== "") {
      if (char === quote) quote = "";
    } else if (char === '"' || char === "'") quote = char;
    else if ("([{<".includes(char)) depth++;
    else if (")]}>".includes(char)) depth--;
    else if (char === "," && depth === 0) {
      parts.push(values.slice(start, at));
      start = at + 1;
    }
  }
  parts.push(values.slice(start));
  return parts
    .map((part) => part.trim())
    .filter((part) => part !== "")
    .map((part) => {
      const colon = part.indexOf(":");
      if (colon < 0) throw new Error(`a value annotation needs "name: type": ${part}`);
      const name = part.slice(0, colon).trim();
      return { name: name.replace(/\?$/, ""), optional: name.endsWith("?"), type: part.slice(colon + 1).trim() };
    });
}

/** The values an English entry declares: its annotation where it has one, else what its message shows. */
export function declaredValues(entry: Entry): { name: string; optional: boolean; type: string }[] {
  if (entry.values !== null) return annotationParts(entry.values);
  return [...valuesIn(entry.message)].map(([name, type]) => ({ name, optional: false, type }));
}

/** The name a derived value is given: `labelLower = label.toLowerCase()` gives `labelLower`. */
export function derivedName(line: string): string {
  const name = /^([A-Za-z_]\w*)\s*=/.exec(line)?.[1];
  if (name === undefined) throw new Error(`a derived line needs "name = expression": ${line}`);
  return name;
}

/** Every name a message of this entry's key may use: the declared values and the derived ones. */
export function allowedNames(entry: Entry): Set<string> {
  return new Set([...declaredValues(entry).map((value) => value.name), ...entry.derived.map(derivedName)]);
}

const quote = (text: string): string => JSON.stringify(text);

/** The typed table's source: one `makeWords(i18n)` that returns every English key, a string or a function of its named values, and a group (`id.rest` keys) as a record of strings. */
export function renderWords(areas: readonly { area: string; entries: readonly Entry[] }[]): string {
  const lines: string[] = [];
  const groups = new Map<string, string[]>();
  const seen = new Map<string, string>();
  for (const { area, entries } of areas) {
    lines.push(`    // ${area}`);
    for (const entry of entries) {
      const before = seen.get(entry.id);
      if (before !== undefined) throw new Error(`the key ${entry.id} is in ${before} and in ${area}`);
      seen.set(entry.id, area);
      const dot = entry.id.indexOf(".");
      if (dot > 0) {
        const name = entry.id.slice(0, dot);
        const ids = groups.get(name) ?? [];
        if (ids.length === 0) groups.set(name, ids);
        ids.push(entry.id.slice(dot + 1));
        if (ids.length === 1) lines.push(`    ${name}: group(${quote(name)}, GROUP_${name}),`);
        continue;
      }
      const values = declaredValues(entry);
      const key = /^[A-Za-z_]\w*$/.test(entry.id) ? entry.id : quote(entry.id);
      if (values.length === 0 && entry.derived.length === 0) {
        lines.push(`    ${key}: text(${quote(entry.id)}),`);
        continue;
      }
      const type = `{ ${values.map((value) => `${value.name}${value.optional ? "?" : ""}: ${value.type}`).join("; ")} }`;
      // Lingui reads a null value as missing, so a nullable value reaches the message as the word "null", which `{name, select, null {...} other {...}}` matches.
      const nullable = values.filter((value) => /\|\s*null\b/.test(value.type)).map((value) => `${value.name}: values.${value.name} ?? "null"`);
      const derived = entry.derived.map((line) => `${derivedName(line)}: ${line.replace(/^[^=]*=\s*/, "")}`);
      if (nullable.length === 0 && derived.length === 0) {
        lines.push(`    ${key}: (values: ${type}): string => i18n._(${quote(entry.id)}, values),`);
        continue;
      }
      const used = values.map((value) => value.name).filter((name) => derived.some((line) => new RegExp(`\\b${name}\\b`).test(line.slice(line.indexOf(":") + 1))));
      lines.push(`    ${key}: (values: ${type}): string => {`);
      if (used.length > 0) lines.push(`      const { ${used.join(", ")} } = values;`);
      lines.push(`      return i18n._(${quote(entry.id)}, { ...values, ${[...nullable, ...derived].join(", ")} });`);
      lines.push("    },");
    }
  }
  const declarations = [...groups].map(([name, ids]) => `const GROUP_${name}: readonly string[] = ${JSON.stringify(ids)};`);
  return [
    "// Generated by `pnpm words build` from the English catalogue (src/ui/words/messages/en). Do not edit.",
    "// A key with no value is a string; a key with values is a function of one object of named values; a group is a record of strings by the id after the first dot.",
    'import type { I18n } from "@lingui/core";',
    "",
    "/** The words a group holds, by the id after the first dot of their keys. */",
    "export type WordGroup = Readonly<Record<string, string | undefined>>;",
    "",
    ...declarations,
    "",
    "/** The words of one language: each key reads its message from that language's `I18n` instance when it is built or called. */",
    "export function makeWords(i18n: I18n) {",
    "  const text = (id: string): string => i18n._(id);",
    "  const group = (name: string, ids: readonly string[]): WordGroup => Object.fromEntries(ids.map((id) => [id, i18n._(`${name}.${id}`)]));",
    "  return {",
    ...lines,
    "  } as const;",
    "}",
    "",
    "export type Words = ReturnType<typeof makeWords>;",
    "",
  ].join("\n");
}

/** What is wrong with a translation catalogue against the English one of the same area: a key written twice (in either file), a key it lacks, a key English lacks, a value it names that English does not declare, or a message that does not parse. */
export function compareCatalogue(area: string, locale: string, english: readonly Entry[], other: readonly Entry[]): string[] {
  const problems: string[] = [];
  for (const [name, entries] of [["en", english], [locale, other]] as const) {
    const seen = new Set<string>();
    for (const entry of entries) {
      if (seen.has(entry.id)) problems.push(`${name}/${area}: ${entry.id} is written twice`);
      seen.add(entry.id);
    }
  }
  const byId = new Map(english.map((entry) => [entry.id, entry]));
  const ids = new Set(other.map((entry) => entry.id));
  for (const entry of english) if (!ids.has(entry.id)) problems.push(`${locale}/${area}: ${entry.id} is missing`);
  for (const entry of other) {
    const source = byId.get(entry.id);
    if (source === undefined) {
      problems.push(`${locale}/${area}: ${entry.id} is not in English`);
      continue;
    }
    if (entry.message.trim() === "") problems.push(`${locale}/${area}: ${entry.id} is empty`);
    try {
      const allowed = allowedNames(source);
      for (const name of valueNames(entry.message)) if (!allowed.has(name)) problems.push(`${locale}/${area}: ${entry.id} names {${name}}, which English does not pass`);
    } catch (error) {
      problems.push(`${locale}/${area}: ${entry.id} does not parse: ${String(error)}`);
    }
  }
  return problems;
}
