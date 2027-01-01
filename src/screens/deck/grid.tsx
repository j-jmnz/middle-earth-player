// The deck editor's cards as a grid (docs/design-system.md, Deck builder): the editor's rows (a heading, the hero strip, a run of
// cards cut into rows of the grid), one card's cell with its stepper, a section's heading with its count and Add, and the jump chips.
import { useRouter } from "expo-router";
import { memo } from "react";
import { Pressable, View } from "react-native";

import { FanMadeMark, TextButton, ToggleChip } from "../kit/chrome";
import { CountStepper } from "../kit/count-stepper";
import { MARK_HEIGHT, MoveMark } from "./move-mark";
import { announceDraftChange, changeDraftCount, type TitleLookup } from "./draft";
import { draftAddOf, hasMoveMark, sortedSide, type EditorCard } from "./editor-cards";
import type { DeckSectionRow } from "./status";
import { CardThumb, useCardPreview } from "../images/picture";
import { usePalette } from "../kit/palette-hook";
import { SectionHeading } from "../../ui/section-heading";
import { cardCorner } from "../../ui/card-corner";
import { longPressA11y } from "../../ui/long-press-action";
import { dropShadowOf } from "../../ui/surfaces";
import type { PictureSource } from "../../play/canvas/table-canvas-types";
import { withAlphaHex } from "../../ui/tokens";
import { useUiScale } from "../../ui/ui-scale";
import { useTableTokens } from "../../ui/use-table-tokens";
import { Text } from "../../ui/text";
import { useWords, wordsNow, type Words } from "../../ui/words";

// The editor's list: Heroes first (its heading, then the hero cards and empty slots), then the card subsections, their cards laid
// out as rows of a grid (`cols` to a row), then the side deck (its heading, a line on what it is for, its cards).
export type EditorRow =
  | Exclude<DeckSectionRow<EditorCard>, { kind: "card" }>
  | { kind: "heroes"; key: string }
  | { kind: "grid"; key: string; cards: EditorCard[] }
  | { kind: "note"; key: string; text: string };

/** A heading the jump chips lead to, with how many cards it holds and the row it starts at. */
export type Jump = { key: string; title: string; count: number; index: number };

/** What a type's group holds, for "No allies yet.": the plural noun in the table's language. */
export function typeNoun(type: string, w: Words): string | null {
  switch (type) {
    case "hero":
      return w.dkNounHeroes;
    case "ally":
      return w.dkNounAllies;
    case "attachment":
      return w.dkNounAttachments;
    case "event":
      return w.dkNounEvents;
    case "side":
      return w.dkNounSide;
    default:
      return null;
  }
}

/** The section rows with each run of cards cut into grid rows of `cols`. */
export function gridRows(rows: readonly DeckSectionRow<EditorCard>[], cols: number): EditorRow[] {
  const out: EditorRow[] = [];
  let run: EditorCard[] = [];
  const flush = () => {
    for (let at = 0; at < run.length; at += cols) {
      const first = run[at]!;
      out.push({ kind: "grid", key: `grid-${first.pile === "side" ? "side-" : ""}${first.code}`, cards: run.slice(at, at + cols) });
    }
    run = [];
  };
  for (const row of rows) {
    if (row.kind === "card") run.push(row.card);
    else {
      flush();
      out.push(row);
    }
  }
  flush();
  return out;
}

/**
 * The side deck's rows: its heading, the line that says what it is for (`note`), then its cards by name in rows of `cols`, or the
 * empty row. An empty side deck no contract asks for (`asked` false) is its heading alone, with its Add: most decks never use one.
 */
export function sideRows(cards: readonly EditorCard[], cols: number, note: string, asked: boolean, w: Words = wordsNow()): EditorRow[] {
  const { sorted, count } = sortedSide(cards);
  const heading: EditorRow = { kind: "type", key: "type-side", type: "side", title: w.dkSideDeck, count };
  if (sorted.length === 0 && !asked) return [heading];
  const head: EditorRow[] = [heading, { kind: "note", key: "note-side", text: note }];
  if (sorted.length === 0) return [...head, { kind: "empty", key: "empty-side", type: "side", title: w.dkSideDeck }];
  return [...head, ...gridRows(sorted.map((card) => ({ kind: "card" as const, key: `side-${card.code}`, card })), cols)];
}

