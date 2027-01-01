// The deck's card list (docs/design-system.md, Deck builder): the deck as short rows of names, shown beside the pool while the player adds
// cards, so the deck stays in view. Each row has the card's cost (a hero's threat), its sphere, its name and − count +; a
// hero has its ✕. A tap shows the card large; with a mouse, a hover shows its picture where `HoveredCardLayer` stands. It reads the one draft
// store, so a + in the pool shows here at once.
import { useEffect, useState, useSyncExternalStore } from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";

import { SphereMark, ToggleChip, markedSphere } from "../kit/chrome";
import { CountStepper } from "../kit/count-stepper";
import { StatMark } from "../pool/sheet-parts";
import { usePalette } from "../kit/palette-hook";
import { CardThumb, useCardPreview } from "../images/picture";
import type { PictureSource } from "../../play/canvas/table-canvas-types";
import { SectionHeading } from "../../ui/section-heading";
import { withAlphaHex } from "../../ui/tokens";
import { useUiScale } from "../../ui/ui-scale";
import { Text } from "../../ui/text";
import { useWords, type Words } from "../../ui/words";
import { printedName, useShownName } from "../../play/cards/spanish/card-names";
import { announceDraftChange, changeDraftCount, draftHeroLimit, removeDraftHero, type TitleLookup } from "./draft";
import { cardListRows, type CardListHero, type CardListRow } from "./card-list-rows";
import { useDraftCards } from "./draft-cards";
import { draftAddOf, hasMoveMark, refusedKey, type EditorCard } from "./editor-cards";
import { MoveMark } from "./move-mark";
import { deckMinimum, useCasualDecks } from "./minimum";
import { deckCountLine, startingThreat } from "./status";

type Preview = (code: string, name: string, source: PictureSource | null) => void;

// The card the pointer is over, for the picture beside the list. A small store of its own, so a hover draws only the picture.
// `y` is the pointer's height in the window, so the picture stands level with the row.
type Hovered = { code: string; imagesrc: string | null; y: number } | null;
let hovered: Hovered = null;
const hoverListeners = new Set<() => void>();
function setHovered(next: Hovered): void {
  if (hovered?.code === next?.code) return;
  hovered = next;
  for (const listener of hoverListeners) listener();
}
function subscribeHovered(listener: () => void): () => void {
  hoverListeners.add(listener);
  return () => hoverListeners.delete(listener);
}
const hoveredNow = () => hovered;

/**
 * The picture of the row the pointer is over, at `width`, level with the row and kept between `top` and the window's foot; nothing
 * while no row is. It takes no touch. Its parent fills the height it may use, from the window's top.
 */
function HoveredCard({ width, top }: { width: number; top: number }) {
  const card = useSyncExternalStore(subscribeHovered, hoveredNow, hoveredNow);
  const { height: windowHeight } = useWindowDimensions();
  if (!card) return null;
  const height = Math.round(width * 1.4);
  const at = Math.max(top, Math.min(card.y - height / 2, windowHeight - height - 16));
  return (
    <View testID="deck-list-hovered" pointerEvents="none" style={{ position: "absolute", right: 0, top: at }}>
      <CardThumb code={card.code} imagesrc={card.imagesrc} width={width} height={height} />
    </View>
  );
}

// The picture's width, in points.
const HOVER_CARD_WIDTH = 240;

/** Where a hovered row's picture stands: the trailing edge of the pane this sits in, the whole height of it. */
export function HoveredCardLayer({ top }: { top: number }) {
  const s = useUiScale();
  return (
    <View pointerEvents="none" className="absolute bottom-0 right-0 top-0" style={{ width: HOVER_CARD_WIDTH * s }}>
      <HoveredCard width={HOVER_CARD_WIDTH * s} top={top} />
    </View>
  );
}

// The row's first column: a card's cost or a hero's threat in the display face, with the stat's printed icon so the two are told apart.
function Lead({ value, stat }: { value: string; stat: "cost" | "threat" }) {
  const s = useUiScale();
  return (
    <View className="flex-row items-center justify-end" style={{ width: 34 * s, gap: 2 * s }}>
      <Text className="font-display text-body text-bone" numberOfLines={1}>
        {value}
      </Text>
      {value.length > 0 ? <StatMark stat={stat} size={11} tint="bone" /> : null}
    </View>
  );
}

