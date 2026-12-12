// The Rules screen's chrome in English (docs/design-system.md, Rules): the headings, the search field and the lines around a rule. The rules text and its
// page numbers stay as the data gives them. The Italian entry is in it/rules.ts.
import type { Word } from "../types.ts";

export const rules = {
  ruBooks: "Books",
  ruBooksDetail: "Rule books and campaign books",
  ruFanMadeSheets: "Fan-made rules sheets",
  ruGlossary: "Glossary",
  ruSearch: "Search the rules",
  ruNoMatch: "No rule matches.",
  ruChoose: "Choose a rule to read it here.",
  ruOpenInBook: (page: number) => `Open in book · page ${page}`,
  ruSeeAlso: "See also",
  ruRule: "Rule",
  ruMissingId: (id: string) => `Rule ${id} is not in the glossary.`,
  ruMissing: "That rule is not in the glossary.",
} satisfies Record<string, Word>;