type DeckCardCellProps = {
  card: EditorCard;
  width: number;
  // What the app does not apply of this card ("Ability not applied"), or null.
  loss?: string | null;
  // Outside the player's collection: the strip says "Not owned" (before the loss, which the card screen still shows).
  unowned?: boolean;
  // From a pack later than the progression has reached (a deck of a progression's list): the strip says "Later pack" in danger, in place of "Not owned".
  later?: boolean;
  // Whether + would be refused: the title (any printing) is at its copy limit.
  full: boolean;
  // Whether the move mark would be refused: the other pile holds the title's copy limit.
  moveFull?: boolean;
  lookup: TitleLookup;
  onPreview: (code: string, name: string, source: PictureSource | null) => void;
};

// The editor builds a new card object for every card whenever the deck changes; a cell is drawn again only when what it shows changed.
function sameCell(left: DeckCardCellProps, right: DeckCardCellProps): boolean {
  const a = left.card;
  const b = right.card;
  return (
    left.width === right.width &&
    left.full === right.full &&
    (left.moveFull ?? false) === (right.moveFull ?? false) &&
    (left.loss ?? null) === (right.loss ?? null) &&
    (left.unowned ?? false) === (right.unowned ?? false) &&
    (left.later ?? false) === (right.later ?? false) &&
    (a.fanMade ?? false) === (b.fanMade ?? false) &&
    left.lookup === right.lookup &&
    left.onPreview === right.onPreview &&
    a.code === b.code &&
    a.count === b.count &&
    a.cost === b.cost &&
    a.name === b.name &&
    a.shownName === b.shownName &&
    a.typeCode === b.typeCode &&
    a.imagesrc === b.imagesrc &&
    a.deckLimit === b.deckLimit &&
    a.sphereCode === b.sphereCode &&
    a.sphereName === b.sphereName &&
    a.pile === b.pile
  );
}

/**
 * One card of the deck in the grid: its picture, a second card peeking out behind it when the deck holds more than one copy, and the
 * − count + stepper overlapping its foot. A tap opens the card, a long press shows it large.
 */
