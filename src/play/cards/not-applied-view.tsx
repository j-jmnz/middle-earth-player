// The lines of a card the app does not apply, for the card screen and the table's preview: a muted eyebrow, one sentence
// saying what the card still does, and each line as printed (docs/brief.md, Three layers).
import { View } from "react-native";

import { lossSentence, type NotApplied } from "./not-applied.ts";
import { Text } from "../../ui/text.tsx";
import { useWords } from "../../ui/words/index.ts";

export function NotAppliedView({ notApplied, tone = "night", testID = "card-not-applied" }: { notApplied: NotApplied; tone?: "night" | "paper"; testID?: string }) {
  const w = useWords();
  const paper = tone === "paper";
  return (
    <View testID={testID} accessible accessibilityLabel={`${w.notAppliedEyebrow}. ${lossSentence(notApplied.loss, w)} ${notApplied.lines.map((line) => line.text).join(" ")}`} className="gap-1.5">
      <Text className={`font-display text-eyebrow uppercase ${paper ? "text-inkLabel" : "text-muted"}`}>{w.notAppliedEyebrow}</Text>
      <Text className={`text-label ${paper ? "text-inkMuted" : "text-muted"}`}>{lossSentence(notApplied.loss, w)}</Text>
      {notApplied.lines.map((line, index) => (
        <Text key={line.id ?? index} className={`text-body ${paper ? "text-inkMuted" : "text-muted"}`}>
          {line.text}
        </Text>
      ))}
    </View>
  );
}
