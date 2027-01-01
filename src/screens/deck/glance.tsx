// The deck editor's head (docs/design-system.md, Deck builder): the fan of the heroes' cards, the deck's name, the
// deck at a glance (the sphere donut and count, the cost curve), its notes and the jump chips to its headings, which carry the counts by type.
import { inLanguage } from "../../play/cards/spanish/spoken";
import { useRouter } from "expo-router";
import { Platform, Pressable, View } from "react-native";

import { cardCorner } from "../../ui/card-corner";
import { dropShadowOf } from "../../ui/surfaces";
import { withAlphaHex } from "../../ui/tokens";
import { useTableTokens } from "../../ui/use-table-tokens";
import { SPHERE_TINT } from "../../ui/icon-map";
import { BodyText, Label, markedSphere, PillButton, SphereMark, sphereLabel, TextButton, useTitleShadow } from "../kit/chrome";
import { CardThumb, useCardPreview } from "../images/picture";
import { longPressA11y } from "../../ui/long-press-action";
import type { PictureSource } from "../../play/canvas/table-canvas-types";
import { ArcRing } from "../../ui/arc-ring";
import { CasualHint } from "./casual-hint";
import { costCurve, CURVE_LABELS, deckCardCount, sphereSplit, type DeckFace } from "./status";
import { JumpChips, type Jump } from "./grid";
import type { HeroFace } from "../art/hero-tile";
import { usePalette } from "../kit/palette-hook";
import { touch, useUiScale } from "../../ui/ui-scale";
import { Text, TextInput } from "../../ui/text";
import { useShownName } from "../../play/cards/spanish/card-names";
import { useWords } from "../../ui/words";

const NO_JUMPS: readonly Jump[] = [];

// How far the head's top runs before the deck's own words: Back's row over the fan. The editor watches the scroll past it.
export const BANNER_HEIGHT = 196;

// The web's textarea takes the height of its words (react-native-web gives a multiline field no height of its own); a phone's
// multiline field grows by itself.
const GROW_ON_WEB = Platform.OS === "web" ? ({ fieldSizing: "content" } as object) : {};

// Return on the name: react-native-web keeps the line break out only while a submit handler is set; the field blurs on its own.
function finishName(): void {}

// A hero card in the fan, at Medium's size: 112 × 156 on a phone, 150 × 209 on a tablet.
const FAN_CARD = { width: 112, height: 156 };
const FAN_CARD_WIDE = { width: 150, height: 209 };

// The large card preview the editor shows on a long press: the card's code, name and picture.
type FanPreview = (code: string, name: string, source: PictureSource | null) => void;

/** One hero card in the fan, a button: a tap opens the card, a long press shows it large, as the hero cards in the list below do. */
function FanCard({ hero, width, height, onPreview }: { hero: HeroFace; width: number; height: number; onPreview: FanPreview }) {
  const router = useRouter();
  const picture = useCardPreview(hero.code, hero.imagesrc);
  const w = useWords();
  const shown = useShownName();
  return (
    <Pressable
      testID={`fan-hero-${hero.code}`}
      collapsable={false}
      accessibilityRole="button"
      accessibilityLabel={shown(hero.code, hero.name)}
      {...inLanguage(shown(hero.code, hero.name) === hero.name ? undefined : "es")}
      {...longPressA11y(w.a11yShowCard, () => onPreview(hero.code, hero.name, picture), w)}
      accessibilityHint={w.a11yOpensCardHold}
      onPress={() => router.push({ pathname: "/card/[code]", params: { code: hero.code } })}
      onLongPress={() => onPreview(hero.code, hero.name, picture)}
      delayLongPress={350}
    >
      {({ pressed }) => (
        <View style={{ opacity: pressed ? 0.8 : 1 }}>
          <CardThumb code={hero.code} imagesrc={hero.imagesrc} width={width} height={height} />
        </View>
      )}
    </Pressable>
  );
}

/**
 * The deck's heroes as a fan of their cards: the outer two turned 9° out and set back, the middle one raised and on top, a glow of the
 * fellowship's sphere behind them. Four heroes (a Fellowship deck) spread a little wider. Each card opens on a tap and shows large on a
 * long press, as the hero cards in the list below do.
 */
