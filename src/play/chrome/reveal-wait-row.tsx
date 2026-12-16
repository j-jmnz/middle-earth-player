// The Pauses panel's Hold each card row (docs/design-system-table.md, Pauses and Always use; pauses-panel.tsx): After each reveal (table-settings.ts,
// revealWait) as one switch under the round, with a step's round mark, lit with two bars while each revealed encounter card waits for Continue, a
// hollow ring while the run moves on by itself. The same setting as the Settings row and the Hold each card button beside a revealed card
// (docs/design-system-table.md, Motion, Reveal). It stands on a row's own surface, so it never reads as an entry of the legend.
import { Pressable, View } from "react-native";
import { useStore } from "zustand";

import { useFocusRing } from "../../ui/focus-ring.ts";
import { playSound } from "../../ui/sound/sound.ts";
import { rowSurface } from "../../ui/surfaces.ts";
import { tableSettings } from "../../ui/table-settings.ts";
import { Text } from "../../ui/text.tsx";
import { touch, useUiScale } from "../../ui/ui-scale.ts";
import { useTableTokens } from "../../ui/use-table-tokens.ts";
import { RoundMark, spaceTaps } from "./pause-mark.tsx";
import { HOLD_EACH_WORDS } from "./settings-words.ts";

const tapRevealWait = () => {
  playSound("ui.select");
  const { settings, update } = tableSettings.getState();
  update({ revealWait: settings.revealWait === "tap" ? "auto" : "tap" });
};

/** The row. `flow`: the panel's phases flow in lines (a phone), and the row stands at the legend's right, as wide as its words. */
export function RevealWaitRow({ flow }: { flow: boolean }) {
  const t = useTableTokens();
  const s = useUiScale();
  const ring = useFocusRing();
  const holds = useStore(tableSettings, (state) => state.settings.revealWait === "tap");
  return (
    <Pressable
      {...ring.props}
      testID="stops-reveal-wait"
      accessibilityRole="switch"
      accessibilityLabel={HOLD_EACH_WORDS}
      accessibilityHint="Each revealed encounter card waits for Continue"
      accessibilityState={{ checked: holds }}
      aria-checked={holds}
      onPress={tapRevealWait}
      onKeyDown={(event) => spaceTaps(event, tapRevealWait)}
      className="flex-row items-center rounded-item"
      style={{ ...rowSurface(false, t), marginTop: 4 * s, paddingLeft: 10 * s, paddingRight: 4 * s, minHeight: touch(s, 44), gap: flow ? 4 * s : 10 * s }}
    >
      <Text className="text-body font-semibold" numberOfLines={1} style={{ ...(flow ? {} : { flex: 1 }), color: holds ? t.bone : t.muted }}>
        {HOLD_EACH_WORDS}
      </Text>
      <View style={{ width: touch(s, 44), height: touch(s, 44), alignItems: "center", justifyContent: "center" }}>
        <RoundMark lit={holds} focus={ring.style} />
      </View>
    </Pressable>
  );
}
