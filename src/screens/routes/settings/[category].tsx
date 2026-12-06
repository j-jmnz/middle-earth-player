import { useLocalSearchParams } from "expo-router";

import { categoriesFor } from "../../../play/chrome/settings-catalog";
import { SETTINGS_PLATFORM } from "../../../play/chrome/settings-platform";
import { SettingsView } from "../../settings/view";

// One category's page of Settings (docs/design-system.md, Settings), pushed from the first page. A name that is no category, or one this platform does not list (Storage outside the web
// app), opens the first page.
export default function SettingsCategory() {
  const { category } = useLocalSearchParams<{ category?: string }>();
  return <SettingsView category={categoriesFor(SETTINGS_PLATFORM).find((each) => each.id === category)?.id} />;
}
