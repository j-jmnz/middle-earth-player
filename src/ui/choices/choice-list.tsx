// A list of one-of-many choices (docs/design-system.md, Components): a row for each option, its word at the start and a check on the picked one, for a setting with more options than a `Segmented` holds
// (the languages of Settings, Language). A row may say its state in a muted label at the end ("Included", "120 of 852 pictures"). Each row is one 44 pt target.
import { Pressable, View } from "react-native";

import { useFocusRing } from "../focus-ring.ts";
import { segmentRestSurface, segmentSurface, sunkSurface } from "../surfaces.ts";
import { ACTION_GROUP } from "../size-class.ts";
import { playSound } from "../sound/sound.ts";
import { Text } from "../text.tsx";
import { touch, useUiScale } from "../ui-scale.ts";
import { useTableTokens } from "../use-table-tokens.ts";

const ROW = 44;
const RADIUS = 12;
const PAD = 3;

/** One option as the list draws it. */
export type ListChoice<T extends string> = { value: T; word: string; state?: string };

/** The options in a sunk panel, one under the other: as wide as its room, at most ACTION_GROUP. */
export function ChoiceList<T extends string>({ choices, value, onChange, testIDPrefix, accessibilityLabel }: { choices: readonly ListChoice<T>[]; value: T; onChange: (next: T) => void; testIDPrefix: string; accessibilityLabel: string }) {
  const t = useTableTokens();
  const s = useUiScale();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={{ width: ACTION_GROUP * s, maxWidth: "100%", padding: PAD * s, borderRadius: (RADIUS + PAD) * s, ...sunkSurface(t) }}>
      {choices.map((choice) => (
        <ChoiceListRow
          key={choice.value}
          testID={`${testIDPrefix}-${choice.value}`}
          word={choice.word}
          state={choice.state}
          selected={choice.value === value}
          onPress={() => {
            // A tap on the picked row still answers: a value the setting shows but the player has not chosen (the picture language) is then stored.
            if (choice.value !== value) playSound("ui.select");
            onChange(choice.value);
          }}
        />
      ))}
    </View>
  );
}

function ChoiceListRow({ testID, word, state, selected, onPress }: { testID: string; word: string; state?: string | undefined; selected: boolean; onPress: () => void }) {
  const t = useTableTokens();
  const s = useUiScale();
  const ring = useFocusRing();
  return (
    <Pressable {...ring.props} testID={testID} accessibilityRole="radio" accessibilityLabel={state ? `${word}, ${state}` : word} accessibilityState={{ selected, checked: selected }} aria-checked={selected} onPress={onPress}>
      {/* The surface is on a view inside: NativeWind drops a style function on a Pressable that also has a className. */}
      {({ pressed }) => (
        <View style={{ borderRadius: RADIUS * s, ...ring.style }}>
          <View className="flex-row items-center" style={{ minHeight: touch(s, ROW), paddingHorizontal: 12 * s, paddingVertical: 6 * s, gap: 12 * s, borderRadius: RADIUS * s, ...(selected ? segmentSurface(t, pressed) : segmentRestSurface(pressed, t)) }}>
            <View className="min-w-0 flex-1 flex-row flex-wrap items-center justify-between" style={{ columnGap: 12 * s }}>
              <Text className={selected ? "text-body font-semibold text-bone" : "text-body text-muted"}>{word}</Text>
              {state ? <Text className="text-label text-muted">{state}</Text> : null}
            </View>
            {/* The check, not only the surface, says which; its place is kept on every row so the words stay in line. */}
            <Text className="text-center text-body font-semibold text-bone" style={{ width: 16 * s }}>{selected ? "✓" : ""}</Text>
          </View>
        </View>
      )}
    </Pressable>
  );
}