// The pressable part of a row: the lead, the sphere and the name. A tap shows the card large; a hover shows its picture.
function RowName({ code, name, shownName, imagesrc, sphere, lead, stat, label, note, hover, onPreview }: { code: string; name: string; shownName: string; imagesrc: string | null; sphere: string | null; lead: string; stat: "cost" | "threat"; label: string; note: string | null; hover: boolean; onPreview: Preview }) {
  const w = useWords();
  const palette = usePalette();
  const s = useUiScale();
  const picture = useCardPreview(code, imagesrc);
  const mark = markedSphere(sphere);
  // React Native's Pressable state has no hover on every platform, so the row keeps its own.
  const [over, setOver] = useState(false);
  return (
    <Pressable
      testID={`deck-list-name-${code}`}
      collapsable={false}
      accessibilityRole="button"
      accessibilityLabel={note ? `${label}, ${note}` : label}
      accessibilityHint={w.a11yShowsCardLarge}
      onPress={() => onPreview(code, name, picture)}
      onHoverIn={(event) => {
        if (!hover) return;
        setOver(true);
        setHovered({ code, imagesrc, y: event.nativeEvent.pageY });
      }}
      onHoverOut={() => {
        if (!hover) return;
        setOver(false);
        setHovered(null);
      }}
      className="min-h-touch min-w-0 flex-1"
    >
      {({ pressed }) => (
        <View className="min-h-touch flex-row items-center rounded-control" style={{ gap: 6 * s, backgroundColor: pressed || over ? withAlphaHex(palette.raised, 0.9) : undefined }}>
          <Lead value={lead} stat={stat} />
          <View style={{ width: 14 * s }}>{mark ? <SphereMark sphere={mark} size={12} /> : null}</View>
          {note ? (
            <View className="min-w-0 flex-1">
              <Text {...printedName(shownName, name)} className="text-label text-bone" numberOfLines={1}>
                {shownName}
              </Text>
              <Text className="text-micro text-muted" numberOfLines={1}>
                {note}
              </Text>
            </View>
          ) : (
            <Text {...printedName(shownName, name)} className="min-w-0 flex-1 text-label text-bone" numberOfLines={1}>
              {shownName}
            </Text>
          )}
        </View>
      )}
    </Pressable>
  );
}

// What a screen reader hears for a card's row: what the row shows ("Faramir, Leadership, cost 4"); the stepper says the count.
function cardLabel(card: EditorCard, w: Words): string {
  return [card.shownName ?? card.name, card.sphereName, card.cost == null ? null : w.dkListCost({ cost: card.cost })].filter((part) => part != null).join(", ");
}

// What a screen reader hears for a hero's row: "Sam Gamgee, hero, threat 8".
function heroLabel(hero: CardListHero, w: Words): string {
  return [hero.shownName ?? hero.name, w.dkListHero, hero.threat == null ? null : w.dkListThreat({ threat: hero.threat })].filter((part) => part != null).join(", ");
}

// `move` is the row's move pill in place of the stepper, while the list moves cards between the deck and the side deck.
function CardRow({ card, full, lookup, note, move, hover, onPreview }: { card: EditorCard; full: boolean; lookup: TitleLookup; note: string | null; move: { full: boolean } | null; hover: boolean; onPreview: Preview }) {
  const w = useWords();
  const side = card.pile === "side";
  return (
    <View testID={`deck-list-${card.pile}-${card.code}`} className="flex-row items-center gap-1">
      <RowName
        code={card.code}
        name={card.name}
        shownName={card.shownName ?? card.name}
        imagesrc={card.imagesrc}
        sphere={card.sphereCode}
        lead={card.cost ?? ""}
        stat="cost"
        label={cardLabel(card, w)}
        note={note}
        hover={hover}
        onPreview={onPreview}
      />
      {move ? (
        <MoveMark inline add={draftAddOf(card)} pile={card.pile} count={card.count} full={move.full} lookup={lookup} />
      ) : (
        <CountStepper
          code={card.code}
          name={card.shownName ?? card.name}
          count={card.count}
          full={full}
          where={side ? "side deck" : undefined}
          ids={{ dec: `deck-list-dec-${card.pile}-${card.code}`, count: `deck-list-count-${card.pile}-${card.code}`, inc: `deck-list-inc-${card.pile}-${card.code}` }}
          onChange={(delta) => announceDraftChange(changeDraftCount(card.code, card.name, card.deckLimit, delta, lookup, card.pile))}
        />
      )}
    </View>
  );
}

function HeroRow({ hero, note, hover, onPreview }: { hero: CardListHero; note: string | null; hover: boolean; onPreview: Preview }) {
  const w = useWords();
  const palette = usePalette();
  return (
    <View testID={`deck-list-hero-${hero.code}`} className="flex-row items-center gap-1">
      <RowName code={hero.code} name={hero.name} shownName={hero.shownName ?? hero.name} imagesrc={hero.imagesrc} sphere={hero.sphereCode} lead={hero.threat == null ? "" : String(hero.threat)} stat="threat" label={heroLabel(hero, w)} note={note} hover={hover} onPreview={onPreview} />
      <Pressable
        testID={`deck-list-remove-${hero.code}`}
        collapsable={false}
        accessibilityRole="button"
        accessibilityLabel={w.onRemoveLabel({ name: hero.shownName ?? hero.name })}
        onPress={() => announceDraftChange(removeDraftHero(hero.code, hero.name))}
        className="min-h-touch min-w-touch items-center justify-center"
      >
        {({ pressed }) => (
          <View className="h-7 w-7 items-center justify-center rounded-control" style={{ backgroundColor: pressed ? palette.pressed : withAlphaHex(palette.night, 0.78) }}>
            <Text className="text-label font-bold text-bone">{"\u2715"}</Text>
          </View>
        )}
      </Pressable>
    </View>
  );
}

