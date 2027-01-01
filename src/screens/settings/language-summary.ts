// The Language row's line on Settings' first page (docs/design-system.md, Settings): the menus' language, the card text's where it is not English, then the card pictures', in the page's order
// ("Menus: Español · Text: Español · Pictures: Italiano").
// The catalog says the menus alone (settings-catalog.ts, categorySummary); this hook adds the pictures from the language queue (images/language/session.ts). One string from one selector, so a download's
// progress that leaves the shown language alone renders nothing. A build with no language queue keeps the catalog's line.
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";

import type { CategoryId } from "../../play/chrome/settings-catalog";
import type { TableSettings } from "../../ui/table-settings";
import { LANGUAGE_NAMES, shownCardTextLanguage, type PictureLanguage } from "../../ui/words/languages";
import type { Words } from "../../ui/words";
import { NO_FILES } from "../images/fan-made/plan";
import type { FanMadeState } from "../images/fan-made/run";
import { languageQueue, shownPictureLanguage } from "../images/language/session";

const INERT = createStore<FanMadeState>()(() => ({ scanned: false, held: NO_FILES, runs: {} }));
const STORE = languageQueue ? languageQueue.store : INERT;

/** The name of the language the cards show their pictures in, or "" in a build that offers English alone. */
export function usePictureLanguageName(chosen: PictureLanguage | null): string {
  return useStore(STORE, (state) => (languageQueue ? LANGUAGE_NAMES[shownPictureLanguage(chosen, state.held)] : ""));
}

/** The Language row's own line; another category's row keeps the catalog's line. */
export function languageDetail(id: CategoryId, settings: TableSettings, pictures: string, w: Words): string | null {
  if (id !== "language") return null;
  // The card text is said only where it is not English.
  const text = shownCardTextLanguage(settings.cardTextLanguage, settings.language);
  return w.summaryLanguage({ menus: LANGUAGE_NAMES[settings.language], pictures: pictures === "" ? null : pictures, text: text === "en" ? null : LANGUAGE_NAMES[text] });
}
