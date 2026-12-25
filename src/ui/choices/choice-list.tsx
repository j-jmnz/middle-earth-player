// A list of one-of-many choices (docs/design-system.md, Components): a row for each option, a check at the start of the picked one, then its word, for a setting with more options than a `Segmented` holds
// (the languages of Settings, Language). A row may say its state in a muted line under the word ("On this device"), carry small buttons at its end, and hold something of its own below (a bar, a question). The
// whole row but those is one 44 pt target.
import { Image } from "expo-image";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { useFocusRing } from "../focus-ring.ts";
import { segmentRestSurface, selectedWash, sunkSurface } from "../surfaces.ts";
import { ACTION_GROUP } from "../size-class.ts";
import { playSound } from "../sound/sound.ts";
import { Text } from "../text.tsx";
import { touch, useUiScale } from "../ui-scale.ts";
import { useTableTokens } from "../use-table-tokens.ts";

const ROW = 44;
const RADIUS = 12;
const PAD = 3;
const MARK = 16;
const GAP = 12;
// The picture at a row's end, inside the row's 44 pt.
const PICTURE = { width: 64, height: 34, radius: 6 };
// The room a row's words keep beside its buttons; with less the buttons go under the words, in line with them (a text button pads its own word by GAP).
const WORDS_MIN = 190;

/** One option as the list draws it. */
export type ListChoice<T extends string> = {
  value: T;
  word: string;
  // The muted line under the word.
  state?: string;
  stateTestID?: string;
  // A glyph in the check's place while the row is not picked: what a tap does besides picking ("↓", it downloads).
  mark?: string;
  // A bundled picture of what the option looks like, small at the row's end (the playmats). The word names it, so a screen reader skips it.
  picture?: number;
  // Buttons at the row's end, each its own target.
  side?: ReactNode;
  // What the row holds under its words, in line with them.
  below?: ReactNode;
  testID?: string;
};

type Props<T extends string> = {
  choices: readonly ListChoice<T>[];
  value: T;
  onChange: (next: T) => void;
  testIDPrefix: string;
  accessibilityLabel: string;
  // As wide as its room, where a panel or a sheet sets it; otherwise at most ACTION_GROUP.
  fill?: boolean;
};

/** The options in a sunk panel, one under the other. */
export function ChoiceList<T extends string>({ choices, value, onChange, testIDPrefix, accessibilityLabel, fill = false }: Props<T>) {
  const t = useTableTokens();
  const s = useUiScale();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={{ width: fill ? "100%" : ACTION_GROUP * s, maxWidth: "100%", padding: PAD * s, borderRadius: (RADIUS + PAD) * s, ...sunkSurface(t) }}>
      {choices.map((choice) => (
        <ChoiceListRow
          key={choice.value}
          testID={`${testIDPrefix}-${choice.value}`}
          choice={choice}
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

function ChoiceListRow({ testID, choice, selected, onPress }: { testID: string; choice: ListChoice<string>; selected: boolean; onPress: () => void }) {
  const t = useTableTokens();
  const s = useUiScale();
  const ring = useFocusRing();
  const { word, state, stateTestID, mark, picture, side, below } = choice;
  return (
    <View testID={choice.testID} style={{ borderRadius: RADIUS * s, ...(selected ? selectedWash(t) : undefined) }}>
      <View className="flex-row flex-wrap items-center">
        <Pressable
          {...ring.props}
          testID={testID}
          accessibilityRole="radio"
          accessibilityLabel={state ? `${word}, ${state}` : word}
          accessibilityState={{ selected, checked: selected }}
          aria-checked={selected}
          onPress={onPress}
          style={{ flexGrow: 1, flexShrink: 1, flexBasis: WORDS_MIN * s }}
        >
          {/* The surface is on a view inside: NativeWind drops a style function on a Pressable that also has a className. */}
          {({ pressed }) => (
            <View style={{ borderRadius: RADIUS * s, ...ring.style }}>
              <View className="flex-row items-center" style={{ minHeight: touch(s, ROW), paddingHorizontal: GAP * s, paddingVertical: 6 * s, gap: GAP * s, borderRadius: RADIUS * s, ...segmentRestSurface(pressed, t) }}>
                {/* The check, not only the surface, says which; its place is kept on every row so the words stay in line. */}
                <Text className={selected ? "text-center text-body font-semibold text-bone" : "text-center text-body text-bone"} style={{ width: MARK * s }}>
                  {selected ? "✓" : (mark ?? "")}
                </Text>
                <View className="min-w-0 flex-1">
                  <Text className={selected ? "text-body font-semibold text-bone" : "text-body text-bone"}>{word}</Text>
                  {state ? (
                    <Text testID={stateTestID} className="text-label text-muted">
                      {state}
                    </Text>
                  ) : null}
                </View>
                {picture === undefined ? null : (
                  <Image source={picture} contentFit="cover" accessible={false} style={{ width: PICTURE.width * s, height: PICTURE.height * s, borderRadius: PICTURE.radius * s }} />
                )}
              </View>
            </View>
          )}
        </Pressable>
        {side ? <View style={{ marginLeft: (MARK + GAP) * s }}>{side}</View> : null}
      </View>
      {below ? <View style={{ paddingLeft: (MARK + 2 * GAP) * s, paddingRight: GAP * s, paddingBottom: 8 * s, gap: 4 * s }}>{below}</View> : null}
    </View>
  );
}
