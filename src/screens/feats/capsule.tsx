// The Feats capsule beside History in the header of Campaigns and of Scenarios (docs/design-system-feats.md, Feats screen): the word Feats, with no dot, count, badge or ring. With the Feats setting Off it is not drawn, nor where the hubs' menu (a window with a dock) or the sidebar (a large one) holds it.
import { useRouter } from "expo-router";
import { useStore } from "zustand";

import { tableSettings } from "../../ui/table-settings";
import { useSizeClass } from "../../ui/use-size-class";
import { useWords } from "../../ui/words";
import { PillButton } from "../kit/chrome";

export function FeatsCapsule() {
  const router = useRouter();
  const w = useWords();
  const shown = useStore(tableSettings, (state) => state.settings.feats !== "off");
  const { rail, large } = useSizeClass();
  if (!shown || !rail || large) return null;
  return <PillButton label={w.hubFeats} testID="feats-open" accessibilityLabel={w.hubFeatsLabel} onPress={() => router.push("/feats")} />;
}
