// The layout of a briefing's pinned bar (docs/design-system.md, Briefing): its lines, then its button, which is as wide as its words
// outside compact. In an expanded window, and in a short one, the button starts the bar and the lines stand beside it.
import { View } from "react-native";
import type { ReactNode } from "react";

import { useSizeClass } from "../../ui/use-size-class";

// The lines are never narrower than this before they go under the button.
const NOTES_MIN = 200;

export function DealLayout({ notes, action, extra }: { notes: ReactNode; action: ReactNode; extra?: ReactNode }) {
  const { size, s, short } = useSizeClass();
  const beside = size === "expanded" || (short && size !== "compact");
  if (!beside) {
    return (
      <View className="gap-2">
        {notes}
        {action}
        {extra}
      </View>
    );
  }
  return (
    <View className="flex-row flex-wrap items-center gap-x-4 gap-y-2">
      <View>{action}</View>
      <View className="flex-1 gap-2" style={{ minWidth: NOTES_MIN * s }}>
        {notes}
      </View>
      {extra}
    </View>
  );
}
