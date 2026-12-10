// The Printed lists part of the Feats route (docs/design-system-feats.md, Printed lists). Built empty and honest: no list is read from a booklet yet (docs/plans/achievements-and-feats.md, The printed
// achievement lists), so the part says so in one muted line. The list of rows and the parchment sheet replace this when the lists are built; the part's control, test ids and place stay.
import { View } from "react-native";

import { BodyText } from "../kit/chrome";

export const NO_LISTS = "The achievement lists printed in the campaign booklets are not in the app yet.";

export function PrintedLists() {
  return (
    <View testID="feats-lists" className="pt-3">
      <BodyText tone="muted" testID="feats-lists-empty">
        {NO_LISTS}
      </BodyText>
    </View>
  );
}