export type DeckCardListProps = {
  onPreview: Preview;
  padding: number;
  top?: number;
  count?: boolean;
  hover?: boolean;
  // Offers Move cards, which turns each stepper into the pill that moves a copy between the deck and the side deck.
  move?: boolean;
  // What a row says under its card's name (not owned, a later pack, an ability the app does not apply), or null.
  noteOf?: (code: string, typeCode: string | null) => string | null;
  // What a contract takes from the side deck.
  sideNote?: string | null;
};

/**
 * The deck's cards as a list, scrolling on its own. `padding` is the list's side padding and `top` the room over its first line.
 * `count` heads it with the deck's count line beside the threat (the pool's bar already says the count, so there it is the threat
 * alone). `hover` shows the row's picture where `HoveredCardLayer` stands, in the deck editor, which draws one.
 */
export function DeckCardList({ onPreview, padding, top = 0, count = false, hover = false, move = false, noteOf, sideNote = null }: DeckCardListProps) {
  const w = useWords();
  const s = useUiScale();
  const { heroes, cards, faces, lookup, editorCards, sideCards, refused, moveRefused } = useDraftCards();
  const [moving, setMoving] = useState(false);
  const shown = useShownName();
  const heroRows: CardListHero[] = heroes.map((code) => {
    const face = faces.get(code);
    return { code, name: face?.name ?? code, shownName: shown(code, face?.name ?? code), threat: face?.threat ?? null, sphereCode: face?.sphereCode ?? null, imagesrc: face?.imagesrc ?? null };
  });
  const rows = cardListRows(heroRows, editorCards, sideCards, draftHeroLimit(cards), w, sideNote);
  const movable = move && [...editorCards, ...sideCards].some(hasMoveMark);
  const minimum = deckMinimum({ heroes, cards }, useCasualDecks());
  const threat = startingThreat(heroes, faces);
  const countLine = count ? deckCountLine({ heroes, cards }, faces, minimum, w) : null;
  const summary = [countLine, threat == null ? null : w.dkThreat({ threat })].filter((part) => part != null).join(" · ");
  // A row the pointer leaves as the list goes away (Done) leaves no picture behind.
  useEffect(() => () => setHovered(null), []);

  function renderRow(row: CardListRow) {
    if (row.kind === "heading") {
      return (
        <SectionHeading
          key={row.key}
          title={row.title}
          className="pt-2"
          right={
            <Text testID={`deck-list-count-${row.key}`} className="text-label text-faint">
              {row.count}
            </Text>
          }
        />
      );
    }
    if (row.kind === "empty") {
      return (
        <Text key={row.key} className="pb-2 text-label text-faint">
          {row.text}
        </Text>
      );
    }
    if (row.kind === "note") {
      return (
        <Text verbatim key={row.key} testID={`deck-list-${row.key}`} className="pb-2 text-label text-muted">
          {row.text}
        </Text>
      );
    }
    if (row.kind === "hero") return <HeroRow key={row.key} hero={row.hero} note={noteOf?.(row.hero.code, "hero") ?? null} hover={hover} onPreview={onPreview} />;
    const moveTo = moving && movable && hasMoveMark(row.card) ? { full: moveRefused.has(refusedKey(row.card)) } : null;
    return <CardRow key={row.key} card={row.card} full={refused.has(refusedKey(row.card))} lookup={lookup} note={noteOf?.(row.card.code, row.card.typeCode) ?? null} move={moveTo} hover={hover} onPreview={onPreview} />;
  }

  return (
    <ScrollView testID="deck-card-list" className="min-h-0 flex-1" contentContainerStyle={{ paddingHorizontal: padding, paddingTop: top, paddingBottom: 16 * s }} keyboardShouldPersistTaps="handled">
      {summary.length > 0 ? (
        <Text testID="deck-list-summary" className="text-label text-muted" numberOfLines={2}>
          {summary}
        </Text>
      ) : null}
      {movable ? (
        <View className="mt-2 flex-row">
          <ToggleChip testID="deck-list-moving" label={w.dkMoveCards} selected={moving} asSwitch onPress={() => setMoving(!moving)} />
        </View>
      ) : null}
      {rows.map(renderRow)}
    </ScrollView>
  );
}
