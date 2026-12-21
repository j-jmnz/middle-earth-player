// The list of a gamepad's buttons on the web and the desktop (src/ui/web/gamepad/pad-words.ts): in the sheet over the table while the pad is in use (shortcut-sheet.tsx), on paper, and in Settings, Gameplay.
import { View } from "react-native";
import { useStore } from "zustand";

import { Text } from "../../../ui/text.tsx";
import { useUiScale } from "../../../ui/ui-scale.ts";
import { padRows } from "../../../ui/web/gamepad/pad-words.ts";
import { keyPrefs } from "../../../ui/web/key-prefs.ts";
import { useWords } from "../../../ui/words/index.ts";
import { KeyRow, type KeyListSurface } from "./key-row.tsx";

export function PadList({ surface = "night", testID }: { surface?: KeyListSurface; testID: string }) {
  const s = useUiScale();
  const w = useWords();
  const swap = useStore(keyPrefs, (state) => state.prefs.padSwap);
  const paper = surface === "paper";
  return (
    <View testID={testID} style={{ gap: 8 * s }}>
      {padRows(swap, w).map((row) => (
        <KeyRow key={row.keys} keys={row.keys} does={row.does} paper={paper} testID={`${testID}-row`} />
      ))}
      <Text className={`text-label ${paper ? "text-inkLabel" : "text-muted"}`}>{w.padNote}</Text>
    </View>
  );
}
