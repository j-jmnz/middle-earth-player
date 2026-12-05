// The first page of Settings on the web and the desktop (home.tsx is the phone's, unchanged; metro.config.js serves this file in its place on the web platform only, and it imports the phone's by its own name).
// Everything is the phone's but two things. The category list: in the web app's build the line under Saves names the pictures, and Install where the browser shows one
// (play/chrome/web/saves-words.ts); it needs the install state, which a hook reads. CategoryList repeats the phone's; scripts/checks/web-copies.test.ts holds it to it. And the search's
// results: in the desktop app a search for full screen draws the Full screen row itself, under "In Appearance", over the phone's results (web/full-screen-row.tsx), since it is not a catalog row.
import type { ComponentProps } from "react";
import { View } from "react-native";

import { Label, ListRow } from "../kit/chrome";
import { categoriesFor, categoryOf, categorySummary, type CategoryId } from "../../play/chrome/settings-catalog";
import { SETTINGS_PLATFORM } from "../../play/chrome/settings-platform";
import { savesSummary } from "../../play/chrome/web/saves-words";
import type { TableSettings } from "../../ui/table-settings";
import { useUiScale } from "../../ui/ui-scale";
import { fullScreenSearched } from "../../ui/web/full-screen";
import { useInstallPrompt, useStepsNeeded } from "../browser/hooks";
import { webAppBuild } from "../nav/webapp";
import { SearchResults as PhoneSearchResults } from "./home.tsx";
import { FULL_SCREEN, FullScreenRow } from "./web/full-screen-row";

export { changeSettings, QuickSetups } from "./home.tsx";

export function SearchResults(props: ComponentProps<typeof PhoneSearchResults>) {
  const s = useUiScale();
  if (!FULL_SCREEN || !fullScreenSearched(props.query)) return <PhoneSearchResults {...props} />;
  return (
    <View>
      <View testID="app-settings-found-full-screen" style={{ paddingTop: 8 * s }}>
        <Label tone="faint">{`In ${categoryOf("look").title}`}</Label>
        <FullScreenRow />
      </View>
      <PhoneSearchResults {...props} />
    </View>
  );
}

export function CategoryList({ settings, aboutLine, picked, onOpen }: { settings: TableSettings; aboutLine: string; picked?: CategoryId | null; onOpen: (id: CategoryId) => void }) {
  const steps = useStepsNeeded();
  const prompt = useInstallPrompt();
  const installShows = steps || prompt !== null;
  return (
    <View testID="app-settings-categories">
      {categoriesFor(SETTINGS_PLATFORM).map((category) => (
        <ListRow
          key={category.id}
          testID={`app-settings-open-${category.id}`}
          label={category.title}
          detail={category.id === "about" ? aboutLine : category.id === "saves" && webAppBuild() ? savesSummary(installShows) : categorySummary(category.id, settings, SETTINGS_PLATFORM)}
          selected={picked === undefined ? undefined : picked === category.id}
          onPress={() => onOpen(category.id)}
        />
      ))}
    </View>
  );
}
