// The log docked in a wide window's trailing side margin on the web and the desktop (docs/design-system-table.md, Wide window): the Log panel's lines on the same paper, read only, with no
// Close, scrim or focus of its own, so it covers no control and takes no key. It shows the newest line as the game goes on. While the combat spotlight plays it keeps the lines it had, so
// it tells no result before the table does.
import { useRef, useState, type ComponentRef } from "react";
import { ScrollView, View } from "react-native";
import { useStore } from "zustand";

import { CONTAINER_RADIUS } from "../../../ui/radius.ts";
import { parchmentSurface } from "../../../ui/surfaces.ts";
import { Text } from "../../../ui/text.tsx";
import { useUiScale } from "../../../ui/ui-scale.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { useWords } from "../../../ui/words/index.ts";
import { useSpotlightHold } from "../../spotlight/use-spotlight.ts";
import { logLines, logLineSpeech, type LogNames } from "../../store/log.ts";
import type { TableStore } from "../../store/store.ts";
import { LineMark } from "../table-chrome.tsx";

export function LogDock({ store, logNames, top, bottom, right, width }: { store: TableStore; logNames: LogNames; top: number; bottom: number; right: number; width: number }) {
  const t = useTableTokens();
  const s = useUiScale();
  const w = useWords();
  const round = useStore(store, (state) => state.game.round);
  const roundSteps = useStore(store, (state) => state.roundSteps);
  const spotlit = useSpotlightHold(store);
  const [steps, setSteps] = useState(roundSteps);
  if (!spotlit && steps !== roundSteps) setSteps(roundSteps);
  const lines = logLines(spotlit ? steps : roundSteps, logNames);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", top, bottom, right, width }}>
      <View testID="log-dock" style={{ ...parchmentSurface(t), maxHeight: "100%", borderRadius: CONTAINER_RADIUS * s, paddingHorizontal: 12 * s, paddingVertical: 10 * s, overflow: "hidden" }}>
        <Text accessibilityRole="header" accessibilityLabel={w.a11yLogRound({ round })} className="text-center font-display text-title text-ink">
          {w.tableLogTitle}
        </Text>
        <ScrollView ref={scroll} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })} className="mt-2" style={{ flexGrow: 0, flexShrink: 1 }}>
          {lines.length === 0 ? <Text className="text-center text-body text-inkMuted">{w.logEmpty}</Text> : null}
          {lines.map((line) => (
            <View key={line.key} testID={`log-dock-line-${line.key}`} accessible accessibilityLabel={logLineSpeech(line)} className="border-b py-2" style={{ borderColor: t.inkLine }}>
              <View className="flex-row items-center gap-2">
                <LineMark mark={line.mark} />
                <Text className="shrink text-body text-ink">{line.text}</Text>
              </View>
              {line.cause ? <Text className="mt-0.5 text-label text-inkMuted">{line.cause}</Text> : null}
            </View>
          ))}
        </ScrollView>
      </View>
    </View>
  );
}
