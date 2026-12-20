// The Language row's line on Settings' first page (docs/design-system.md, Settings): the menus' language, then the languages whose card pictures are on the device ("Menus: English · Pictures: Italiano").
// The catalog says the menus alone (settings-catalog.ts, categorySummary); this hook adds the pictures from the language queue (images/language/session.ts). One string from one selector, so a download's
// progress that leaves the held languages alone renders nothing. A build with no language queue keeps the catalog's line.
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";

import type { CategoryId } from "../../play/chrome/settings-catalog";
import type { TableSettings } from "../../ui/table-settings";
import { LANGUAGE_NAMES } from "../../ui/words/languages";
import { listWords } from "../../ui/words/list";
import { useWords, type Words } from "../../ui/words";
import { countOf, NO_FILES } from "../images/fan-made/plan";
import type { FanMadeState } from "../images/fan-made/run";
import { groupOf } from "../images/language/files";
import { languageQueue, QUEUE_FILES, QUEUE_LANGUAGES } from "../images/language/session";
import { LANGUAGE_WORDS } from "../images/language/words";

const INERT = createStore<FanMadeState>()(() => ({ scanned: false, held: NO_FILES, runs: {} }));
const STORE = languageQueue ? languageQueue.store : INERT;

/** The names of the languages with at least one card picture on the device, joined, or "" when none is. */
export function useHeldLanguages(): string {
  const w = useWords();
  return useStore(STORE, (state) =>
    listWords(
      QUEUE_LANGUAGES.filter((code) => countOf(QUEUE_FILES, groupOf(code), state.held).held > 0).map((code) => LANGUAGE_WORDS[code].name(w)),
      "and",
      w,
    ),
  );
}

/** The Language row's own line; another category's row keeps the catalog's line. */
export function languageDetail(id: CategoryId, settings: TableSettings, held: string, w: Words): string | null {
  if (id !== "language") return null;
  return w.summaryLanguage({ menus: LANGUAGE_NAMES[settings.language], pictures: held === "" ? null : held });
}
