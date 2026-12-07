// The first-launch sheet's choice of Which pictures (docs/design-system.md, Pictures on this device): three paper chips in one wrapped row and one muted line under them that changes with the pick.
// It shows only while the build lists a fan-made picture (ask-sheet.tsx asks `useFanMade`), so a build with none asks nothing new.
import { View } from "react-native";

import { Text } from "../../../ui/text";
import { PaperChip } from "../../pool/sheet-parts";
import { setWhich } from "./controller";
import type { FanMade } from "./controller";
import { useWhich } from "./hooks";
import { WHICH } from "./state";
import { publisherNames } from "../storage/words";
import { WHICH_SHORT, WHICH_TITLE, whichNote } from "./words";

export function AskWhich({ fanMade }: { fanMade: FanMade }) {
  const which = useWhich();
  return (
    <View testID="pictures-ask-which" accessibilityRole="radiogroup" accessibilityLabel={WHICH_TITLE} className="mt-4">
      <Text accessibilityRole="header" className="mb-2 text-label text-inkLabel">
        {WHICH_TITLE}
      </Text>
      <View className="flex-row flex-wrap">
        {WHICH.map((each) => (
          <PaperChip key={each} testID={`pictures-ask-which-${each}`} label={WHICH_SHORT[each]} selected={which === each} onPress={() => setWhich(each)} />
        ))}
      </View>
      <Text testID="pictures-ask-which-note" className="text-label text-inkMuted">
        {whichNote(which, publisherNames(fanMade.ids), fanMade.bytes)}
      </Text>
    </View>
  );
}
