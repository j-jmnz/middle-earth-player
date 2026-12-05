// The four Stops presets as one radio group (docs/design-system-table.md, Stops and Always use): a row for each, its name and a one-line result under it, the chosen one
// in the silver ring and wash of a radio tile. The group is one Tab stop (the chosen row, or the first when the settings match none); the arrows move the choice and select it
// (src/ui/web/radio-keys.ts), Space or Enter select the focused row. Each row is at least 44 pt tall. Drawn by the Stops panel (stops-panel.tsx); the phone has none.
import { useRef } from "react";
import { Pressable, View } from "react-native";

import { playSound } from "../../../ui/sound/sound.ts";
import { rowSurface, selectedRingOf, selectedWash } from "../../../ui/surfaces.ts";
import { touch, useUiScale } from "../../../ui/ui-scale.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { Text } from "../../../ui/text.tsx";
import { radioKey } from "../../../ui/web/radio-keys.ts";
import { PRESET_NOTES, PRESET_WORDS, STOP_PRESETS, type PresetChoice, type StopPreset } from "../../phases/stop-presets.ts";

type Node = { focus: () => void };

export function PresetRadios({ choice, onChange }: { choice: PresetChoice; onChange: (preset: StopPreset) => void }) {
  const t = useTableTokens();
  const s = useUiScale();
  const nodes = useRef<(Node | null)[]>([]);
  const chosen = STOP_PRESETS.findIndex((preset) => preset === choice);
  const pick = (index: number) => {
    const preset = STOP_PRESETS[index];
    if (!preset) return;
    if (preset !== choice) playSound("ui.select");
    onChange(preset);
  };
  return (
    <View
      testID="stops-presets"
      accessibilityRole="radiogroup"
      accessibilityLabel="How often the table stops"
      style={{ gap: 6 * s }}
      onKeyDown={(event) => {
        const next = radioKey(event.nativeEvent.key, chosen, STOP_PRESETS.length);
        if (next === null) return;
        event.preventDefault();
        nodes.current[next]?.focus();
        pick(next);
      }}
    >
      {STOP_PRESETS.map((preset, index) => {
        const selected = preset === choice;
        return (
          <Pressable
            key={preset}
            ref={(node) => {
              nodes.current[index] = node;
            }}
            testID={`stops-preset-${preset}`}
            collapsable={false}
            accessibilityRole="radio"
            accessibilityLabel={PRESET_WORDS[preset]}
            accessibilityHint={PRESET_NOTES[preset]}
            accessibilityState={{ selected, checked: selected }}
            aria-checked={selected}
            tabIndex={selected || (chosen < 0 && index === 0) ? 0 : -1}
            onPress={() => pick(index)}
          >
            {({ pressed }) => (
              <View
                className="justify-center rounded-item"
                style={{ minHeight: touch(s, 44), paddingHorizontal: 12 * s, paddingVertical: 8 * s, ...(selected ? { ...rowSurface(false, t), ...selectedWash(t), boxShadow: selectedRingOf(t, 1.5) } : rowSurface(pressed, t)) }}
              >
                <Text className={selected ? "text-body font-semibold" : "text-body"} style={{ color: selected ? t.bone : t.muted }}>
                  {PRESET_WORDS[preset]}
                </Text>
                <Text className="text-label" style={{ color: t.muted }}>
                  {PRESET_NOTES[preset]}
                </Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
