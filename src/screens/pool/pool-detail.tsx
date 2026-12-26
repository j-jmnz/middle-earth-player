// The Cards tab's pane beside the pool in an expanded window (docs/design-system.md, Card pool): the card a resting pointer is on
// (peek.ts), else the card the player picked, else how to fill it. It alone draws again as the pointer moves.
import { ScrollView, View } from "react-native";

import { useUiScale } from "../../ui/ui-scale";
import { useWords } from "../../ui/words";
import { BodyText } from "../kit/chrome";
import { CardDetailPane } from "./card-detail-pane";
import { peek, usePeekedCard } from "./peek";

export function PoolDetail({ picked, width }: { picked: string | null; width: number }) {
  const s = useUiScale();
  const w = useWords();
  const peeked = usePeekedCard();
  const code = peeked ?? picked;
  return (
    <View style={{ width }} onPointerEnter={peek?.stay} onPointerLeave={peek?.leave}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingTop: 12 * s, paddingBottom: 32 * s }}>
        {code ? (
          <CardDetailPane key={code} code={code} width={width} />
        ) : (
          <BodyText tone="muted" className="mt-6 text-center">
            {w.plTapCard}
          </BodyText>
        )}
      </ScrollView>
    </View>
  );
}
