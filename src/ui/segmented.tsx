// The segmented switch (docs/design-system.md, Components): two to four words in a tonal capsule track with no edge, a word optionally
// led by a game icon. It lives in src/play, in the table tokens, because the table's settings panel uses it too and src/play cannot
// import src/screens; chrome-buttons.tsx re-exports it.
import { useContext, useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";

import { ControlSlotContext } from "./control-slot.tsx";
import { useFocusRing } from "./focus-ring.ts";
import { GameIcon } from "./game-icon.tsx";
import { playSound } from "./sound/sound.ts";
import type { IconName } from "./icon-map.ts";
import { segmentRestSurface, segmentSurface, sunkSurface } from "./surfaces.ts";
import { ACTION_GROUP, fillsWidth } from "./size-class.ts";
import { touchSlop, useUiScale } from "./ui-scale.ts";
import { useSizeClass } from "./use-size-class.ts";
import { useTableTokens } from "./use-table-tokens.ts";
import { Text } from "./text.tsx";

/** Two to four mutually exclusive words in a tonal capsule track. Selected is a lighter capsule thumb, its word semibold in bone. */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  testIDPrefix,
  accessibilityLabel,
  stretch = false,
  compact = false,
  words,
  icons,
  glyphs,
  testIDs,
  labels,
  marks,
}: {
  options: readonly T[];
  value: T;
  onChange: (next: T) => void;
  testIDPrefix: string;
  // The group's name to a screen reader ("Theme"); the rows that hold a title pass it.
  accessibilityLabel?: string;
  // Fill the width, each word an equal share (Easy / Normal on the briefing). Outside compact only where the parent sets the width
  // (control-slot.tsx); else the track is as wide as its options, at most ACTION_GROUP.
  stretch?: boolean;
  // A 36 pt track in label type: a view switch beside a count.
  compact?: boolean;
  // What each option says when its stored word is not the word to read ("system" says "Auto"); the test id keeps the option.
  words?: Partial<Record<T, string>>;
  // An icon before an option's word (the Eye of Sauron before Nightmare on the briefing): threat red on the selected option, muted
  // otherwise, so the option not picked never outshouts the one that is. The word stays, so it reads.
  icons?: Partial<Record<T, IconName>>;
  // A drawn mark in place of the word, for a switch of two views (Grid, List) that has no game icon: given the colour for its state (bone selected, muted otherwise). The option's `labels` entry is then its spoken name.
  glyphs?: Partial<Record<T, (color: string) => ReactNode>>;
  // An option's test id when it is not `<prefix>-<option>` (Campaigns' seats keep `seats-1`), and what a screen reader hears for it when the word alone is not enough.
  testIDs?: Partial<Record<T, string>>;
  labels?: Partial<Record<T, string>>;
  // A muted micro caption under an option's word ("Printed" under the number the difficulty prints); the option's `labels` entry says it to a screen reader.
  marks?: Partial<Record<T, string>>;
}) {
  const t = useTableTokens();
  const s = useUiScale();
  const { size } = useSizeClass();
  const slot = useContext(ControlSlotContext);
  const filled = stretch && fillsWidth(size, slot);
  const capped = stretch && !filled;
  // The track is 44 pt tall (a 38 pt thumb in 3 pt of padding), 36 pt compact (a 32 pt thumb in 2 pt): the option's vertical slop makes up
  // a 44 pt target at every scale.
  const thumb = (compact ? 32 : 38) * s;
  const pad = (compact ? 2 : 3) * s;
  const slop = touchSlop(s, thumb);
  // A stretched track of four words that no longer fit one line wraps 2 + 2, each option half the track, never 3 + 1 with a lone thumb
  // three times as wide. The widest each word has been seen (its one-line width) is kept per word set, then compared with the track.
  const setKey = options.join("|") + (words == null ? "" : Object.values(words).join("|"));
  const [seen, setSeen] = useState<{ key: string; text: Record<string, number>; track: number }>({ key: setKey, text: {}, track: 0 });
  const measured = seen.key === setKey ? seen : { key: setKey, text: {}, track: 0 };
  const quad = filled && options.length === 4;
  const natural = options.reduce((sum, option) => sum + (measured.text[option] ?? 0) + 24 * s, 0);
  const halves = quad && measured.track > 0 && natural > measured.track - 2 * pad;
  // The capsule radii are drawn in the style, not the `rounded-control` class: on Android the selected thumb lost the class's radius when
  // its fill changed on a pick and was drawn square (user report, 2026-11-01), so both corners are computed from their heights here.
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      className={`flex-row ${filled ? "" : "self-start"}`}
      // A stretched track whose words no longer fit one line (four words at Extra large, or at the phone's larger text sizes) wraps its
      // options onto a second line, so none is cut or pushed off the screen.
      onLayout={quad ? (event) => {
        const track = Math.floor(event.nativeEvent.layout.width);
        setSeen((prev) => (prev.key === setKey ? (prev.track === track ? prev : { ...prev, track }) : { key: setKey, text: {}, track }));
      } : undefined}
      style={{ padding: pad, flexWrap: stretch ? "wrap" : "nowrap", borderRadius: thumb / 2 + pad, ...sunkSurface(t), ...(capped ? { maxWidth: ACTION_GROUP * s } : {}) }}
    >
      {options.map((option) => (
        <SegmentOption
          key={option}
          testID={testIDs?.[option] ?? `${testIDPrefix}-${option.toLowerCase()}`}
          label={labels?.[option]}
          word={words?.[option] ?? option}
          mark={marks?.[option]}
          icon={icons?.[option]}
          glyph={glyphs?.[option]}
          selected={option === value}
          stretch={filled}
          half={halves}
          onText={quad ? (width) => setSeen((prev) => {
            const base = prev.key === setKey ? prev : { key: setKey, text: {}, track: prev.track };
            return (base.text[option] ?? 0) >= width ? base : { ...base, text: { ...base.text, [option]: width } };
          }) : undefined}
          compact={compact}
          thumb={thumb}
          slop={slop}
          onPress={() => {
            if (option !== value) playSound("ui.select");
            onChange(option);
          }}
        />
      ))}
    </View>
  );
}

