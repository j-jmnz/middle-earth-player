// The Spanish words of a card as the large view draws them (card-words.ts; docs/design-system-table.md, Cards in Spanish): the English name small under the Spanish one, the traits, the text, and the
// line that says a text is the English one. The card page draws the same two small lines in its own layout.
import { ScrollView, View } from "react-native";

import { Text } from "../../../ui/text.tsx";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { useUiScale } from "../../../ui/ui-scale.ts";
import { useWords } from "../../../ui/words/index.ts";
import { CardTextView } from "../card-text-view.tsx";
import type { ShownWords } from "./card-words.ts";

const TONES = { night: "text-muted", paper: "text-cardInkMuted" } as const;
type Tone = keyof typeof TONES;

/** The English name under a Spanish one; nothing when the two are the same. */
export function EnglishName({ words, tone = "night", centred = false }: { words: ShownWords | null | undefined; tone?: Tone; centred?: boolean }) {
  if (!words?.englishName) return null;
  return (
    <Text testID="card-english-name" accessibilityLanguage="en-US" className={`${centred ? "text-center " : ""}text-label ${TONES[tone]}`}>
      {words.englishName}
    </Text>
  );
}

/** "Text in English", over a text that has no checked Spanish one. */
export function EnglishTextNote({ words, tone = "night" }: { words: ShownWords | null | undefined; tone?: Tone }) {
  const w = useWords();
  if (!words?.inEnglish) return null;
  return (
    <Text testID="card-text-in-english" className={`text-label italic ${TONES[tone]}`}>
      {w.cardTextInEnglish}
    </Text>
  );
}

/** The share of an upright window's height that the words under a large card take. */
export const panelRoom = (roomH: number): number => Math.round(roomH * 0.32);

/** Under an upright large card, which has no column to name it: the name, the English one, and the words, scrolling. `words` is absent for a card whose face says them itself. */
export function CardWordsPanel({ height, name, words }: { height: number; name: string; words: ShownWords | undefined }) {
  const t = useTableTokens();
  const s = useUiScale();
  return (
    // Its own ground, as the wide window's column has: the screen under the scrim would show through the words.
    <ScrollView testID="card-preview-words" style={{ height, flexGrow: 0 }} contentContainerStyle={words ? { backgroundColor: t.night, paddingHorizontal: 12 * s, paddingVertical: 8 * s, borderRadius: 12 * s } : null}>
      {words ? (
        <>
          <Text testID="card-preview-name" accessibilityRole="header" className="font-display text-title text-bone">
            {name}
          </Text>
          <EnglishName words={words} />
          <View className="mt-2">
            <CardWordsBlock words={words} />
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}

/** The traits, the note and the text, in that order. */
export function CardWordsBlock({ words, tone = "night" }: { words: ShownWords; tone?: Tone }) {
  return (
    <View testID="card-words" className="gap-2">
      {words.traits ? <Text accessibilityLanguage={words.inEnglish ? undefined : "es-ES"} className={`text-label italic ${TONES[tone]}`}>{words.traits}</Text> : null}
      <EnglishTextNote words={words} tone={tone} />
      <View accessibilityLanguage={words.inEnglish ? "en-US" : "es-ES"}>
        <CardTextView text={words.text} tone={tone} />
      </View>
    </View>
  );
}
