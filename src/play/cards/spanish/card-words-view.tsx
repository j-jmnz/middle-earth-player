// The Spanish words of a card as the large view draws them (card-words.ts; docs/design-system-table.md, Cards in Spanish): the English name small under the Spanish one, the traits, the text, and the
// line that says a text is the English one. The card page draws the same two small lines in its own layout.
import { useRef, useState } from "react";
import { ScrollView, View } from "react-native";

import { nightFade } from "../../../ui/surfaces.ts";
import { Text } from "../../../ui/text.tsx";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { useUiScale } from "../../../ui/ui-scale.ts";
import { useWords } from "../../../ui/words/index.ts";
import { CardTextView } from "../card-text-view.tsx";
import type { ShownWords } from "./card-words.ts";
import { inLanguage } from "./spoken.ts";

const TONES = { night: "text-muted", paper: "text-cardInkMuted" } as const;
type Tone = keyof typeof TONES;

/** The English name under a Spanish one; nothing when the two are the same. */
export function EnglishName({ words, tone = "night", centred = false }: { words: ShownWords | null | undefined; tone?: Tone; centred?: boolean }) {
  if (!words?.englishName) return null;
  return (
    <Text testID="card-english-name" verbatim {...inLanguage("en")} className={`${centred ? "text-center " : ""}text-label ${TONES[tone]}`}>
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

/**
 * Under an upright large card, which has no column to name it: the name, the English one, and the words, scrolling, with a fade at the foot while more follows. `namesOnly` leaves the words out, for
 * a card whose Spanish picture already says them. `words` is absent for a card whose face says them itself.
 */
export function CardWordsPanel({ height, name, words, namesOnly = false }: { height: number; name: string; words: ShownWords | undefined; namesOnly?: boolean }) {
  const t = useTableTokens();
  const s = useUiScale();
  const heights = useRef({ box: 0, words: 0, at: 0 });
  const [more, setMore] = useState(false);
  const measured = (part: "box" | "words" | "at", value: number) => {
    heights.current[part] = value;
    const { box, words: tall, at } = heights.current;
    setMore(box > 0 && tall > box + at + 1);
  };
  return (
    <View style={{ height }}>
      <ScrollView
        testID="card-preview-words"
        style={{ flexGrow: 0 }}
        onLayout={(event) => measured("box", event.nativeEvent.layout.height)}
        onContentSizeChange={(_, tall) => measured("words", tall)}
        onScroll={(event) => measured("at", event.nativeEvent.contentOffset.y)}
        scrollEventThrottle={64}
        // Its own ground, as the wide window's column has: the screen under the scrim would show through the words.
        contentContainerStyle={words ? { backgroundColor: t.night, paddingHorizontal: 12 * s, paddingVertical: 8 * s, borderRadius: 12 * s } : null}
      >
        {words ? (
          <>
            <Text testID="card-preview-name" verbatim accessibilityRole="header" {...inLanguage(words.englishName === null ? undefined : "es")} className="font-display text-title text-bone">
              {name}
            </Text>
            <EnglishName words={words} />
            {namesOnly ? null : (
              <View className="mt-2">
                <CardWordsBlock words={words} />
              </View>
            )}
          </>
        ) : null}
      </ScrollView>
      {more && words ? <View testID="card-preview-more" pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 28 * s, ...nightFade(0, 1, undefined, t) }} /> : null}
    </View>
  );
}

/** The traits, the note and the text, in that order. */
export function CardWordsBlock({ words, tone = "night" }: { words: ShownWords; tone?: Tone }) {
  return (
    <View testID="card-words" className="gap-2">
      {words.traits ? (
        <Text verbatim {...inLanguage(words.spanishTraits ? "es" : "en")} className={`text-label italic ${TONES[tone]}`}>
          {words.traits}
        </Text>
      ) : null}
      <EnglishTextNote words={words} tone={tone} />
      <CardTextView text={words.text} tone={tone} language={words.inEnglish ? "en" : "es"} />
    </View>
  );
}