export const DeckCardCell = memo(function DeckCardCell({ card, width, full, lookup, onPreview, loss = null, unowned = false, later = false, moveFull = false }: DeckCardCellProps) {
  const router = useRouter();
  const palette = usePalette();
  const t = useTableTokens();
  const s = useUiScale();
  const w = useWords();
  const picture = useCardPreview(card.code, card.imagesrc);
  const height = Math.round(width * 1.4);
  const side = card.pile === "side";
  const marked = hasMoveMark(card);
  return (
    <View style={{ width, marginBottom: 30 * s }}>
      {card.count > 1 ? <View pointerEvents="none" style={{ position: "absolute", left: 4 * s, top: 4 * s, width, height, borderRadius: cardCorner(width, height), backgroundColor: palette.raised, boxShadow: dropShadowOf(t, 4, 10, 0.8) }} /> : null}
      <Pressable
        testID={side ? `deck-side-card-${card.code}` : `deck-card-${card.code}`}
        collapsable={false}
        accessibilityRole="button"
        accessibilityLabel={`${w.a11yCardLine({ name: card.shownName ?? card.name, count: card.count, side })}${loss ? `, ${loss}` : ""}${later ? `, ${w.progLaterPack.toLowerCase()}` : unowned ? `, ${(card.fanMade ? w.coSetOff : w.coNotOwned).toLowerCase()}` : ""}${card.fanMade ? `, ${w.groupFanMade.toLowerCase()}` : ""}`}
        {...longPressA11y(w.a11yShowCard, () => onPreview(card.code, card.name, picture), w)}
        accessibilityHint={w.a11yOpensCardHold}
        onPress={() => router.push({ pathname: "/card/[code]", params: { code: card.code } })}
        onLongPress={() => onPreview(card.code, card.name, picture)}
        delayLongPress={350}
      >
        {({ pressed }) => (
          <View style={{ width, height, borderRadius: cardCorner(width, height), overflow: "hidden", opacity: pressed ? 0.8 : 1, backgroundColor: palette.raised, boxShadow: dropShadowOf(t, 8, 18, 0.85) }}>
            <CardThumb code={card.code} imagesrc={card.imagesrc} width={width} height={height} />
            {loss || unowned || later || card.fanMade ? (
              <View pointerEvents="none" className="absolute left-1 right-1 items-start" style={{ top: (marked ? MARK_HEIGHT + 8 : 4) * s, gap: 4 * s }}>
                {card.fanMade ? <FanMadeMark testID={`deck-fan-made-${card.code}`} onArt /> : null}
                {loss || unowned || later ? (
                  <View className="self-stretch rounded-control px-1 py-0.5" style={{ backgroundColor: withAlphaHex(palette.night, 0.82) }}>
                    <Text className={`text-center text-micro ${later ? "text-danger" : unowned ? "text-moon" : "text-muted"}`} numberOfLines={1}>
                      {later ? w.progLaterPack : unowned ? (card.fanMade ? w.coSetOff : w.coNotOwned) : loss}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        )}
      </Pressable>
      {marked ? <MoveMark add={draftAddOf(card)} pile={card.pile} count={card.count} full={moveFull} lookup={lookup} /> : null}
      <View className="absolute left-0 right-0 items-center" style={{ top: height - 22 * s }}>
        <CountStepper
          code={card.code}
          name={card.shownName ?? card.name}
          count={card.count}
          full={full}
          where={side ? "side deck" : undefined}
          ids={side ? { dec: `count-dec-side-${card.code}`, count: `count-side-${card.code}`, inc: `count-inc-side-${card.code}` } : undefined}
          onChange={(delta) => announceDraftChange(changeDraftCount(card.code, card.name, card.deckLimit, delta, lookup, card.pile))}
        />
      </View>
    </View>
  );
}, sameCell);

/**
 * A type's heading in the deck: its name, the rule, its count ("2 of 3" for heroes, against `heroLimit`: four under Bond of Friendship), and Add for a card type (heroes add through their
 * slots). The side deck's heading (`side`) is one too: its Add opens the pool on the side deck.
 */
export function DeckSectionHeader({ type, title, count, heroLimit, onAdd }: { type: string; title: string; count: number; heroLimit?: number; onAdd: (type: string) => void }) {
  const heroSection = type === "hero";
  const w = useWords();
  return (
    <SectionHeading
      title={title}
      className="pb-1 pt-5"
      right={
        <>
          <Text testID={`deck-section-count-${type}`} className="text-label text-faint">
            {heroSection ? w.dkOfLimit({ count, most: heroLimit ?? 3 }) : String(count)}
          </Text>
          {!heroSection && typeNoun(type, w) ? (
            <View className="-mr-3">
              <TextButton testID={`deck-add-${type}`} label={w.dkAdd} tone="accent" accessibilityLabel={w.a11yAddNoun({ noun: typeNoun(type, w) ?? "" })} onPress={() => onAdd(type)} />
            </View>
          ) : null}
        </>
      }
    />
  );
}

/** The chips that jump the deck's list to a heading. Each chip carries its number of cards (Heroes 3, Allies 21). */
export function JumpChips({ jumps, onJump }: { jumps: readonly Jump[]; onJump: (jump: Jump) => void }) {
  const w = useWords();
  return (
    <>
      {jumps.map((jump) => (
        <ToggleChip key={jump.key} testID={`deck-jump-${jump.key}`} label={`${jump.title} ${jump.count}`} accessibilityLabel={w.a11yGoTo({ title: jump.title, count: jump.count })} onPress={() => onJump(jump)} />
      ))}
    </>
  );
}