// One option of the track. The focus ring (focus-ring.ts) is on a view around the thumb, whose own overflow would clip it.
function SegmentOption({ testID, label, word, mark, icon, glyph, selected, stretch, half, onText, compact, thumb, slop, onPress }: { testID: string; label?: string; word: string; mark?: string | undefined; icon?: IconName; glyph?: (color: string) => ReactNode; selected: boolean; stretch: boolean; half: boolean; onText?: (width: number) => void; compact: boolean; thumb: number; slop: number; onPress: () => void }) {
  const t = useTableTokens();
  const s = useUiScale();
  const ring = useFocusRing();
  const wordText = <Text onLayout={onText ? (event) => onText(Math.ceil(event.nativeEvent.layout.width)) : undefined} numberOfLines={stretch ? 2 : 1} className={`${stretch ? "text-center " : ""}${compact ? "text-label" : "text-body"} ${selected ? "font-semibold text-bone" : "text-muted"}`}>{word}</Text>;
  return (
    <Pressable
      {...ring.props}
      testID={testID}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected, checked: selected }}
      aria-checked={selected}
      onPress={onPress}
      hitSlop={{ top: slop, bottom: slop }}
      // Stretched, each option grows from its own width (a word with an icon needs more than a third of a 320 pt phone's track),
      // with tighter padding; a word never breaks, and a stretched track's option may take a second line (numberOfLines 2, centred) where a phrase such as Auto is wider than its share.
      style={stretch ? (half ? { flexGrow: 1, flexShrink: 0, flexBasis: "50%" } : { flexGrow: 1, flexBasis: "auto" }) : undefined}
    >
      {/* The thumb and its pressed fill are on a view inside: NativeWind drops a style function on a Pressable that also has a className. */}
      {({ pressed }) => (
        <View style={{ borderRadius: thumb / 2, ...ring.style }}>
          <View
            className={`flex-row items-center justify-center gap-1.5 ${compact ? "px-3" : stretch ? "px-2" : "px-4"}`}
            style={{ minHeight: thumb, borderRadius: thumb / 2, overflow: "hidden", ...(selected ? segmentSurface(t, pressed) : segmentRestSurface(pressed, t)) }}
          >
            {icon ? <GameIcon name={icon} size={(compact ? 14 : 16) * s} tint={selected ? "threat" : "muted"} /> : null}
            {glyph ? glyph(selected ? t.bone : t.muted) : null}
            {glyph ? null : mark ? (
              <View className="items-center">
                {wordText}
                <Text numberOfLines={1} className="text-center text-micro text-muted" testID={`${testID}-mark`}>
                  {mark}
                </Text>
              </View>
            ) : (
              wordText
            )}
          </View>
        </View>
      )}
    </Pressable>
  );
}
