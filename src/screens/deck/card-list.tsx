// The deck's card list (docs/design-system.md, Deck builder): the deck as short rows of names, shown beside the pool while the player adds
// cards, so the deck stays in view (issue #632). Each row has the card's cost (a hero's threat), its sphere, its name and − count +; a
// hero has its ✕. A tap shows the card large; with a mouse, a hover shows its picture where `HoveredCard` stands. It reads the one draft
// store, so a + in the pool shows here at once.
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Pressable, ScrollView, View } from "react-native";

import { SphereMark, markedSphere } from "../kit/chrome";
import { CountStepper } from "../kit/count-stepper";
import { usePalette } from "../kit/palette-hook";
import { CardThumb, useCardPreview } from "../images/picture";
import { useDatabases } from "../data/databases";
import type { PictureSource } from "../../play/canvas/table-canvas-types";
import { SectionHeading } from "../../ui/section-heading";
import { withAlphaHex } from "../../ui/tokens";
import { useUiScale } from "../../ui/ui-scale";
import { Text } from "../../ui/text";
import { announceDraftChange, changeDraftCount, draftHeroLimit, removeDraftHero, useDeckDraft, type TitleLookup } from "./draft";
import { cardListRows, editorCardsOf, type CardListHero, type CardListRow } from "./card-list-rows";
import { refusedCodes, refusedKey, type EditorCard } from "./grid";
import { deckMinimum, useCasualDecks } from "./minimum";
import { deckCountLine, startingThreat } from "./status";
import { deckFaces } from "./store";

type Preview = (code: string, name: string, source: PictureSource | null) => void;

// The card the pointer is over, for the picture beside the list. A small store of its own, so a hover draws only the picture.
type Hovered = { code: string; imagesrc: string | null } | null;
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

/** The picture of the row the pointer is over, at `width`; nothing while no row is. It takes no touch. */
export function HoveredCard({ width }: { width: number }) {
  const card = useSyncExternalStore(subscribeHovered, hoveredNow, hoveredNow);
  if (!card) return null;
  return (
    <View testID="deck-list-hovered" pointerEvents="none">
      <CardThumb code={card.code} imagesrc={card.imagesrc} width={width} height={Math.round(width * 1.4)} />
    </View>
  );
}

// The row's first column: a card's cost or a hero's threat, in the display face.
function Lead({ value }: { value: string }) {
  const s = useUiScale();
  return (
    <Text className="text-center font-display text-body text-bone" style={{ width: 22 * s }} numberOfLines={1}>
      {value}
    </Text>
  );
}

