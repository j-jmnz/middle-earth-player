// A briefing choice as one line, outside compact (docs/design-system.md, Briefing): its title, the control as wide as its words, then what goes with it
// (a help line, a chip). The line wraps when the room is short.
import { View } from "react-native";
import type { ReactNode } from "react";

import { useUiScale } from "../../ui/ui-scale";

// The titles share a column, so the controls of two lines start at one edge; a longer title takes the room it needs.
const TITLE_WIDTH = 128;
// Under this a help line goes to a line of its own.
const HELP_MIN = 200;

export function ChoiceLine({ title, control, help, aside, className }: { title: ReactNode; control: ReactNode; help?: ReactNode; aside?: ReactNode; className?: string }) {
  const s = useUiScale();
  return (
    <View className={`flex-row flex-wrap items-center gap-x-4 gap-y-1 ${className ?? "mt-4"}`}>
      <View style={{ minWidth: TITLE_WIDTH * s }}>{title}</View>
      <View>{control}</View>
      {help ? (
        <View className="flex-1 items-start gap-1" style={{ minWidth: HELP_MIN * s }}>
          {help}
          {aside}
        </View>
      ) : aside ? (
        <View className="ml-auto">{aside}</View>
      ) : null}
    </View>
  );
}
