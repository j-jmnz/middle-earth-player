// <html lang> follows the Language setting, so a screen reader reads in that language's voice and the browser hyphenates by its rules (use-document-language.ts is the phone's no-op;
// metro.config.js serves this file in its place on the web platform only).
import { useEffect } from "react";
import { useStore } from "zustand";

import { tableSettings } from "../table-settings";
import { languageTag } from "./languages";

export function useDocumentLanguage(): void {
  const language = useStore(tableSettings, (state) => state.settings.language);
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.lang = languageTag(language);
  }, [language]);
}
