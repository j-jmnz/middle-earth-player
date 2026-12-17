// The player's deck in the waiting room (docs/design-system.md, Online play): one row with the deck's name, its heroes' spheres and its size, and Change, which opens the deck picker under it (`lobby-view.tsx`).
import { View } from "react-native";

import { Label, Panel, TextButton } from "../../kit/chrome";
import { Text } from "../../../ui/text";
import { changeDeckLabel } from "./words";
import { useWords } from "../../../ui/words";

export function DeckRow({ name, line, onChange }: { name: string; line: string; onChange: () => void }) {
  const w = useWords();
  return (
    <Panel testID="online-deck-row">
      <View className="flex-row items-center justify-between gap-3">
        <View className="min-w-0 flex-1 gap-0.5">
          <Text numberOfLines={2} testID="online-deck-name" className="font-display text-title text-bone">
            {name}
          </Text>
          <Label tone="muted" testID="online-deck-line">
            {line}
          </Label>
        </View>
        <TextButton testID="online-deck-change" label={w.onWaChangeDeck} tone="accent" accessibilityLabel={changeDeckLabel(name, w)} onPress={onChange} />
      </View>
    </Panel>
  );
}
