// The sentence a control of the Saves page's sections leaves, drawn in the section whose control ran, so it is in view where the player pressed (docs/design-system.md, Settings). The live region is always
// there, so a screen reader announces the sentence when it appears; while nothing is said it is empty and takes back the section's 10 pt gap (`gap-2.5`, `TitledSection`), so it leaves no space.
import { View } from "react-native";

import type { Say } from "../../account/words";
import { BodyText, Label } from "../../kit/chrome";

/** `body` sets it in body size, for the line under a field (a wrong code); the default is label size under a section's buttons. `region` names the live region where a page holds two (the Account section's). */
export function Said({ said, body = false, region = "app-settings-online-said-region" }: { said: Say | null; body?: boolean; region?: string }) {
  const tone = said?.failed ? "danger" : "muted";
  return (
    <View accessibilityLiveRegion="polite" testID={region} className={said ? undefined : "-mt-2.5"}>
      {said ? (
        body ? (
          <BodyText testID="app-settings-online-said" tone={tone}>
            {said.text}
          </BodyText>
        ) : (
          <Label testID="app-settings-online-said" tone={tone}>
            {said.text}
          </Label>
        )
      ) : null}
    </View>
  );
}
