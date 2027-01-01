// A briefing seat on a small phone (docs/design-system.md, Small phones): one row with the first hero's painting, the seat and its deck, that
// opens the seat's party, or its list of decks while it has none (`onOpen` is null where no deck is saved: the offers under it stay open). It stands where the wider windows have the seat's fold header.
import { Pressable, View } from "react-native";

import { announce } from "../../ui/announce";
import { rowSurface } from "../../ui/surfaces";
import { playSound } from "../../ui/sound/sound";
import { Text } from "../../ui/text";
import { useUiScale } from "../../ui/ui-scale";
import { useTableTokens } from "../../ui/use-table-tokens";
import { useWords } from "../../ui/words";
import type { HeroFace } from "../art/hero-tile";
import { Chevron, Label } from "../kit/chrome";
import { usePalette } from "../kit/palette-hook";
import { HeroPainting } from "./card-thumb";
import type { SeatState } from "./seat-state";

export function SeatRow({ index, title, deck, spoken, face, state, open, onOpen }: { index: number; title: string; deck: string | null; spoken: string | null; face: HeroFace | null; state: SeatState; open: boolean; onOpen: ((open: boolean) => void) | null }) {
  const palette = usePalette();
  const t = useTableTokens();
  const s = useUiScale();
  const w = useWords();
  const name = deck ?? w.onNoDeckRule;
  // "Choose a deck" says what is missing already; a picked deck says why it needs the player, or how short it is.
  const line = deck != null && state.text !== w.seatReady ? state.text : null;
  const label = [title, name, spoken, deck != null && state.text !== spoken ? state.text : null].filter((part) => part != null).join(", ");
  const row = (pressed: boolean) => (
    <View className="flex-row items-center gap-3 rounded-item px-3" style={{ ...rowSurface(pressed, t), minHeight: 64 * s }}>
      {face ? (
        <HeroPainting face={face} />
      ) : (
        <View className="items-center justify-center rounded-control" style={{ width: 56 * s, height: 40 * s, borderWidth: 1, borderStyle: "dashed", borderColor: palette.faint }}>
          <Text className="text-title text-muted">+</Text>
        </View>
      )}
      <View className="min-w-0 flex-1 py-1.5">
        <Label tone="muted">{title}</Label>
        <Text className="font-display text-heading text-bone" numberOfLines={open ? undefined : 1}>
          {name}
        </Text>
        {line ? <Label verbatim tone={state.attention ? "danger" : "muted"}>{line}</Label> : null}
      </View>
      {onOpen ? <Chevron direction={open ? "down" : "right"} color={palette.faint} size={8} /> : null}
    </View>
  );
  // With nothing to open it is a heading alone, not a button that does nothing.
  if (!onOpen) {
    return (
      <View testID={`seat-fold-${index}`} accessible accessibilityRole="header" accessibilityLabel={label}>
        {row(false)}
      </View>
    );
  }
  return (
    // The heading is the row, so screen-reader heading navigation lands on it and the button stays inside (FoldHeader).
    <View accessibilityRole="header">
      <Pressable
        testID={`seat-fold-${index}`}
        collapsable={false}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={label}
        onPress={() => {
          playSound(open ? "ui.fold" : "ui.unfold");
          onOpen(!open);
          announce(w.foldToggled({ title, nowFolded: open }));
        }}
      >
        {/* The surface is on a view inside: NativeWind drops a style function on a Pressable that also has a className. */}
        {({ pressed }) => row(pressed)}
      </Pressable>
    </View>
  );
}
