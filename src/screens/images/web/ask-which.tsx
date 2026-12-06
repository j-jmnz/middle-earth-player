// The first-launch sheet's choice of Which pictures (docs/design-system.md, Pictures on this device): three paper chips, each with its line under it. It shows only while the build lists a
// fan-made picture (ask-sheet.tsx asks `useFanMade`), so a build with none asks nothing new.
import { View } from "react-native";

import { Text } from "../../../ui/text";
import { PaperChip } from "../../pool/sheet-parts";
import { setWhich } from "./controller";
import type { FanMade } from "./controller";
import { usePicturePrefs } from "./hooks";
import { WHICH, type Which } from "./state";
import { publisherNames, WHICH_LABEL, WHICH_TITLE, whichLine } from "./words";

export function AskWhich({ fanMade }: { fanMade: FanMade }) {
  const which = usePicturePrefs().which;
  const names = publisherNames(fanMade.ids);
  return (
    <View testID="pictures-ask-which" accessibilityRole="radiogroup" accessibilityLabel={WHICH_TITLE} className="mt-4">
      <Text accessibilityRole="header" className="mb-2 text-label text-inkLabel">
        {WHICH_TITLE}
      </Text>
      {WHICH.map((each: Which) => (
        <View key={each} className="mb-2">
          <View className="flex-row">
            <PaperChip testID={`pictures-ask-which-${each}`} label={WHICH_LABEL[each]} selected={which === each} onPress={() => setWhich(each)} stretch />
          </View>
          <Text className="mt-1 text-label text-inkMuted">{whichLine(each, names, fanMade.bytes)}</Text>
        </View>
      ))}
    </View>
  );
}
