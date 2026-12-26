// The row of a card's numbers now in the long-press preview (card-preview.tsx; preview-numbers.ts): each stat's icon and number, a changed one in the good or the danger colour with a triangle, as a small phone's stat band and a portrait say it.
import { View } from "react-native";

import { GameIcon } from "../../ui/game-icon.tsx";
import { useUiScale } from "../../ui/ui-scale.ts";
import { Text } from "../../ui/text.tsx";
import { useWords } from "../../ui/words/index.ts";
import { numbersSpeech, numberText, type PreviewNumber } from "./preview-numbers.ts";

function Stat({ one }: { one: PreviewNumber }) {
  const s = useUiScale();
  const up = one.now > one.printed;
  const changed = one.now !== one.printed;
  const ink = !changed ? "text-bone" : up ? "text-ok" : "text-danger";
  return (
    <View testID={`card-preview-stat-${one.stat}`} className="flex-row items-center gap-1">
      <GameIcon name={one.stat} size={15 * s} tint="muted" />
      <Text className={`text-body ${ink}`}>{changed ? `${numberText(one)} ${up ? "\u25B2" : "\u25BC"}` : numberText(one)}</Text>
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
