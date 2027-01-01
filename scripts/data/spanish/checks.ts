// The checks a Spanish card text passes before the app may show it (docs/architecture.md, Spanish card text): each holds it against our English text of the same field. A card that fails one keeps its
// Spanish name and shows its whole English text; no symbol is guessed and nothing is mended here (a correction is a row of data/overrides-es.json). Pure, so tests read them in Node.

export type TextFields = { text: string; shadow: string; textB: string };
export const TEXT_FIELDS = ["text", "shadow", "textB"] as const;

/** The checks a person may pass for a card after reading it (data/overrides-es.json, `allow`). The rest say the text itself is wrong. */
export const ALLOWABLE_CHECKS = ["errata", "missing", "icons", "labels", "numbers", "keywords", "attachment", "spacing"] as const;
export const CHECKS = [...ALLOWABLE_CHECKS, "markup", "english", "accents"] as const;
export type Check = (typeof CHECKS)[number];

// An icon of our English text is a `[willpower]` mark, or, on a card whose lines the ledger gives (data/printed), the capitalised word. The Spanish text has marks only.
const ICONS = ["willpower", "attack", "defense", "threat", "lore", "leadership", "tactics", "spirit", "baggins", "fellowship"];
const ENGLISH_ICON = new RegExp(`\\[(${ICONS.join("|")})\\]|\\b(${ICONS.map((icon) => icon.charAt(0).toUpperCase() + icon.slice(1)).join("|")})\\b`, "gi");
const SPANISH_ICON = new RegExp(`\\[(${ICONS.join("|")})\\]`, "g");

/**
 * The icons of an English text in order. A plain word is an icon only when it is capitalised ("raise your threat" is no icon) and no part of a name: `names` are the card names that hold an icon's
 * word ("Frodo Baggins", "Sneak Attack").
 */
export function englishIcons(text: string, names: readonly string[] = []): string[] {
  const plain = names.reduce((left, name) => left.split(name).join(" "), text);
  return [...plain.matchAll(ENGLISH_ICON)].flatMap((match) => {
    const word = match[2];
    if (word !== undefined && word.charAt(0) !== word.charAt(0).toUpperCase()) return [];
    return [(match[1] ?? word ?? "").toLowerCase()];
  });
}

/** The card names whose words `englishIcons` must not count, longest first, and the title of the saga's first book, which a flavor line cites. */
export function iconNames(names: readonly string[]): string[] {
  const held = names.filter((name) => name.includes(" ") && englishIcons(name).length > 0);
  return [...new Set([...held, "Fellowship of the Ring"])].sort((a, b) => b.length - a.length || a.localeCompare(b));
}

export const spanishIcons = (text: string): string[] => [...text.matchAll(SPANISH_ICON)].map((match) => match[1] ?? "");

// The bold timing labels, by their word. A qualifier stands before it in English ("Combat Action") and after it in Spanish ("Acción de Combate", "Acción de Planificación de Valor").
const LABELS: readonly { label: string; english: string; spanish: string }[] = [
  { label: "action", english: "Action", spanish: "Acci[oó]n" },
  { label: "response", english: "Response", spanish: "Respuesta" },
  { label: "forced", english: "Forced", spanish: "Obligado|Obligada|Obligatorio|Forzado|Forzada" },
  { label: "whenRevealed", english: "When Revealed", spanish: "Al ser revelad[ao]" },
  { label: "shadow", english: "Shadow", spanish: "Sombra" },
  { label: "setup", english: "Setup", spanish: "Preparaci[oó]n|Inicio" },
  { label: "travel", english: "Travel", spanish: "Viaje|Viajar" },
  { label: "resolution", english: "Resolution", spanish: "Resoluci[oó]n" },
];

const tagless = (text: string): string => text.replace(/<\/?[bi]>/g, "");

/** How many of each timing label a text prints. */
export function timingLabels(text: string, language: "english" | "spanish"): string[] {
  const plain = tagless(text);
  return LABELS.flatMap((entry) => {
    const found = plain.match(new RegExp(`(?<![\\p{L}])(?:${entry[language]})(?:\\s+de\\s+\\p{L}+){0,2}\\s*:`, "giu"))?.length ?? 0;
    return Array<string>(found).fill(entry.label);
  });
}

// A number one language writes as a word where the other writes digits ("the 6th token", "la sexta ficha"; "five cards", "5 cartas"). "One" and "a second" are words of their own, so 1 is never compared.
const NUMBER_WORDS: Readonly<Record<string, string>> = {
  two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10",
  dos: "2", tres: "3", cuatro: "4", cinco: "5", seis: "6", siete: "7", ocho: "8", nueve: "9", diez: "10",
  cuarta: "4", quinta: "5", sexta: "6", "séptima": "7", cuarto: "4", quinto: "5", sexto: "6", "séptimo": "7",
};
const NUMBER = /\d+|(?<![\p{L}])(?:X|[\p{L}]+)(?![\p{L}])/gu;

// A signed number beside a symbol is the rule itself: "-1 [attack]" for "+1 [attack]" is the opposite card. 1 counts here.
const SIGNED = /([+\-–−])\s?(\d+|X)\s*(?=\[(?:[Ww]illpower|[Aa]ttack|[Dd]efense|[Tt]hreat)\]|(?:Willpower|Attack|Defense|Threat)\b)/g;
export const signedNumbers = (text: string): string[] => [...tagless(text).matchAll(SIGNED)].map((match) => `${match[1] === "+" ? "+" : "-"}${match[2]}`).sort();

