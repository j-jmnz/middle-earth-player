// The row of a card's numbers now in the long-press preview (card-preview.tsx; preview-numbers.ts): each stat's icon and number, a changed one in the good or the danger colour with a triangle, as a small phone's stat band and a portrait say it.
import { View } from "react-native";

import { GameIcon } from "../../../ui/game-icon.tsx";
import { useUiScale } from "../../../ui/ui-scale.ts";
import { Text } from "../../../ui/text.tsx";
import { useWords } from "../../../ui/words/index.ts";
import { changeOf, numbersSpeech, type PreviewNumber } from "./preview-numbers.ts";

function Stat({ one }: { one: PreviewNumber }) {
  const s = useUiScale();
  const change = changeOf(one);
  const ink = change == null ? "text-bone" : change === "up" ? "text-ok" : "text-danger";
  return (
    <View testID={`card-preview-stat-${one.stat}`} className="flex-row items-center gap-1">
      <GameIcon name={one.stat} size={15 * s} tint="muted" />
      {/* Only the maximum of changed hit points takes the colour: "1/" of a raised "1/4" is no good news. */}
      <Text className="text-body text-bone">
        {one.left != null ? `${one.left}/` : ""}
        <Text className={`text-body ${ink}`}>{change == null ? String(one.now) : `${one.now} ${change === "up" ? "\u25B2" : "\u25BC"}`}</Text>
      </Text>
    </View>
  );
}

/** The row, one element to a screen reader. `centred` under an upright card. */
export function PreviewStats({ numbers, centred = false }: { numbers: readonly PreviewNumber[]; centred?: boolean }) {
  const w = useWords();
  return (
    <View testID="card-preview-stats" accessible accessibilityLabel={numbersSpeech(numbers, w)} className={`flex-row flex-wrap items-center gap-x-4 ${centred ? "justify-center" : ""}`}>
      {numbers.map((one) => (
        <Stat key={one.stat} one={one} />
      ))}
    </View>
  );
}
