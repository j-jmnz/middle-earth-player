import { useLocalSearchParams } from "expo-router";

import { linkedScenario } from "../../../../settings/music/place";
import { MUSIC_SHOWN } from "../../../../settings/music/shown";
import { SettingsView } from "../../../../settings/view";

// One scenario's music (docs/design-system.md, The music pages). A scenario the list does not hold opens the list, and an app that plays no music the first page.
export default function SettingsScenarioMusic() {
  const { scenario } = useLocalSearchParams<{ scenario?: string }>();
  return <SettingsView music={MUSIC_SHOWN ? linkedScenario(scenario) : undefined} />;
}
