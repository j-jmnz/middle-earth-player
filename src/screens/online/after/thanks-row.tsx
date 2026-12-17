// The Thank row of an online result (docs/design-system.md, Online play, After the game): "Thank <name>" with three one-tap choices as chips. One thanks for a game: after a tap the row says what was sent and cannot be changed. What the other
// player sent shows under it. Nothing is counted, no third player sees it and no bad mark exists.
import { Pressable, View } from "react-native";

import { THANKS, type Thanks } from "../../../campaign/online/protocol";
import { Label, Section } from "../../kit/chrome";
import { Text } from "../../../ui/text";
import { useUiScale } from "../../../ui/ui-scale";
import { useTableTokens } from "../../../ui/use-table-tokens";
import { thanksWords, thankNote, thankSent, thankTitle, thankedYou } from "./words";
import { useWords } from "../../../ui/words";

export function ThanksRow({ name, sent, received, onThank }: { name: string; sent: Thanks | null; received: Thanks | null; onThank: (say: Thanks) => void }) {
  const w = useWords();
  const t = useTableTokens();
  const s = useUiScale();
  return (
    <View testID="online-thanks">
      <Section title={thankTitle(name, w)} className="mt-8" />
      {sent === null ? (
        <>
          <View testID="online-thanks-choices" accessibilityRole="toolbar" accessibilityLabel={w.onAfThanksGroup} className="flex-row flex-wrap" style={{ gap: 8 * s }}>
            {THANKS.map((say) => (
              <Pressable key={say} testID={`online-thanks-${say}`} accessibilityRole="button" onPress={() => onThank(say)} hitSlop={{ top: 4 * s, bottom: 4 * s }} style={{ minHeight: 44 * s, borderRadius: 22 * s, paddingHorizontal: 16 * s, justifyContent: "center", backgroundColor: t.raised }}>
                <Text className="text-label" style={{ color: t.bone }}>
                  {thanksWords(w)[say]}
                </Text>
              </Pressable>
            ))}
          </View>
          <Label tone="muted" className="mt-2" testID="online-thanks-note">
            {thankNote(name, w)}
          </Label>
        </>
      ) : (
        <Label tone="muted" testID="online-thanks-sent">
          {thankSent(name, sent)}
        </Label>
      )}
      {received !== null ? (
        <Label tone="bone" className="mt-2" testID="online-thanks-received">
          {thankedYou(name, received)}
        </Label>
      ) : null}
    </View>
  );
}
