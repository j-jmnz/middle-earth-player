// The first page of Settings on the web and the desktop (home.tsx is the phone's, unchanged; metro.config.js serves this file in its place on the web platform only, and it imports the phone's by its own name).
// Everything is the phone's but two things. The category list: in the web app's build, which stores when the last backup was made (browser/prefs.ts), the line under Saves is that day or
// "No backup yet" (browser/words.ts), and the line under Storage is what the downloads weigh on this device ("412 MB on this device", "Nothing downloaded"; images/web/storage-hooks.ts: one
// number, worked out once for each change, and the catalog's line until the sizes are known); a hook reads each. CategoryList repeats the phone's; scripts/checks/web-copies.test.ts holds it to it. And the search's
// results: in the desktop app a search for full screen draws the Full screen row itself, under "In Appearance", over the phone's results (web/full-screen-row.tsx), since it is not a catalog row.
import type { ComponentProps } from "react";
import { View } from "react-native";

import { Label, ListRow } from "../kit/chrome";
import { categoriesFor, categoryOf, categorySummary, type CategoryId } from "../../play/chrome/settings-catalog";
import { storageDetail, useFanMadeSummary } from "./fan-made-summary";
import { statsDetail, useStatsLine } from "../stats/summary";
import { languageDetail, usePictureLanguageName } from "./language-summary";
import { SCREEN_PLATFORM } from "./platform";
import type { TableSettings } from "../../ui/table-settings";
import { useUiScale } from "../../ui/ui-scale";
import { useWords } from "../../ui/words";
import { fullScreenSearched } from "../../ui/web/full-screen";
import { useBackedUpAt } from "../browser/hooks";
import { backupLine, localDay } from "../browser/words";
import { useStorageLine } from "../images/web/storage-hooks";
import { webAppBuild } from "../nav/webapp";
import { SearchResults as PhoneSearchResults } from "./home.tsx";
import { FULL_SCREEN, FullScreenRow } from "./web/full-screen-row";

export { changeSettings, QuickSetups } from "./home.tsx";

export function SearchResults(props: ComponentProps<typeof PhoneSearchResults>) {
  const s = useUiScale();
  const w = useWords();
  if (!FULL_SCREEN || !fullScreenSearched(props.query)) return <PhoneSearchResults {...props} />;
  return (
    <View>
      <View testID="app-settings-found-full-screen" style={{ paddingTop: 8 * s }}>
        <Label>{w.settingsInCategory({ category: categoryOf("look", w).title })}</Label>
        <FullScreenRow />
      </View>
      <PhoneSearchResults {...props} />
    </View>
  );
}

export function CategoryList({ settings, aboutLine, picked, onOpen }: { settings: TableSettings; aboutLine: string; picked?: CategoryId | null; onOpen: (id: CategoryId) => void }) {
  // In a build that downloads fan-made pictures, the Storage row says the state of the downloads.
  const fanLine = useFanMadeSummary();
  const w = useWords();
  const statsLine = useStatsLine();
  // The Language row names the menus' language and the language the cards show their pictures in.
  const pictureLanguage = usePictureLanguageName(settings.pictureLanguage);
  const backedUpAt = useBackedUpAt();
  const storageLine = useStorageLine();
  // The lines the web app's build says in place of the catalog's: the last backup's day under Saves, and the size on this device under Storage once it is known.
  const webLine = (id: CategoryId): string | null => {
    if (!webAppBuild()) return null;
    if (id === "saves") return backupLine(backedUpAt, localDay, w);
    return id === "storage" && storageLine !== "" ? storageLine : null;
  };
  return (
    <View testID="app-settings-categories">
      {categoriesFor(SCREEN_PLATFORM, w).map((category) => (
        <ListRow
          key={category.id}
          testID={`app-settings-open-${category.id}`}
          label={category.title}
          detail={category.id === "updates" ? aboutLine : (webLine(category.id) ?? storageDetail(category.id, fanLine) ?? languageDetail(category.id, settings, pictureLanguage, w) ?? statsDetail(category.id, statsLine) ?? categorySummary(category.id, settings, SCREEN_PLATFORM, w))}
          selected={picked === undefined ? undefined : picked === category.id}
          onPress={() => onOpen(category.id)}
        />
      ))}
    </View>
  );
}
