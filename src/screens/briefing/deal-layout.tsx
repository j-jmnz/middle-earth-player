// The layout of a briefing's pinned bar (docs/design-system.md, Briefing): its lines, then its button. In the expanded window's right pane the
// button is capped at ACTION_GROUP and starts the bar, with the lines beside it.
import { View } from "react-native";
import type { ReactNode } from "react";

import { ParentWidth } from "../../ui/control-slot";
import { ACTION_GROUP } from "../../ui/size-class";
import { useSizeClass } from "../../ui/use-size-class";

// The button gives up this much of its cap before the lines go under it, and the lines are never narrower than NOTES_MIN.
const BUTTON_BASIS = 320;
const NOTES_MIN = 200;

export function DealLayout({ notes, action, extra }: { notes: ReactNode; action: ReactNode; extra?: ReactNode }) {
  const { size, s } = useSizeClass();
  if (size !== "expanded") {
    return (
      <View className="gap-2">
        {notes}
        <ParentWidth>{action}</ParentWidth>
        {extra}
      </View>
    );
  }
  return (
    <View className="flex-row flex-wrap items-center gap-x-4 gap-y-2">
      <View style={{ flexGrow: 1, flexBasis: BUTTON_BASIS * s, maxWidth: ACTION_GROUP * s }}>
        <ParentWidth>{action}</ParentWidth>
      </View>
      <View className="flex-1 gap-2" style={{ minWidth: NOTES_MIN * s }}>
        {notes}
      </View>
      {extra}
    </View>
  );
}
