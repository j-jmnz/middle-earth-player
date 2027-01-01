// What a screen reader is told of words in the card text's language: their language, and a Spanish name for each symbol of a Spanish text (card-text.ts writes it as its bracket word,
// `[willpower]`; docs/design-system-table.md, Cards in Spanish). They are card words, so they follow the card text and not the menus' catalogue.

/** The props that say a text's language: the phone reads `accessibilityLanguage`, the web `lang`. Nothing for the menus' own language. */
export const inLanguage = (language: "es" | "en" | undefined): object =>
  language === undefined ? {} : { accessibilityLanguage: language === "es" ? "es-ES" : "en-US", lang: language };

const SYMBOLS: Readonly<Record<string, string>> = {
  willpower: "voluntad",
  attack: "ataque",
  defense: "defensa",
  threat: "amenaza",
  leadership: "Liderazgo",
  tactics: "Táctica",
  spirit: "Espíritu",
  lore: "Saber",
  fellowship: "Comunidad",
  baggins: "Bolsón",
};

export const spanishSymbol = (word: string): string => SYMBOLS[word.toLowerCase()] ?? word;
