// The cards shown with a card in the preview (card-preview.tsx): a row of the wide column's list and a chip of the strip under an upright card.
// Each is one control that shows that card in the preview's place, and wears the focus ring while a keyboard holds focus (ui/focus-ring.ts).
// Names keep one line at the phone's default text size and grow with larger text (capLines, ui/ui-scale.ts).
// A card that can exhaust says whether it stands ready or exhausted, and an exhausted one's thumbnail goes dim, as an exhausted avatar's
// portrait is dim, so both table looks read the same (user request, 2026-12-16). A row whose card has an Action to use now carries Use beside it.
import { Image } from "expo-image";
import { Pressable, useWindowDimensions, View } from "react-native";

import { SecondaryButton } from "../../ui/buttons.tsx";
import { cardCorner } from "../../ui/card-corner.ts";
import { useFocusRing } from "../../ui/focus-ring.ts";
import { cachePolicyFor } from "../../ui/image-cache.ts";
import { capLines, touch, useUiScale } from "../../ui/ui-scale.ts";
import { useTableTokens } from "../../ui/use-table-tokens.ts";
import { Text } from "../../ui/text.tsx";
import { useWords } from "../../ui/words/index.ts";
import type { PictureSource } from "../canvas/table-canvas-types.ts";
import { chipLabel, EARLIER_STAGE, rowLabel, rowName, stateWord, type ReadyState } from "./preview-words.ts";

type Related = { code: string; name: string; title?: string; role?: string; state?: ReadyState; source: PictureSource | null };

type Props = { item: Related; index: number; selected: boolean; onPress: () => void };

// How far an exhausted card's thumbnail is dimmed.
const EXHAUSTED_THUMB = 0.45;

function Thumb({ item, index }: { item: Related; index: number }) {
  const t = useTableTokens();
  const s = useUiScale();
  const dim = item.state === "exhausted" ? EXHAUSTED_THUMB : 1;
  return (
    <View style={{ width: 24 * s, height: 34 * s, borderRadius: cardCorner(24 * s, 34 * s), overflow: "hidden", backgroundColor: t.raised, opacity: dim }}>
      {item.source ? <Image accessible={false} importantForAccessibility="no" source={item.source} cachePolicy={cachePolicyFor(item.source)} recyclingKey={`${item.code}:${index}:thumb`} contentFit="cover" style={{ width: 24 * s, height: 34 * s }} /> : null}
    </View>
  );
}

/** The state tag at a row's end: Ready on the accent plate, Exhausted as a muted outline, so the two differ in lightness as well as in word. */
function StateTag({ item, index }: { item: Related; index: number }) {
  const t = useTableTokens();
  const s = useUiScale();
  const w = useWords();
  const word = stateWord(item, w);
  if (word == null) return null;
  const ready = item.state === "ready";
  return (
    <View testID={`card-preview-state-${index}`} style={{ borderRadius: 99, paddingHorizontal: 8 * s, paddingVertical: 2 * s, backgroundColor: ready ? t.accent : "transparent", borderWidth: ready ? 0 : 1, borderColor: t.muted }}>
      <Text className="text-label" style={{ color: ready ? t.onAccent : t.muted }}>
        {word}
      </Text>
    </View>
  );
}

/** A row of the wide column's list: the thumbnail, the card's name and its role, its state, and Use when `onUse` is given. */
export function RelatedRow({ item, index, selected, onPress, onUse }: Props & { onUse?: () => void }) {
  const t = useTableTokens();
  const s = useUiScale();
  const ring = useFocusRing();
  const cap = capLines(1, useWindowDimensions().fontScale);
  // With a state, the row says it after the name and role; without one the row's words are its label.
  const w = useWords();
  const label = rowLabel(item, w) ?? undefined;
  return (
    <View className="mt-1 flex-row items-center gap-2">
      {/* Use is a sibling of the row's control, never inside it: the web nests a button in a button otherwise. */}
      <Pressable {...ring.props} testID={`card-preview-related-${index}`} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress} style={{ flex: 1 }}>
        {/* Layout and fill are styles, not classes: a class on a Pressable with a style function can be dropped on the phone. */}
        {({ pressed }) => (
          <View className="flex-row items-center gap-2 rounded-item px-2" style={{ minHeight: touch(s, 44), backgroundColor: pressed ? t.pressed : selected ? t.raised : "transparent", ...ring.style }}>
            <Thumb item={item} index={index} />
            <View className="shrink grow">
              <Text verbatim numberOfLines={cap} className="text-body text-bone">
                {rowName(item)}
              </Text>
              {item.role && item.role !== EARLIER_STAGE ? <Text className="text-label text-muted">{item.role}</Text> : null}
            </View>
            <StateTag item={item} index={index} />
          </View>
        )}
      </Pressable>
      {onUse ? <SecondaryButton label={w.dockUse} testID={`card-preview-use-${index}`} accessibilityLabel={w.tblUseNamed({ name: item.name })} accessibilityHint={w.tblUseHint} edged tight onPress={onUse} /> : null}
    </View>
  );
}

/** A chip of the strip under an upright card: the thumbnail and the card's role or name, and its state after it ("Attachment · Exhausted"). */
export function RelatedChip({ item, index, selected, onPress }: Props) {
  const t = useTableTokens();
  const s = useUiScale();
  const ring = useFocusRing();
  const cap = capLines(1, useWindowDimensions().fontScale);
  const w = useWords();
  const word = stateWord(item, w);
  const base = index > 0 && item.title ? item.title : (item.role ?? item.name);
  return (
    <Pressable {...ring.props} testID={`card-preview-related-${index}`} accessibilityRole="button" accessibilityLabel={chipLabel(item, w)} accessibilityState={{ selected }} onPress={onPress}>
      {({ pressed }) => (
        <View className="flex-row items-center gap-2 rounded-item px-2" style={{ minHeight: touch(s, 44), backgroundColor: pressed ? t.pressed : selected ? t.raised : "transparent", ...ring.style }}>
          <Thumb item={item} index={index} />
          <Text verbatim numberOfLines={cap} className="text-label text-bone">
            {base}
            {word ? <Text className={`text-label ${item.state === "ready" ? "text-accent" : "text-muted"}`}>{` · ${word}`}</Text> : null}
          </Text>
        </View>
      )}
    </Pressable>
  );
}
