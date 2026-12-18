// A row of the end-of-game group (docs/design-system-feats.md, The end of a game): one feat the game earned, built like a list row. It is one pressable that a screen reader hears as one sentence; the picture is
// hidden. Nothing here casts a shadow, blurs or filters.
import { Pressable, View } from "react-native";

import type { Feat } from "../../campaign/feats/catalogue";
import { withSound } from "../../ui/sound/sound";
import { rowSurface } from "../../ui/surfaces";
import { Text } from "../../ui/text";
import { useUiScale } from "../../ui/ui-scale";
import { useTableTokens } from "../../ui/use-table-tokens";
import { useWords } from "../../ui/words";
import { Chevron } from "../kit/chrome";
import { usePalette } from "../kit/palette-hook";
import { FeatPicture } from "./picture";
import { cellLabel, featName, featText } from "./words";

/** A feat the game earned as a row: the colour picture at 64 at the top left, the name in heading type, the full condition in body type and a chevron. It grows with its text; the picture stays at the top. */
export function FeatRow({ feat, onPress }: { feat: Feat; onPress: () => void }) {
  const w = useWords();
  const s = useUiScale();
  const t = useTableTokens();
  const palette = usePalette();
  return (
    <Pressable testID={`feat-earned-${feat.id}`} collapsable={false} accessibilityRole="button" accessibilityLabel={cellLabel(feat, w)} accessibilityHint={w.a11yOpensFeat} onPress={withSound(onPress, "ui.pick")}>
      {({ pressed }) => (
        <View className="flex-row items-start rounded-item" style={{ minHeight: 80 * s, padding: 12 * s, gap: 12 * s, ...rowSurface(pressed, t) }}>
          <FeatPicture id={feat.id} tier={feat.tier} size={64} />
          <View className="min-w-0 flex-1">
            <Text className="font-display text-heading text-bone">{featName(feat, w)}</Text>
            <Text className="text-body text-muted">{featText(feat, w)}</Text>
          </View>
          <View className="self-center" style={{ width: 24 * s, alignItems: "center" }}>
            <Chevron direction="right" color={palette.faint} size={8} />
          </View>
        </View>
      )}
    </Pressable>
  );
}
