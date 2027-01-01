// The detail pane beside the pool (the Cards hub on a tablet in landscape; docs/design-system.md, Card): the picture at the pane's width,
// the side switch of a two-sided card (card-side.tsx), the name, the facts and the decks it is in, scrolling on its own. A tap on another
// card fills it again (the hub keys the pane by its code, so it opens on side A); nothing is pushed.
import { View } from "react-native";

import { useUiScale } from "../../ui/ui-scale";
import { Text } from "../../ui/text";
import { useWords } from "../../ui/words";
import { CardFacts, CardName, CardPicture, DeckUse, useCardRow } from "./card-detail";
import { CardSideSwitch, useCardSide } from "./card-side";

export function CardDetailPane({ code, width }: { code: string; width: number }) {
  const row = useCardRow(code);
  const { twoSided, side, setSide, shown, words, picture } = useCardSide(row, "A");
  const s = useUiScale();
  const w = useWords();
  if (!row || !shown) return <Text className="text-body text-muted">{w.plNotInCatalog({ code })}</Text>;
  return (
    <View testID="card-detail-pane">
      {picture.preview && picture.intrinsic ? <CardPicture row={words ? { ...shown, name: words.name } : shown} preview={picture.preview} intrinsic={picture.intrinsic} width={Math.min(width - 32 * s, 260 * s)} /> : null}
      <View className="mt-5">
        {twoSided ? <CardSideSwitch side={side} onSide={setSide} /> : null}
        <CardName row={shown} words={words} size={24} />
      </View>
      <CardFacts row={shown} words={words} noteUnapplied={side === "A"} />
      <DeckUse code={row.code} />
    </View>
  );
}
