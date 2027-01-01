// A card face with no picture: its name and text, which scroll when they are longer than the card (card-preview.tsx, PreviewPicture). `onScrolls` says whether
// they do, so the preview's swipe up never takes a scroll (docs/design-system-table.md, The hand in the large view).
import { useRef, useState } from "react";
import { ScrollView, View } from "react-native";

import { Text } from "../../../ui/text.tsx";
import { CardTextView } from "../card-text-view.tsx";
import { CardWordsBlock, EnglishName } from "../spanish/card-words-view.tsx";
import type { ShownWords } from "../spanish/card-words.ts";
import { inLanguage } from "../spanish/spoken.ts";

export function FaceWords({ name, text, words, onScrolls }: { name: string; text?: string | null; words?: ShownWords | undefined; onScrolls?: (scrolls: boolean) => void }) {
  const heights = useRef({ box: 0, words: 0 });
  // Words that fit do not scroll, so the move over them stays the preview's swipe (on web a scroll container takes a touch and cancels it).
  const [fits, setFits] = useState(false);
  const measured = (part: "box" | "words", height: number) => {
    heights.current[part] = height;
    const { box, words } = heights.current;
    if (box <= 0 || words <= 0) return;
    setFits(words <= box + 1);
    onScrolls?.(words > box + 1);
  };
  return (
    <ScrollView className="flex-1 px-5 py-6" scrollEnabled={!fits} onLayout={(event) => measured("box", event.nativeEvent.layout.height)} onContentSizeChange={(_, height) => measured("words", height)}>
      <View className="mb-4">
        <Text verbatim accessibilityRole="header" {...inLanguage(words?.englishName ? "es" : undefined)} className="text-center font-display text-title text-cardInk">
          {name}
        </Text>
        <EnglishName words={words} tone="paper" centred />
      </View>
      {words ? <CardWordsBlock words={words} tone="paper" /> : <CardTextView text={text} tone="paper" />}
    </ScrollView>
  );
}
