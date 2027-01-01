// The move mark on a deck editor card (docs/design-system.md, Deck builder): a small word pill on the card's top-right corner that moves
// one copy to the other pile. One job: draw the pill and run its tap.
import { Pressable, View } from "react-native";

import { announceDraftChange, moveDraftCard, type DraftAdd, type DraftPile, type TitleLookup } from "./draft";
import { usePalette } from "../kit/palette-hook";
import { dropShadowOf } from "../../ui/surfaces";
import { Text } from "../../ui/text";
import { useWords } from "../../ui/words";
import { useShownName } from "../../play/cards/spanish/card-names";
import { touchSlop, useUiScale } from "../../ui/ui-scale";
import { useTableTokens } from "../../ui/use-table-tokens";

/** The pill's height in points at Medium; the card's strip (Not owned, a loss) starts below it. */
export const MARK_HEIGHT = 28;

// A small arrow (shaft and head, drawn as views) that points down toward the side deck, which the editor shows below the deck, or up
// toward the deck.
function MoveArrow({ up, color, size }: { up: boolean; color: string; size: number }) {
  const w = 2;
  const head = size * 0.55;
  return (
    <View importantForAccessibility="no" style={{ width: size, height: size, alignItems: "center", transform: [{ rotate: up ? "180deg" : "0deg" }] }}>
      <View style={{ position: "absolute", top: 0, width: w, height: size * 0.85, backgroundColor: color }} />
      <View style={{ position: "absolute", top: size * 0.85 - head * 0.85, width: head, height: head, borderRightWidth: w, borderBottomWidth: w, borderColor: color, transform: [{ rotate: "45deg" }] }} />
    </View>
  );
}

/**
 * `inline` sets the pill in a row (the deck's card list) rather than on a card's corner.
 * "Side" with a down arrow on a deck card, "Deck" with an up arrow on a side deck card. A tap moves one copy to the other pile. It is
 * faint while the move would be refused (`full`); a tap then says why.
 */
export function MoveMark({ add, pile, count, full, lookup, inline = false }: { add: DraftAdd; pile: DraftPile; count: number; full: boolean; lookup: TitleLookup; inline?: boolean }) {
  const palette = usePalette();
  const t = useTableTokens();
  const s = useUiScale();
  const w = useWords();
  const side = pile === "side";
  const shown = useShownName();
  const height = MARK_HEIGHT * s;
  const slop = touchSlop(s, height);
  return (
    <Pressable
      testID={side ? `deck-move-side-${add.code}` : `deck-move-${add.code}`}
      collapsable={false}
      accessibilityRole="button"
      accessibilityLabel={w.a11yMoveCopy({ last: count === 1, name: shown(add.code, add.name), toSide: !side })}
      accessibilityState={{ disabled: full }}
      hitSlop={{ top: slop, bottom: slop, left: slop, right: slop }}
      onPress={() => announceDraftChange(moveDraftCard(add, pile, lookup))}
      style={inline ? { height } : { position: "absolute", top: 4 * s, right: 4 * s, height }}
    >
      {({ pressed }) => (
        <View
          style={{
            height,
            borderRadius: height / 2,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            paddingLeft: 10 * s,
            paddingRight: 8 * s,
            gap: 4 * s,
            backgroundColor: pressed ? t.pressed : palette.raised,
            opacity: full ? 0.4 : 1,
            boxShadow: dropShadowOf(t, 4, 10, 0.85),
          }}
        >
          <Text className="text-micro text-accentHigh">{side ? w.dkMarkDeck : w.dkMarkSide}</Text>
          <MoveArrow up={side} color={palette.accent} size={11 * s} />
        </View>
      )}
    </Pressable>
  );
}