export function HeroFan({ heroes, wide, onPreview }: { heroes: readonly HeroFace[]; wide: boolean; onPreview: FanPreview }) {
  const palette = usePalette();
  const t = useTableTokens();
  const s = useUiScale();
  const card = wide ? FAN_CARD_WIDE : FAN_CARD;
  const w = card.width * s;
  const h = card.height * s;
  const shown = heroes.slice(0, 4);
  const middle = (shown.length - 1) / 2;
  const spread = shown.length > 3 ? 0.62 : 0.78;
  const lead = shown[Math.floor(middle)] ?? shown[0];
  const glow = lead ? palette[(SPHERE_TINT[lead.sphereCode ?? ""] ?? "accent") as keyof typeof palette] : palette.accent;
  return (
    <View style={{ height: h + 24 * s, alignItems: "center", justifyContent: "center" }}>
      <View pointerEvents="none" style={{ position: "absolute", width: w * 3.2, height: h * 1.3, backgroundImage: `radial-gradient(50% 50% at 50% 55%, ${withAlphaHex(glow, 0.32)}, ${withAlphaHex(glow, 0)})` }} />
      {shown.map((hero, index) => {
        const offset = index - middle;
        const centre = Math.abs(offset) < 0.6;
        return (
          <View
            key={hero.code}
            style={{
              position: "absolute",
              width: w,
              height: h,
              borderRadius: cardCorner(w, h),
              overflow: "hidden",
              backgroundColor: palette.raised,
              zIndex: centre ? 2 : 1,
              boxShadow: dropShadowOf(t, 18, 30, 0.9),
              transform: [{ translateX: offset * w * spread }, { translateY: centre ? -8 * s : 6 * s }, { rotate: `${offset * 9}deg` }],
            }}
          >
            <FanCard hero={hero} width={w} height={h} onPreview={onPreview} />
          </View>
        );
      })}
    </View>
  );
}

/**
 * The deck at a glance, on the ground: a donut of the spheres' shares with the card count in it (green once the deck is legal) and
 * the cost curve as silver bars over the costs. The counts by type are on the jump chips.
 */
