// The sentence a control of the Online save group leaves, drawn in the row under the state's button or choices so it is in view where the player pressed (docs/design-system.md, Settings).
// The region is always there, so a screen reader announces the sentence when it appears.
import { View } from "react-native";

import type { Say } from "../../account/words";
import { Label } from "../../kit/chrome";

export function Said({ said }: { said: Say | null }) {
  return (
    <View accessibilityLiveRegion="polite" testID="app-settings-online-said-region">
      {said ? (
        <Label testID="app-settings-online-said" tone={said.failed ? "danger" : "muted"}>
          {said.text}
        </Label>
      ) : null}
    </View>
  );
}
