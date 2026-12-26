// The first page of Settings (docs/design-system.md, Settings; user decision, 2026-11-21): the categories, each with what it is set to now,
// the quick presets, and the search's results in their place while a query is typed. The categories and the search are
// settings-catalog.ts, the presets settings-presets.ts; the rows are setting-row.tsx.
import { View } from "react-native";

import { BodyText, Label, ListRow, Section, TextButton } from "../kit/chrome";
import { SettingRow, type MusicPage } from "../../play/chrome/setting-row";
import { ownScenarios } from "./music/listed";
import { categoriesFor, categoryOf, categorySummary, drawnFor, searchSettings, type CategoryId } from "../../play/chrome/settings-catalog";
import { quickSetups, setupInUse, type QuickSetup } from "../../play/chrome/settings-presets";
import { SETTINGS_PLATFORM } from "../../play/chrome/settings-platform";
import { storageDetail, useFanMadeSummary } from "./fan-made-summary";
import { statsDetail, useStatsLine } from "../stats/summary";
import { languageDetail, usePictureLanguageName } from "./language-summary";
import { SCREEN_PLATFORM } from "./platform";
import type { AlwaysRow } from "../../play/chrome/settings-words";
import { announce } from "../../ui/announce";
import { tableSettings, type TableSettings } from "../../ui/table-settings";
import { useUiScale } from "../../ui/ui-scale";
import { useWords } from "../../ui/words";

type Change = Partial<TableSettings>;

/**
 * The categories as list rows, each with its current values under its name; Updates' line is `aboutLine` (the version, or the release
 * offered). In a list-detail pane `picked` marks the open category (null while the search's results fill the detail); undefined outside one.
 */
export function CategoryList({ settings, aboutLine, picked, onOpen }: { settings: TableSettings; aboutLine: string; picked?: CategoryId | null; onOpen: (id: CategoryId) => void }) {
  // In a build that downloads fan-made pictures, the Storage row says the state of the downloads.
  const fanLine = useFanMadeSummary();
  const w = useWords();
  const statsLine = useStatsLine();
  // The Language row names the menus' language and the language the cards show their pictures in.
  const pictureLanguage = usePictureLanguageName(settings.pictureLanguage);
  return (
    <View testID="app-settings-categories">
      {categoriesFor(SCREEN_PLATFORM, w).map((category) => (
        <ListRow
          key={category.id}
          testID={`app-settings-open-${category.id}`}
          label={category.title}
          detail={category.id === "updates" ? aboutLine : (storageDetail(category.id, fanLine) ?? languageDetail(category.id, settings, pictureLanguage, w) ?? statsDetail(category.id, statsLine) ?? categorySummary(category.id, settings, SCREEN_PLATFORM, w))}
          selected={picked === undefined ? undefined : picked === category.id}
          onPress={() => onOpen(category.id)}
        />
      ))}
    </View>
  );
}

function SetupRow({ setup, settings, onChange }: { setup: QuickSetup; settings: TableSettings; onChange: (change: Change) => void }) {
  const s = useUiScale();
  const w = useWords();
  const inUse = setupInUse(settings, setup);
  return (
    <View testID={`app-settings-setup-${setup.id}`} className="min-h-touch flex-row items-center" style={{ gap: 12 * s, paddingVertical: 6 * s }}>
      <View className="min-w-0 flex-1">
        <BodyText className="font-semibold">{setup.title}</BodyText>
        <Label>{setup.line}</Label>
      </View>
      {inUse ? (
        <Label testID={`app-settings-setup-${setup.id}-in-use`}>{w.presetInUse}</Label>
      ) : (
        <TextButton
          label={w.presetUse}
          tone="accent"
          testID={`app-settings-setup-${setup.id}-use`}
          accessibilityLabel={w.a11yUseSetup({ title: setup.title })}
          onPress={() => {
            onChange(setup.change);
            announce(w.a11ySetupInUse({ title: setup.title }));
          }}
        />
      )}
    </View>
  );
}

/** The quick presets: each changes several settings at once and says In use while all of them have its values. `first`: they lead the column. */
export function QuickSetups({ settings, onChange, first = false }: { settings: TableSettings; onChange: (change: Change) => void; first?: boolean }) {
  const w = useWords();
  return (
    <View testID="app-settings-setups" className={first ? undefined : "mt-4"}>
      <Section title={w.presetsTitle} />
      <Label className="pb-1">{w.presetsLine}</Label>
      {quickSetups(SETTINGS_PLATFORM, w).map((setup) => (
        <SetupRow key={setup.id} setup={setup} settings={settings} onChange={onChange} />
      ))}
    </View>
  );
}

/** What a query finds: each setting with its category over it, working in place, then the categories whose names match. */
export function SearchResults({ query, settings, always, onChange, onOpen, onOpenMusic }: { query: string; settings: TableSettings; always: readonly AlwaysRow[]; onChange: (change: Change) => void; onOpen: (id: CategoryId) => void; onOpenMusic: (page: MusicPage) => void }) {
  const s = useUiScale();
  const w = useWords();
  // A setting that is not drawn as the settings are now (Portrait size in the Full cards look) is not a result either.
  const hits = searchSettings(query, SCREEN_PLATFORM, w).filter((hit) => hit.kind !== "setting" || drawnFor(hit.id, settings));
  if (hits.length === 0) {
    return (
      <BodyText testID="app-settings-no-match" tone="muted" className="mt-4">
        {w.settingsNoMatch({ query: query.trim() })}
      </BodyText>
    );
  }
  return (
    <View testID="app-settings-results" style={{ gap: 8 * s, paddingTop: 8 * s }}>
      {hits.map((hit) =>
        hit.kind === "setting" ? (
          <View key={hit.id}>
            <Label>{w.settingsInCategory({ category: categoryOf(hit.home, w).title })}</Label>
            <SettingRow id={hit.id} settings={settings} onChange={onChange} always={always} testPrefix="app-settings" onOpen={onOpenMusic} ownScenarios={ownScenarios(settings.scenarioMusic).length} />
          </View>
        ) : (
          <ListRow key={`category-${hit.id}`} testID={`app-settings-found-${hit.id}`} label={w.settingsOpenCategory({ category: categoryOf(hit.id, w).title })} onPress={() => onOpen(hit.id)} />
        ),
      )}
    </View>
  );
}

/** Changes a setting from any Settings page; the store saves it. */
export const changeSettings = (change: Change) => tableSettings.getState().update(change);