// The pressable part of a row: the lead, the sphere and the name. A tap shows the card large; a hover shows its picture.
function RowName({ code, name, imagesrc, sphere, lead, label, onPreview }: { code: string; name: string; imagesrc: string | null; sphere: string | null; lead: string; label: string; onPreview: Preview }) {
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
      accessibilityLabel={label}
      accessibilityHint="Shows the card large"
      onPress={() => onPreview(code, name, picture)}
      onHoverIn={() => {
        setOver(true);
        setHovered({ code, imagesrc });
      }}
      onHoverOut={() => {
        setOver(false);
        setHovered(null);
      }}
      className="min-h-touch min-w-0 flex-1"
    >
      {({ pressed }) => (
        <View className="min-h-touch flex-row items-center rounded-control" style={{ gap: 6 * s, backgroundColor: pressed || over ? withAlphaHex(palette.raised, 0.9) : undefined }}>
          <Lead value={lead} />
          <View style={{ width: 14 * s }}>{mark ? <SphereMark sphere={mark} size={12} /> : null}</View>
          <Text className="min-w-0 flex-1 text-label text-bone" numberOfLines={1}>
            {name}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

function CardRow({ card, full, lookup, onPreview }: { card: EditorCard; full: boolean; lookup: TitleLookup; onPreview: Preview }) {
  const side = card.pile === "side";
  return (
    <View testID={`deck-list-${card.pile}-${card.code}`} className="flex-row items-center gap-1">
      <RowName
        code={card.code}
        name={card.name}
        imagesrc={card.imagesrc}
        sphere={card.sphereCode}
        lead={card.cost ?? ""}
        label={`${card.name}, ${card.count} in the ${side ? "side deck" : "deck"}`}
        onPreview={onPreview}
      />
      <CountStepper
        code={card.code}
        name={card.name}
        count={card.count}
        full={full}
        where={side ? "side deck" : undefined}
        ids={{ dec: `deck-list-dec-${card.pile}-${card.code}`, count: `deck-list-count-${card.pile}-${card.code}`, inc: `deck-list-inc-${card.pile}-${card.code}` }}
        onChange={(delta) => announceDraftChange(changeDraftCount(card.code, card.name, card.deckLimit, delta, lookup, card.pile))}
      />
    </View>
  );
}

function HeroRow({ hero, onPreview }: { hero: CardListHero; onPreview: Preview }) {
  const palette = usePalette();
  return (
    <View testID={`deck-list-hero-${hero.code}`} className="flex-row items-center gap-1">
      <RowName code={hero.code} name={hero.name} imagesrc={hero.imagesrc} sphere={hero.sphereCode} lead={hero.threat == null ? "" : String(hero.threat)} label={`${hero.name}, hero`} onPreview={onPreview} />
      <Pressable
        testID={`deck-list-remove-${hero.code}`}
        collapsable={false}
        accessibilityRole="button"
        accessibilityLabel={`Remove ${hero.name}`}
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

/**
 * The deck's cards as a list, scrolling on its own. `padding` is the list's side padding and `top` the room over its first line (the
 * floating Back in the deck editor's pane).
 */
export function DeckCardList({ onPreview, padding, top = 0 }: { onPreview: Preview; padding: number; top?: number }) {
  const s = useUiScale();
  const heroes = useDeckDraft((current) => current.heroes);
  const cards = useDeckDraft((current) => current.cards);
  const side = useDeckDraft((current) => current.side);
  const { catalog } = useDatabases();
  const codeKey = [...heroes, ...cards.map((card) => card.code), ...side.map((card) => card.code)].join("\0");
  const faces = useMemo(() => deckFaces(catalog, codeKey.length === 0 ? [] : codeKey.split("\0")), [catalog, codeKey]);
  const lookup = useCallback<TitleLookup>((code) => faces.get(code), [faces]);
  const deckCards = useMemo(() => editorCardsOf(cards, faces, "deck"), [cards, faces]);
  const sideCards = useMemo(() => editorCardsOf(side, faces, "side"), [side, faces]);
  const refused = useMemo(() => refusedCodes({ heroes, cards, side }, [...deckCards, ...sideCards], lookup), [heroes, cards, side, deckCards, sideCards, lookup]);
  const heroRows: CardListHero[] = heroes.map((code) => {
    const face = faces.get(code);
    return { code, name: face?.name ?? code, threat: face?.threat ?? null, sphereCode: face?.sphereCode ?? null, imagesrc: face?.imagesrc ?? null };
  });
  const rows = cardListRows(heroRows, deckCards, sideCards, draftHeroLimit(cards));
  const minimum = deckMinimum({ heroes, cards }, useCasualDecks());
  const threat = startingThreat(heroes, faces);
  const summary = [deckCountLine({ heroes, cards }, faces, minimum), threat == null ? null : `Threat ${threat}`].filter((part) => part != null).join(" · ");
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
    if (row.kind === "hero") return <HeroRow key={row.key} hero={row.hero} onPreview={onPreview} />;
    return <CardRow key={row.key} card={row.card} full={refused.has(refusedKey(row.card))} lookup={lookup} onPreview={onPreview} />;
  }

  return (
    <ScrollView testID="deck-card-list" className="min-h-0 flex-1" contentContainerStyle={{ paddingHorizontal: padding, paddingTop: top, paddingBottom: 16 * s }} keyboardShouldPersistTaps="handled">
      <Text testID="deck-list-summary" className="text-label text-muted" numberOfLines={2}>
        {summary}
      </Text>
      {rows.map(renderRow)}
    </ScrollView>
  );
}