// The keywords a line prints as sentences of their own, in each language.
const KEYWORDS: readonly { keyword: string; english: RegExp; spanish: RegExp }[] = [
  { keyword: "surge", english: /^Surge$/, spanish: /^Oleada$/ },
  { keyword: "doomed", english: /^Doomed (\d+|X)$/, spanish: /^Maldito (\d+|X)$/ },
  { keyword: "peril", english: /^Peril$/, spanish: /^Peligro$/ },
  { keyword: "ranged", english: /^Ranged$/, spanish: /^A [Dd]istancia$/ },
  { keyword: "sentinel", english: /^Sentinel$/, spanish: /^Centinela$/ },
  { keyword: "restricted", english: /^Restricted$/, spanish: /^Restringid[oa]$/ },
  { keyword: "immune", english: /^Immune to\b/, spanish: /^Inmune al?\b/ },
];

export function keywordsOf(text: string, language: "english" | "spanish"): string[] {
  const sentences = tagless(text)
    .split(/\r?\n|(?<=[.\]]\.?)\s*(?=\p{Lu})/u)
    .map((sentence) => sentence.trim().replace(/\.$/, ""));
  const found = sentences.flatMap((sentence) => KEYWORDS.flatMap((entry) => (entry[language].test(sentence) ? [`${entry.keyword} ${entry[language].exec(sentence)?.[1] ?? ""}`] : [])));
  // A few English records print a keyword twice (the header and the text), so each counts once.
  return [...new Set(found)].sort();
}

// "Counts as a Condition attachment" is "carta Vinculada de Estado", by the trait's word in the table.
const ATTACHMENT = /[Cc]ounts as an? ([A-Z][\w-]+) attachment/g;
const lostAttachment = (english: string, spanish: string, traits: Readonly<Record<string, string>>): boolean =>
  [...tagless(english).matchAll(ATTACHMENT)].some((match) => {
    const word = traits[match[1] ?? ""];
    return word !== undefined && !new RegExp(`vinculada (?:de )?${word}(?![\\p{L}])`, "iu").test(tagless(spanish));
  });

/** The numbers a text prints, but 1. Order is the language's own, so they are sorted. */
export const numbersOf = (text: string): string[] =>
  (tagless(text).match(NUMBER) ?? [])
    .flatMap((word) => (/^\d+$|^X$/.test(word) ? [word] : (NUMBER_WORDS[word.toLowerCase()] ?? [])))
    .filter((number) => number !== "1")
    .sort();

// Words that stand in English and in no Spanish sentence. A card name or a trait in English is one word or two, never two of these.
const ENGLISH_WORDS = /\b(the|and|you|your|when|after|each|this|with|must|from|cannot|until)\b/gi;
// A replacement character, a letter of an old code page (with "¡" after a letter, its í), a mis-read UTF-8 pair, a question mark inside a word or as a quotation mark, or a word whose á was lost.
const BROKEN = /[\u0080-\u009f\u201a\ufffd¢£¤]|\p{L}¡|Ã.|Â.|\p{L}\?\p{L}|\?<b>|\.\?|(?<![\p{L}])(?:rea|dem s|m s|est)(?![\p{L}])/u;

// A hyphen word of the English cards that the Spanish ones translate.
const ENGLISH_HYPHEN = /\bRing-bearer/i;

export const isEnglish = (text: string): boolean => ENGLISH_HYPHEN.test(text) || (tagless(text).match(ENGLISH_WORDS)?.length ?? 0) >= 2;
export const brokenAccents = (text: string): boolean => BROKEN.test(text);

/** Only `<b>` and `<i>`, each closed on its line, no bracket that is not an icon mark, and no quotation mark an export left. */
export function badMarkup(text: string): boolean {
  if (text.includes('""') || /^\s*"\s*$/m.test(text)) return true;
  for (const line of text.split("\n")) {
    const open: string[] = [];
    for (const [, slash, tag] of line.matchAll(/<(\/?)([bi])>/g)) {
      if (!slash) open.push(tag ?? "");
      else if (open.pop() !== tag) return true;
    }
    if (open.length > 0) return true;
  }
  const rest = text.replace(/<\/?[bi]>/g, "").replace(SPANISH_ICON, "");
  return /[<>[\]]|&\w+;/.test(rest);
}

// Two words joined at a tag: a letter right after a closing tag, or right before an opening one. A person may pass it, since a plural ending after a bold trait is right.
const JOINED = /<\/[bi]>(?:<\/[bi]>)*\p{L}|\p{L}(?:<[bi]>)+/u;

export const joinedWords = (text: string): boolean => JOINED.test(text);

const same = (left: readonly string[], right: readonly string[]): boolean => left.length === right.length && left.every((item, index) => item === right[index]);

/** The checks the Spanish fields fail against the English ones, each once, in the order of CHECKS. */
export function textProblems(english: TextFields, spanish: TextFields, names: readonly string[] = [], traits: Readonly<Record<string, string>> = {}): Check[] {
  const failed = new Set<Check>();
  for (const field of TEXT_FIELDS) {
    const [en, es] = [english[field], spanish[field]];
    if ((en === "") !== (es === "")) failed.add("missing");
    if (es === "") continue;
    if (badMarkup(es)) failed.add("markup");
    if (isEnglish(es)) failed.add("english");
    if (brokenAccents(es)) failed.add("accents");
    if (joinedWords(es)) failed.add("spacing");
    if (en === "") continue;
    if (!same(englishIcons(en, names), spanishIcons(es))) failed.add("icons");
    if (!same(timingLabels(en, "english").sort(), timingLabels(es, "spanish").sort())) failed.add("labels");
    if (!same(numbersOf(en), numbersOf(es)) || !same(signedNumbers(en), signedNumbers(es))) failed.add("numbers");
    if (!same(keywordsOf(en, "english"), keywordsOf(es, "spanish"))) failed.add("keywords");
    if (lostAttachment(en, es, traits)) failed.add("attachment");
  }
  return CHECKS.filter((check) => failed.has(check));
}
