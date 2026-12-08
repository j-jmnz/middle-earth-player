// The pointer to the Casual deck size setting (docs/brief.md, Deckbuilding; docs/design-system.md, Decks): a muted line over an accent
// text button that opens Settings, Gameplay. The deck editor and the briefing's deck list draw it only where the setting alone would
// make a deck ready (minimum.ts, casualWouldHelp): the editor under its notes and beside the rule at its foot, the briefing under the
// row of the deck it is about.
import { useRouter } from "expo-router";
import { View } from "react-native";

import { Label, TextButton } from "../kit/chrome";
import { CASUAL_HINT, CASUAL_HINT_ACTION, CASUAL_LINK } from "./minimum";

/** The button alone, named for the setting: beside the editor's "Needs 4 more cards", where the line above is scrolled away. */
export function CasualLink({ testID }: { testID: string }) {
  const router = useRouter();
  return <TextButton testID={testID} label={CASUAL_LINK} accessibilityLabel={`${CASUAL_LINK}: ${CASUAL_HINT}`} tone="accent" small onPress={() => router.push({ pathname: "/settings/[category]", params: { category: "playing" } })} />;
}

export function CasualHint({ testID }: { testID: string }) {
  const router = useRouter();
  return (
    <View className="mt-2 items-start">
      <Label testID={testID} tone="muted">
        {CASUAL_HINT}
      </Label>
      <TextButton testID={`${testID}-settings`} label={CASUAL_HINT_ACTION} tone="accent" small onPress={() => router.push({ pathname: "/settings/[category]", params: { category: "playing" } })} />
    </View>
  );
}
