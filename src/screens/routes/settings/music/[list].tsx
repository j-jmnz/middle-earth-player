import { useLocalSearchParams } from "expo-router";

import { listPlace } from "../../../settings/music/place";
import { MUSIC_SHOWN } from "../../../settings/music/shown";
import { SettingsView } from "../../../settings/view";

// A list of the Sound page (docs/design-system.md, The music pages): My playlist, or Music by scenario. A name that is neither opens the first page, as it does where the app plays no music.
export default function SettingsMusic() {
  const { list } = useLocalSearchParams<{ list?: string }>();
  return <SettingsView music={MUSIC_SHOWN ? listPlace(list) : undefined} />;
}
