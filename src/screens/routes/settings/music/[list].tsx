import { useLocalSearchParams } from "expo-router";

import { categoriesFor } from "../../../../play/chrome/settings-catalog";
import type { MusicPage } from "../../../../play/chrome/setting-row";
import { SCREEN_PLATFORM } from "../../../settings/platform";
import { SettingsView } from "../../../settings/view";

const LISTS: readonly MusicPage[] = ["playlist", "scenarios"];

// A list of the Sound page (docs/design-system.md, Settings): My playlist, or the scenarios with a choice of their own. A name that is neither opens the first page, as it does where the app plays no music.
export default function SettingsMusic() {
  const { list } = useLocalSearchParams<{ list?: string }>();
  return <SettingsView music={SCREEN_PLATFORM.music && categoriesFor(SCREEN_PLATFORM).some((each) => each.id === "sound") ? LISTS.find((each) => each === list) : undefined} />;
}