export function DeckAnalytics({
  cards,
  faces,
  ready,
  minimum,
  countLine,
}: {
  cards: readonly { code: string; count: number }[];
  faces: ReadonlyMap<string, Pick<DeckFace, "cost" | "sphereCode" | "sphereName" | "typeCode">>;
  ready: boolean;
  // The deck's minimum (deck/minimum.ts): the ring says "of 50" while the deck is short of it.
  minimum: number;
  // "3 heroes · 50 cards": spoken with the ring, which shows the count alone.
  countLine: string;
}) {
  const palette = usePalette();
  const s = useUiScale();
  const t = useWords();
  const cardCount = deckCardCount(cards, faces);
  const curve = costCurve(cards, faces);
  const curveTop = Math.max(1, ...curve.counts);
  const split = sphereSplit(cards, faces);
  const splitTotal = split.reduce((sum, entry) => sum + entry.count, 0);
  const tint = (code: string) => palette[(SPHERE_TINT[code] ?? "faint") as keyof typeof palette];
  const parts = split.map((entry) => ({ key: entry.code, share: entry.count / Math.max(1, splitTotal), color: tint(entry.code) }));
  return (
    <View className="flex-row items-center" style={{ gap: 14 * s }}>
      <View className="items-center" style={{ gap: 4 * s }}>
        <View accessible accessibilityLabel={t.a11ySpheres({ line: countLine, list: split.map((entry) => `${sphereLabel(entry.name, t)} ${entry.count}`).join(", ") || null })}>
          <ArcRing size={68 * s} parts={parts} track={withAlphaHex(palette.bone, 0.08)}>
            <Text testID="deck-card-count" className="font-display" style={{ fontSize: 22 * s, lineHeight: 24 * s, color: ready ? palette.ok : palette.bone }}>
              {String(cardCount)}
            </Text>
            {/* "cards" under the number; "of 50" instead while the deck is short of its minimum. */}
            <Text testID="deck-card-count-word" className="text-micro text-muted" style={{ lineHeight: 12 * s }}>
              {cardCount < minimum ? t.dkRingOf({ minimum }) : t.dkRingCards}
            </Text>
          </ArcRing>
        </View>
        {/* The ring's colours are not the only cue: each sphere present is named by its icon and its count under the ring. The ring's label says it, so a reader skips this. */}
        {split.length > 0 ? (
          <View testID="deck-sphere-legend" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden className="flex-row flex-wrap justify-center" style={{ gap: 6 * s, maxWidth: 96 * s }}>
            {split.map((entry) => {
              const mark = markedSphere(entry.code);
              return (
                <View key={entry.code} className="flex-row items-center" style={{ gap: 2 * s }}>
                  {mark ? <SphereMark sphere={mark} size={12} /> : null}
                  <Text className="text-micro text-muted">{String(entry.count)}</Text>
                </View>
              );
            })}
          </View>
        ) : null}
      </View>
      <View className="min-w-0 flex-1">
        <View
          className="flex-row items-end"
          style={{ height: 44 * s, gap: 5 * s }}
          accessible
          accessibilityLabel={t.a11yCostCurve({ list: CURVE_LABELS.map((label, at) => t.a11yAtCost({ count: curve.counts[at] ?? 0, cost: label })).join(", "), average: curve.average ?? null })}
        >
          {CURVE_LABELS.map((label, at) => (
            <View key={label} className="flex-1 items-center justify-end" style={{ height: "100%", gap: 3 * s }}>
              <View
                className="w-full"
                style={{
                  height: Math.max(2, Math.round((curve.counts[at] / curveTop) * 30 * s)),
                  borderTopLeftRadius: 1,
                  borderTopRightRadius: 1,
                  backgroundColor: curve.counts[at] > 0 ? palette.accent : withAlphaHex(palette.bone, 0.1),
                  ...(curve.counts[at] > 0 ? { backgroundImage: `linear-gradient(180deg, ${palette.accentHigh}, ${palette.accentDeep})` } : {}),
                }}
              />
              <Text className="text-micro text-faint">{label}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

/**
 * The deck editor's head (docs/design-system.md, Deck builder): the fan of the heroes' cards, the deck's name, its starting
 * threat, the analytics, the notes, and the jump chips to its headings. Whether it is ready is said once, beside Save. A view of
 * the draft; the editor owns the state.
 */
export function DeckGlance({
  heroes,
  cards,
  faces,
  name,
  onName,
  ready,
  minimum,
  threat,
  countLine,
  notApplied,
  droppedNote,
  starterNote,
  notOwnedNote,
  onEditCollection,
  later,
  onlyUpTo,
  casualHint,
  onShare,
  onCopy,
  jumps = NO_JUMPS,
  onJump,
  top,
  headRoom,
  side,
  wide = false,
  onPreview,
}: {
  heroes: readonly HeroFace[];
  cards: readonly { code: string; count: number }[];
  faces: ReadonlyMap<string, Pick<DeckFace, "cost" | "sphereCode" | "sphereName" | "typeCode">>;
  name: string;
  // Absent: the name is words, not a field (the Decks tab's pane).
  onName?: (next: string) => void;
  ready: boolean;
  minimum: number;
  threat: number | null;
  // "3 heroes · 50 cards": spoken with the analytics' ring, not shown (the fan shows the heroes, the ring the count).
  countLine: string;
  notApplied: string | null;
  droppedNote: string | null;
  starterNote: string | null;
  // The cards outside the player's collection, named (notOwnedNote in src/screens/collection/view.ts), and Edit collection's tap.
  notOwnedNote: string | null;
  onEditCollection?: () => void;
  // A deck of a progression's list that holds cards from later packs: the note names them, and Remove them takes them out. It stands in place of the Not owned note.
  later: { note: string; count: number; onRemove: () => void } | null;
  // A deck of a progression's list: "Only cards up to {step}", under its name, so the limit is known before a card is added.
  onlyUpTo: string | null;
  // The Casual deck size setting would make the deck ready (deck/minimum.ts, casualWouldHelp): the editor points to it (casual-hint.tsx).
  casualHint: boolean;
  // Share as text and Copy text: the deck as RingsDB's text export (export-text.ts, send-text.ts). Absent, neither is drawn.
  onShare?: () => void;
  onCopy?: () => void;
  jumps?: readonly Jump[];
  onJump?: (jump: Jump) => void;
  // The top inset (useTopInset), the room under it in points (Back's row over the fan, unless a pane says less), and the side padding.
  top: number;
  headRoom?: number;
  side: { paddingLeft: number; paddingRight: number };
  // The larger fan of a tablet.
  wide?: boolean;
  // The editor's large card preview, opened by a long press on a hero in the fan.
  onPreview: FanPreview;
}) {
  const palette = usePalette();
  const s = useUiScale();
  const shadow = useTitleShadow();
  const t = useWords();
  return (
    <View style={{ paddingTop: top + (headRoom ?? 56) * s }}>
      <View style={side}>
        {heroes.length > 0 ? <HeroFan heroes={heroes} wide={wide} onPreview={onPreview} /> : null}
        {/* A long name wraps and the field grows with it, so the threat below never sits under the name's words. Return still finishes
            the name (no new line), and a pasted line break becomes a space. */}
        {onName == null ? (
          <Text testID="deck-pane-name" accessibilityRole="header" className="mt-3 text-center font-display text-bone" style={{ fontSize: 26 * s, lineHeight: 32 * s, ...shadow }}>
            {name}
          </Text>
        ) : (
          <TextInput
            testID="deck-name"
            value={name}
            onChangeText={(next) => onName(next.replace(/\s*[\r\n]+\s*/g, " "))}
            placeholder={t.dkNamePlaceholder}
            placeholderTextColor={palette.faint}
            accessibilityLabel={t.a11yDeckName}
            selectTextOnFocus
            multiline
            scrollEnabled={false}
            submitBehavior="blurAndSubmit"
            blurOnSubmit
            onSubmitEditing={finishName}
            returnKeyType="done"
            textAlignVertical="center"
            className="mt-3 w-full text-center font-display text-bone"
            style={{ minHeight: touch(s, 44), paddingVertical: 6 * s, paddingHorizontal: 0, fontSize: 26 * s, lineHeight: 32 * s, ...shadow, ...GROW_ON_WEB }}
          />
        )}
        {onlyUpTo ? (
          <Text testID="deck-only-up-to" className="mt-1 text-center text-label text-muted">
            {onlyUpTo}
          </Text>
        ) : null}
        {threat == null ? null : (
          <Text className="mt-1 text-center text-label text-muted">
            {t.dkThreat({ threat })}
          </Text>
        )}
        {/* The deck as RingsDB's text: shared through the system sheet, or copied, for RingsDB's Import or a post. A deck with no
            hero and no card has nothing to send. */}
        {onShare && onCopy && (heroes.length > 0 || cards.length > 0) ? (
          <>
            <View className="mt-3 flex-row flex-wrap justify-center gap-2">
              <PillButton testID="deck-share-text" label={t.dkShareText} accessibilityHint={t.a11yShareDeckHint} onPress={onShare} />
              <PillButton testID="deck-copy-text" label={t.dkCopyText} accessibilityHint={t.a11yCopyDeckHint} onPress={onCopy} />
            </View>
            <Label tone="muted" className="mt-1 text-center">
              {t.dkTextLayoutNote}
            </Label>
          </>
        ) : null}
        {/* A tablet in portrait keeps the analytics to a reading width, so its bars and words stay in proportion. */}
        <View className="mt-3" style={{ width: "100%", maxWidth: 560 * s, alignSelf: "center" }}>
          <DeckAnalytics cards={cards} faces={faces} ready={ready} minimum={minimum} countLine={countLine} />
        </View>
        {notApplied ? (
          <Label testID="deck-not-applied" tone="muted" className="mt-1">
            {t.dkNotAppliedNote({ line: notApplied })}
          </Label>
        ) : null}
        {droppedNote ? (
          <BodyText testID="deck-import-dropped" tone="muted" className="mt-2">
            {droppedNote}
          </BodyText>
        ) : null}
        {starterNote ? (
          <Label testID="starter-note" className="mt-2">
            {starterNote}
          </Label>
        ) : null}
        {/* A note, not a rule: the deck stays ready and keeps every card. */}
        {later ? (
          <View className="mt-2 items-start">
            <Label verbatim testID="deck-later-note" tone="danger">
              {later.note}
            </Label>
            <TextButton testID="deck-remove-later" label={t.progLaterRemove} tone="accent" small accessibilityLabel={t.progLaterRemoveLabel({ count: later.count })} onPress={later.onRemove} />
          </View>
        ) : notOwnedNote ? (
          <View className="mt-2 items-start">
            <Label verbatim testID="deck-not-owned" tone="muted">
              {notOwnedNote}
            </Label>
            {onEditCollection ? <TextButton testID="deck-edit-collection" label={t.dkEditCollection} tone="accent" small onPress={onEditCollection} /> : null}
          </View>
        ) : null}
        {casualHint ? <CasualHint testID="deck-casual-hint" /> : null}
        {/* Jump to a heading: the deck stays one list (every card reachable by scrolling), and these shorten the trip. */}
        {onJump ? (
          <View className="mt-2 flex-row flex-wrap gap-x-1.5">
            <JumpChips jumps={jumps} onJump={onJump} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** The printed cost on a dark coin, at the head of a card row: solid, as everything inside a list row is. */
export function CostCoin({ cost }: { cost: string | null }) {
  const palette = usePalette();
  return (
    <View accessible={false} importantForAccessibility="no" className="h-7 w-7 items-center justify-center rounded-control" style={{ backgroundColor: palette.raised }}>
      <Text className="font-display text-label text-bone">{cost ?? "–"}</Text>
    </View>
  );
}
