// One category's page of Settings (docs/design-system.md, Settings): its note when it has one, then its rows, the same rows the search and
// the table's panel draw. About is its own page (about.tsx); Saves is the page it is handed (`saves`: phone-saves.native.tsx, or web/backup-group.tsx on the web and the desktop). Language adds the
// card pictures by language under its row, where the build offers them (language-storage.tsx), on every platform, and ends with the credits of the Italian, Spanish and German pictures.
import type { ComponentRef, ReactNode, RefObject } from "react";
import { ScrollView, View } from "react-native";

import { Label, Section } from "../kit/chrome";
import { SettingRows } from "../../play/chrome/setting-row";
import { categoryOf, rowsFor, type CategoryId } from "../../play/chrome/settings-catalog";
import { SETTINGS_PLATFORM } from "../../play/chrome/settings-platform";
import type { AlwaysRow } from "../../play/chrome/settings-words";
import type { TableSettings } from "../../ui/table-settings";
import { useUiScale } from "../../ui/ui-scale";
import { useWords } from "../../ui/words";
import { AboutPage } from "./about";
import { UpdatesPage } from "./updates-page";
import { FanMadeStoragePage } from "./fan-made-storage";
import { languageQueue } from "../images/language/session";
import { LanguageStorage } from "./language-storage";
import { ScrollToEnd } from "./saves-scroll";
import { OnlineSettingsPage } from "../online/block/settings-page";
import { StatisticsPage } from "../stats/settings-page";

export function CategoryPage({
  id,
  settings,
  always,
  onChange,
  saves,
  scrollRef,
}: {
  id: CategoryId;
  settings: TableSettings;
  always: readonly AlwaysRow[];
  onChange: (change: Partial<TableSettings>) => void;
  saves?: ReactNode;
  scrollRef: RefObject<ComponentRef<typeof ScrollView> | null>;
}) {
  const s = useUiScale();
  const w = useWords();
  const category = categoryOf(id, w);
  if (id === "storage") return <FanMadeStoragePage />;
  if (id === "online") return <OnlineSettingsPage rows={<SettingRows rows={rowsFor(category.rows, SETTINGS_PLATFORM)} settings={settings} onChange={onChange} always={always} testPrefix="app-settings" />} />;
  if (id === "community") return <StatisticsPage />;
  if (id === "updates") return <UpdatesPage settings={settings} onChange={onChange} />;
  if (id === "about") return <AboutPage settings={settings} onChange={onChange} scrollRef={scrollRef} />;
  return (
    <View testID={`app-settings-page-${id}`} style={{ gap: 4 * s }}>
      {category.note ? (
        <Label testID={`app-settings-page-${id}-note`} className="pb-1">
          {category.note}
        </Label>
      ) : null}
      {id === "saves" ? <ScrollToEnd.Provider value={() => scrollRef.current?.scrollToEnd({ animated: false })}>{saves}</ScrollToEnd.Provider> : <SettingRows rows={rowsFor(category.rows, SETTINGS_PLATFORM)} settings={settings} onChange={onChange} always={always} testPrefix="app-settings" />}
      {id === "language" && languageQueue ? <LanguageStorage queue={languageQueue} /> : null}
      {id === "language" ? (
        <View testID="app-settings-language-credits" style={{ gap: 4 * s }}>
          <Section title={w.languageCreditsTitle} className="mt-4" />
          <Label testID="app-settings-credits-italian">{w.italianCredits}</Label>
          <Label testID="app-settings-credits-spanish">{w.spanishCredits}</Label>
          <Label testID="app-settings-credits-german">{w.germanCredits}</Label>
        </View>
      ) : null}
      {id === "playing" ? (
        <Label testID="app-settings-feats-note" className="pt-1">
          {w.featsNote}
        </Label>
      ) : null}
    </View>
  );
}
