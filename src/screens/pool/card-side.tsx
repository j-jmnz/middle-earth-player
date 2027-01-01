// The side of a card the card screen and the Cards tab's detail pane show (docs/design-system.md, Card; user report, issue #414): a
// two-sided card (card-back.ts) shows one side at a time, with a Side A / Side B switch; side B has its own picture (`<code>.B`), its
// title where it prints one, and its own lines.
import { useState } from "react";
import { View } from "react-native";

import { traitLine } from "../../play/cards/card-text";
import { shownWords, useCardWords } from "../../play/cards/spanish/card-words";
import { Segmented } from "../kit/chrome";
import { useWords } from "../../ui/words";
import { hasSideB, sideARow, sideBRow } from "./card-back";
import { useCardPicture, type CardRow } from "./card-detail";

export const CARD_SIDES = ["A", "B"] as const;
export type CardSide = (typeof CARD_SIDES)[number];

/** The side shown, the row as that side (sideBRow on side B) and its picture. `first` is the side the card opens on. */
export function useCardSide(row: CardRow | undefined, first: CardSide) {
  const [side, setSide] = useState<CardSide>(first);
  const twoSided = row != null && hasSideB(row);
  const back = twoSided && side === "B";
  const shown = row && back ? sideBRow(row) : row ? sideARow(row) : row;
  const picture = useCardPicture(row ? (back ? `${row.code}.B` : row.code) : null, (back ? row?.backImagesrc : row?.imagesrc) ?? null);
  // The side's words in Spanish while the card text is Spanish; null otherwise. `shown` stays English for every reader that parses it.
  const read = useCardWords();
  const words = read && shown ? shownWords({ name: shown.name, text: shown.text }, { ...read(shown.code), englishTraits: traitLine(shown.traits) }, back ? "B" : "A") : null;
  return { twoSided, side: back ? ("B" as const) : ("A" as const), setSide, shown, words, picture };
}

/** The Side A / Side B switch, centred, or at the start of a column that reads from it. */
export function CardSideSwitch({ side, onSide, align }: { side: CardSide; onSide: (next: CardSide) => void; align?: "start" }) {
  const w = useWords();
  return (
    <View className={align === "start" ? "mb-5 flex-row" : "mb-5 flex-row justify-center"}>
      <Segmented options={CARD_SIDES} value={side} onChange={onSide} words={{ A: w.plSideA, B: w.plSideB }} testIDPrefix="card-side" accessibilityLabel={w.a11yCardSide} />
    </View>
  );
}
