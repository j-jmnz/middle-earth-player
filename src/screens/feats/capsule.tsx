// The Feats capsule beside History in the header of Campaigns and of Scenarios (docs/design-system-feats.md, Feats screen): the word Feats, with no dot, count, badge or ring. With the Feats setting Off it is not drawn.
import { useRouter } from "expo-router";
import { useStore } from "zustand";

import { tableSettings } from "../../ui/table-settings";
import { useWords } from "../../ui/words";
import { PillButton } from "../kit/chrome";

export function FeatsCapsule() {
  const router = useRouter();
  const w = useWords();
  const shown = useStore(tableSettings, (state) => state.settings.feats !== "off");
  if (!shown) return null;
  return <PillButton label={w.hubFeats} testID="feats-open" accessibilityLabel={w.hubFeatsLabel} onPress={() => router.push("/feats")} />;
}
