// A long press on a card: the card large over the dimmed screen, so its text reads at a glance without leaving the table
// or the list. It grows in on a spring and shrinks back on close; reduced motion snaps both. A tap anywhere but Details and the
// rows of what is with the card, Android Back or the VoiceOver escape gesture closes it (there is no Close button); Details
// opens the card screen.
//
// On a wide screen (the table, in landscape) the card stands at the left and a column at its right names it, says what
// effects are on it now (+1 Attack from Dagger of Westernesse) and lists the cards attached to it and its shadow cards: a
// tap on one shows that card in its place. A horizontal swipe on the card steps through the same cards (preview-swipe.ts), and so
// does the screen reader's adjust gesture; the rows stay the plain path. For a card of the hand (`hand`) they step through the
// hand instead, as Left and Right do on the web, and a swipe up does what a tap on it does at the table (issue #786).
import { useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";
import { useStore } from "zustand";

import { CardImage } from "../../ui/card-image.tsx";
import { drawnKeywords, type PreviewKeyword } from "./preview-keywords.ts";
import { focusChip, KeywordBubble, KeywordChips, type PickChip } from "./keyword-tips.tsx";
import type { Bubble, RuleTip } from "./keyword-tip-types.ts";
import { changeOf, numberText, type PreviewNumber } from "./preview/preview-numbers.ts";
import { PreviewStats } from "./preview/preview-stats.tsx";
import type { PressableRef } from "../../ui/popover-frame.tsx";
import type { NotApplied } from "./not-applied.ts";
import { NotAppliedView } from "./not-applied-view.tsx";
import { springConfig, timing, useMotionScale } from "../../ui/motion-run.ts";
import { MOTION } from "../../ui/motion-tokens.ts";
import { numberRows, PREVIEW_Z, previewSideSize, previewStrip, tokenLines, uprightCard } from "./preview-size.ts";
import { FaceWords } from "./preview/face-words.tsx";
import { inSpanish, isSpanishPicture, useCardWords, type ShownWords } from "./spanish/card-words.ts";
import { CardWordsBlock, CardWordsPanel, EnglishName } from "./spanish/card-words-view.tsx";
import { inLanguage } from "./spanish/spoken.ts";
import type { PreviewHand } from "./preview/preview-hand.ts";
import { clampStep } from "./preview-swipe.ts";
import { cardSwipes } from "./preview/preview-swipes.ts";
import { useStepKeys } from "./preview/use-step-keys.ts";
import { handValue, listHeading, previewValue, type ReadyState } from "./preview-words.ts";
import { useWords } from "../../ui/words/index.ts";
import { GlassIconButton, SecondaryButton } from "../../ui/buttons.tsx";
import { RelatedChip, RelatedRow } from "./related-rows.tsx";
import type { PictureSource } from "../canvas/table-canvas-types.ts";
import { cardCorner } from "../../ui/card-corner.ts";
import { capLines, useUiScale } from "../../ui/ui-scale.ts";
import { useTableTokens } from "../../ui/use-table-tokens.ts";
import { Text } from "../../ui/text.tsx";
import { Chevron } from "../chrome/log/chevron.tsx";
import { tableSettings } from "../../ui/table-settings.ts";
import { useRibbonRoom } from "../../ui/update/ribbon-room.ts";

const SCRIM = 0.82;
// Over the page the words under an upright card stand on: at SCRIM the page's copy of the same words shows at the card's edge and under them.
const WORDS_SCRIM = 0.94;

export type PreviewCard = {
  code: string;
  // The card's instance on the table, when it is one: the preview offers its Action by it (`usable`).
  id?: string;
  // Whether it stands ready or exhausted, for its row or chip (table-preview.ts, readyState); none for a card that never exhausts.
  state?: ReadyState;
  name: string;
  // The line over the card's name when it has more to say than its name (the quest stage: its name and its progress), and a
  // muted line under it (how a stage with no quest points is won).
  title?: string;
  detail?: string;
  // The scan, or null while it is not on the phone: the name and text are shown on a card face instead.
  source: PictureSource | null;
  // Quest cards are printed sideways.
  landscape?: boolean;
  text?: string | null;
  // The side of a two-sided card these words are (card-words.ts); side A when absent.
  side?: "B";
  // Its words in Spanish while the card text is Spanish (card-words.ts, inSpanish): drawn, never parsed.
  spanish?: ShownWords;
  // Its numbers now, when it is in play (preview-numbers.ts): the printed ones changed by the effects on it, and its hit points left.
  numbers?: readonly PreviewNumber[];
  // The effects on the card now, in words, when it is on the table.
  effects?: readonly string[];
  // The tokens on it now (table-preview.ts, tokenLines): "2 damage", "1 progress", "3 resources", "Exhausted".
  tokens?: readonly string[];
  // How it sits with the first card: "Attachment", "Shadow card".
  role?: string;
  // Why a hand card cannot be played now (why.ts), when the tap that opened it found nothing to do.
  note?: string | null;
  // What the note's heading says when it is not about playing: "Cannot be chosen now" for a character the open pick veils (why.ts, whyNotChosen).
  noteTitle?: string;
  // The lines of it the app does not apply, and what that costs (not-applied.ts).
  notApplied?: NotApplied | null;
  // The Heading card's four steps with where each stands, the current one marked (heading.ts): their own heading in the preview, not effects on the card.
  steps?: readonly { text: string; current: boolean }[];
  // How far the card is drawn turned, in degrees counterclockwise, a multiple of 90: the Heading card, turned a quarter turn per step as the rule turns it (heading.ts).
  turn?: number;
  // The card lies on its Lost Island side: the preview shows that side only, and Details (which opens the real card) is not offered.
  lostIsland?: boolean;
  // The card is a facedown Reanimated Dead: the preview says what it is on paper and Details (which would open the card behind it) is not offered.
  faceless?: boolean;
  // The card lies on a side whose back is still hidden (a Storm the Castle before its flip): Details, which opens the whole card with its B side, is not offered.
  sealed?: boolean;
  // The keyword chips under the name (preview-keywords.ts): keywords now, then timing words (`timing`); `lost` is a printed keyword an effect took away.
  keywords?: readonly PreviewKeyword[];
};

// The card's picture, or (while it is not on the phone) its name and text on a card face (cardPaper, the printed card's own colour, in every theme). The quest advance screen draws its stage with it.
// `imageKey`: the picture's own key when two cards of one code are shown in turn (a quest card's sides A and B); its code otherwise.
export function PreviewPicture({ card, width, height, imageKey, onScrolls }: { card: PreviewCard; width: number; height: number; imageKey?: string; onScrolls?: (scrolls: boolean) => void }) {
  const key = imageKey ?? card.code;
  const turn = ((card.turn ?? 0) % 360 + 360) % 360;
  if (card.source && turn !== 0) {
    // A quarter or half turn: the picture is drawn at its own size about the frame's centre, so a sideways card fills a sideways frame.
    const across = turn % 180 === 90;
    const w = across ? height : width;
    const h = across ? width : height;
    return (
      <View style={{ width, height, alignItems: "center", justifyContent: "center" }}>
        <View style={{ width: w, height: h, transform: [{ rotate: `${-turn}deg` }] }}>
          <CardImage source={card.source} recyclingKey={key} accessibilityLabel={card.name} width={w} height={h} />
        </View>
      </View>
    );
  }
  return card.source ? (
    <CardImage source={card.source} recyclingKey={key} accessibilityLabel={card.name} width={width} height={height} />
  ) : (
    <FaceWords key={key} name={card.name} text={card.text} words={card.spanish} onScrolls={onScrolls} />
  );
}

export function CardPreview({
  card,
  related = [],
  onClose,
  onDetails = null,
  ownsBack = true,
  closeRef,
  rule,
  onOpenRule,
  usable,
  onUse,
  hand,
}: {
  card: PreviewCard;
  // The cards attached to it and its face-up shadow cards (and, for the quest stage, the stages before it), each shown in its place on a
  // tap or a swipe.
  related?: readonly PreviewCard[];
  onClose: () => void;
  // The hardware Back closes the preview here (a list's preview) unless the screen routes Back itself (the table's layers,
  // back.ts) and calls the animated close through `closeRef`.
  ownsBack?: boolean;
  closeRef?: { current: (() => void) | null };
  // `id`: the card's instance, when it is on the table.
  onDetails?: ((code: string, id?: string) => void) | null;
  // What the keyword chips quote: the span's words for a rule id. With none, no chips are drawn (the pool and deck lists' previews).
  rule?: (id: string) => RuleTip | null;
  onOpenRule?: (id: string) => void;
  // The table's cards with an Action to use now (choice/preview/preview-use.ts), and the Use: the preview closes, then the table picks the card
  // as a tap on it does, so the cost and the confirm stay in the dock (user request, 2026-12-16).
  usable?: ReadonlySet<string>;
  onUse?: (id: string) => unknown;
  // The card is in the hand the table draws (preview-hand.ts).
  hand?: PreviewHand;
}) {
  const screen = useWindowDimensions();
  const w = useWords();
  const insets = useSafeAreaInsets();
  // The update ribbon's height above the stack (0 on the table, where it never shows): the window is that much taller than the preview's room.
  const ribbon = useRibbonRoom();
  const scale = useMotionScale();
  const t = useTableTokens();
  const s = useUiScale();
  const progress = useSharedValue(scale === 0 ? 1 : 0);
  const readWords = useCardWords();
  const all = readWords ? [card, ...related].map((item) => inSpanish(item, readWords)) : [card, ...related];
  // Which of the cards is shown, for this card alone: a step to another hand card shows that card itself.
  const [place, setPlace] = useState({ id: card.id, at: 0 });
  const at = place.id === card.id ? place.at : 0;
  const timingTips = useStore(tableSettings, (state) => state.settings.timingTips);
  // The keyword bubble: the chip tapped last, and whether it is open. It is shut for another card of the preview (a swipe, a related row).
  const [bubble, setBubble] = useState<Bubble | null>(null);
  const [bubbleOpen, setBubbleOpen] = useState(false);
  // The chip that opened the bubble: the screen reader's focus goes back to it once the bubble is shut, however it was shut.
  const opener = useRef<PressableRef | null>(null);
  const returning = useRef(false);
  const show = (index: number) => {
    setBubbleOpen(false);
    setPlace({ id: card.id, at: index });
  };
  const shown = all[at] ?? card;
  const wide = screen.width > screen.height;
  const roomW = screen.width - insets.left - insets.right;
  const roomH = screen.height - ribbon - insets.top - insets.bottom;
  // A card turned a quarter turn (the Heading card) is drawn in a sideways frame, and its picture turned in it.
  const sideways = (shown.landscape ?? false) !== (((shown.turn ?? 0) % 180 + 180) % 180 === 90);
  // Upright, the cards with it are a strip under the card (user request, 2026-11-02: a quest card's side B was out of reach on a phone);
  // the card gives up the strip's height.
  // The tokens line is two lines at the phone's default text size and as many as its words take at a larger one (preview-size.ts, previewStrip).
  const tokenRows = Math.max(0, ...all.map((item) => ((item.tokens ?? []).length > 0 ? tokenLines((item.tokens ?? []).join(" · "), roomW - 32 * s, s, screen.fontScale) : 0)));
  const keywordRow = rule != null && all.some((item) => drawnKeywords(item.keywords, timingTips).length > 0);
  const strip = !wide ? previewStrip({ chips: all.length > 1, tokenRows, keywords: keywordRow, numberRows: Math.max(0, ...all.map((item) => numberRows((item.numbers ?? []).map((one) => (changeOf(one) == null ? numberText(one) : `${numberText(one)} \u25B2`)), roomW - 32 * s, s, screen.fontScale))) }, s, screen.fontScale) : 0;
  // A card with no picture says its words on its own face (PreviewPicture), so they are not said again beside it.
  const beside = shown.source ? shown.spanish : undefined;
  // Upright, Spanish words stand under the card, which gives up their room: the two names alone where the picture is the Spanish one, on every card with that kind of picture alike.
  const namesOnly = isSpanishPicture(shown.source);
  const inHand = hand != null && hand.count > 1;
  const row = inHand || onDetails != null || (onUse != null && all.some((item) => item.id != null && usable?.has(item.id) === true));
  const upright = wide ? null : uprightCard({ width: screen.width, roomH, strip, landscape: sideways, s, fontScale: screen.fontScale, buttons: row, under: beside ? (namesOnly ? "names" : "text") : "none" });
  const size = upright?.size ?? previewSideSize(roomW, roomH, sideways, s);
  const panel = upright?.panel ?? 0;
  const veil = panel > 0 ? WORDS_SCRIM : SCRIM;
  // A wide window's column is as tall for every card while it says Spanish words, so the buttons at its foot stay where they are from one card to the next.
  const column = readWords ? { height: Math.min(roomH - 32 * s, 620 * s) } : null;

  useEffect(() => {
    if (scale > 0) progress.set(withSpring(1, springConfig(MOTION.previewIn, scale)));
  }, [progress, scale]);

  const close = useCallback(() => {
    if (scale === 0) {
      onClose();
      return;
    }
    progress.set(
      withTiming(0, timing(MOTION.previewOut, scale), (finished) => {
        if (finished) scheduleOnRN(onClose);
      }),
    );
  }, [progress, scale, onClose]);

  // Back and Escape shut the bubble while it is open, and the preview after it.
  const back = useCallback(() => {
    if (bubbleOpen) setBubbleOpen(false);
    else close();
  }, [bubbleOpen, close, setBubbleOpen]);
  const pick: PickChip = (chip, anchor, from) => {
    opener.current = from.current;
    returning.current = true;
    setBubble({ word: chip.word, ruleId: chip.ruleId, anchor });
    setBubbleOpen(true);
  };
  useEffect(() => {
    if (bubbleOpen || !returning.current) return;
    returning.current = false;
    focusChip(opener);
  }, [bubbleOpen]);

  useEffect(() => {
    if (!ownsBack) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      back();
      return true;
    });
    return () => subscription.remove();
  }, [back, ownsBack]);
  useEffect(() => {
    if (!closeRef) return;
    closeRef.current = back;
    return () => {
      closeRef.current = null;
    };
  }, [back, closeRef]);

  const scrimStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, progress.get())) * veil }));
  const cardStyle = useAnimatedStyle(() => {
    const p = progress.get();
    return { opacity: Math.min(1, Math.max(0, p * 1.4)), transform: [{ translateY: (1 - p) * 28 * s }, { scale: 0.82 + 0.18 * p }] };
  });
  const buttonsStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.max(0, progress.get())) }));

  // A sideways swipe on the card steps one card along (of the hand, else of those with it), never past either end. It waits for a clear
  // sideways move and gives way to an upright one, and a tap still reaches the scrim and closes the preview (preview/preview-swipes.ts).
  const count = inHand ? hand.count : all.length;
  const current = inHand ? hand.at : at;
  const step = (by: number) => {
    setBubbleOpen(false);
    if (inHand) hand.onStep(by);
    else setPlace({ id: card.id, at: clampStep(at, count, by) });
  };
  // A swipe up on the hand card closes the preview and does what a tap on it does at the table (choice/preview/swipe-tap.ts). A card with no
  // picture whose words are longer than its face keeps the upward move for its scroll; a tap on the table still plays it.
  const [scrolling, setScrolling] = useState<string | undefined | null>(null);
  const onPlay = hand?.onPlay && at === 0 ? hand.onPlay : null;
  const play = onPlay
    ? () => {
        onClose();
        onPlay();
      }
    : null;
  const wordsScroll = shown.source == null && scrolling === card.id;
  const swipe = cardSwipes({ s, at: current, count, hand: hand != null, scrolls: wordsScroll, onStep: step, onPlay: play });
  useStepKeys(inHand ? step : null);
  const handPlace = inHand ? w.cpInHand({ at: hand.at + 1, count: hand.count }) : null;
  const frame = (
    <GestureDetector gesture={swipe}>
      <Animated.View
        testID="card-preview-card"
        accessible={count > 1 || play != null}
        accessibilityRole={count > 1 ? "adjustable" : undefined}
        accessibilityLabel={count > 1 ? w.cpLarge : undefined}
        accessibilityValue={count > 1 ? { text: handPlace ? handValue(shown, handPlace) : previewValue(shown, at, count, w) } : undefined}
        accessibilityHint={count > 1 ? (inHand ? w.cpAdjustHand : w.cpAdjust) : undefined}
        accessibilityActions={[...(count > 1 ? [{ name: "increment" }, { name: "decrement" }] : []), ...(play ? [{ name: "play", label: w.chPlay({ name: shown.name }) }] : [])]}
        onAccessibilityAction={(event) => (event.nativeEvent.actionName === "play" ? play?.() : step(event.nativeEvent.actionName === "increment" ? 1 : -1))}
        style={[{ width: size.width, height: size.height, borderRadius: shown.source ? 0 : cardCorner(size.width, size.height), overflow: "hidden", backgroundColor: shown.source ? "transparent" : t.cardPaper }, cardStyle]}
      >
        <PreviewPicture card={shown} width={size.width} height={size.height} imageKey={`${shown.id ?? shown.code}:${at}`} onScrolls={(scrolls) => setScrolling(scrolls ? card.id : null)} />
      </Animated.View>
    </GestureDetector>
  );
  const details = onDetails && shown.lostIsland !== true && shown.faceless !== true && shown.sealed !== true ? (
    <SecondaryButton
      label={w.cpDetails}
      testID="card-preview-details"
      accessibilityLabel={w.cpOpen({ name: shown.name })}
      onPress={() => {
        onClose();
        onDetails(shown.code, shown.id);
      }}
    />
  ) : null;
  // Use for a card with an Action now. The wide list puts it on each card's row; with no list (the card alone) or under an upright
  // card it stands beside Details for the card shown.
  const actionOf = (item: PreviewCard): (() => void) | undefined => {
    const id = item.id;
    if (id == null || onUse == null || usable?.has(id) !== true) return undefined;
    return () => {
      onClose();
      onUse(id);
    };
  };
  const useShown = !wide || all.length < 2 ? actionOf(shown) : undefined;
  const useButton = useShown ? <SecondaryButton label={w.dockUse} testID="card-preview-use" accessibilityLabel={w.tblUseNamed({ name: shown.name })} accessibilityHint={w.tblUseHint} lit onPress={useShown} /> : null;
  // The hand's step by a click or a tap, which also shows that the hand can be stepped; each is dimmed at its end of the hand.
  const stepButton = (by: -1 | 1) => (
    <GlassIconButton testID={by < 0 ? "card-preview-previous" : "card-preview-next"} label={by < 0 ? w.rdPrevious : w.rdNext} disabled={current + by < 0 || current + by >= count} onPress={() => step(by)} mark={(color) => <Chevron to={by < 0 ? "left" : "right"} color={color} />} />
  );
  const buttons = details || useButton || inHand ? (
    <>
      {inHand ? stepButton(-1) : null}
      {inHand ? stepButton(1) : null}
      {details}
      {useButton}
    </>
  ) : null;

  const scrolls = screen.fontScale > 1;
  const heading = (
    <>
      <Text testID="card-preview-name" verbatim accessibilityRole="header" {...inLanguage(shown.spanish?.englishName ? "es" : undefined)} className="font-display text-title text-bone">
        {shown.title ?? shown.name}
      </Text>
      <EnglishName words={shown.spanish} />
      {shown.detail ? <Text testID="card-preview-detail" className="text-label text-muted">{shown.detail}</Text> : null}
      {shown.role ? <Text className="text-label text-muted">{shown.role}</Text> : null}
      {handPlace ? <Text testID="card-preview-place" className="text-label text-muted">{handPlace}</Text> : null}
      {(shown.numbers ?? []).length > 0 ? <View className="mt-1"><PreviewStats numbers={shown.numbers ?? []} /></View> : null}
      {(shown.tokens ?? []).length > 0 ? (
        <Text testID="card-preview-tokens" className="mt-1 text-body text-accent">
          {(shown.tokens ?? []).join(" · ")}
        </Text>
      ) : null}
      {rule ? <KeywordChips chips={drawnKeywords(shown.keywords, timingTips)} wrap onPick={pick} /> : null}
    </>
  );
  const body = (
    <>
        {shown.note ? (
          <View testID="card-preview-why" className="mb-2">
            <Text className="font-display text-eyebrow uppercase text-accent">{shown.noteTitle ?? w.cpNotPlayable}</Text>
            <Text className="mt-1 text-body text-bone">{shown.note}</Text>
          </View>
        ) : null}
        {shown.notApplied ? (
          <View className="mb-2">
            <NotAppliedView notApplied={shown.notApplied} testID="card-preview-not-applied" />
          </View>
        ) : null}
        {(shown.steps ?? []).length > 0 ? (
          <View testID="card-preview-steps" className="mb-2">
            <Text className="font-display text-eyebrow uppercase text-accent">{w.cpFourSteps}</Text>
            {(shown.steps ?? []).map((row) => (
              <Text key={row.text} accessibilityState={{ selected: row.current }} className={`mt-1 text-label ${row.current ? "text-accent" : "text-bone"}`}>
                {row.current ? w.cpNow({ text: row.text }) : row.text}
              </Text>
            ))}
          </View>
        ) : null}
        {(shown.effects ?? []).length > 0 ? (
          <View testID="card-preview-effects" className="mb-2">
            <Text className="font-display text-eyebrow uppercase text-accent">{w.cpEffects}</Text>
            {(shown.effects ?? []).map((line) => (
              <Text key={line} className="mt-1 text-label text-bone">
                {line}
              </Text>
            ))}
          </View>
        ) : null}
        {all.length > 1 ? (
          <View testID="card-preview-attached">
            <Text className="font-display text-eyebrow uppercase text-accent">{listHeading(all, at, w)}</Text>
            {all.map((item, index) => (
              <RelatedRow key={`${item.code}:${index}`} item={item} index={index} selected={index === at} onPress={() => show(index)} onUse={actionOf(item)} />
            ))}
          </View>
        ) : null}
        {beside ? (
          <View className={all.length > 1 ? "mt-3" : undefined}>
            <CardWordsBlock words={beside} />
          </View>
        ) : null}
    </>
  );

  return (
    <View testID="card-preview" accessibilityViewIsModal onAccessibilityEscape={back} style={[StyleSheet.absoluteFill, { zIndex: PREVIEW_Z }]}>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: t.night }, scrimStyle]} />
      {/* The scrim is a button of its own under the content, so no control sits inside another (the web nests them as buttons in a button). The wrapper over it is not a
          control (no role, no tab stop): it takes the tap that lands on no control of the preview, and the preview closes, as before (user request, 2026-10-29). */}
      <Pressable testID="card-preview-scrim" accessibilityRole="button" accessibilityLabel={w.cpClose} onPress={close} style={StyleSheet.absoluteFill} />
      <Pressable
        accessible={false}
        tabIndex={-1}
        onPress={close}
        style={[StyleSheet.absoluteFill, wide ? styles.row : styles.column, { paddingTop: insets.top, paddingBottom: insets.bottom, paddingLeft: insets.left + 16 * s, paddingRight: insets.right + 16 * s }]}
      >
        {frame}
        {wide ? (
          <Animated.View style={[{ flex: 1, maxWidth: 360 * s, marginLeft: 20 * s, maxHeight: size.height, backgroundColor: t.night }, column ? { ...column, maxHeight: column.height } : null, buttonsStyle]}>
            {/* Not a control of its own: a tap here reaches the scrim and closes the preview too; only Details and the rows of what is
                with the card do something else (user request, 2026-10-29). */}
            <View style={column ? { flex: 1 } : { flexShrink: 1 }}>
              {/* The column's words and rows sit above one ScrollView at the phone's default text size, as they always did; at a larger size
                  the whole column is the scroll, since its name, line, tokens and rows are as tall as their words and must reach the card's height. */}
              {scrolls ? (
                <ScrollView key={card.id} style={column ? { flex: 1 } : { flexShrink: 1 }}>
                  {heading}
                  <View className="mt-3">{body}</View>
                </ScrollView>
              ) : (
                <>
                  {heading}
                  <ScrollView key={card.id} style={column ? { flex: 1 } : { flexShrink: 1 }} className="mt-3">
                    {body}
                  </ScrollView>
                </>
              )}
              {buttons ? <View className="mt-2 flex-row items-center gap-3">{buttons}</View> : null}
            </View>
          </Animated.View>
        ) : (
          <>
            {panel > 0 ? (
              <Animated.View style={[{ marginTop: 12 * s, width: Math.min(roomW - 32 * s, 520 * s) }, buttonsStyle]}>
                <CardWordsPanel key={`${shown.id ?? shown.code}:${at}`} height={panel} name={shown.title ?? shown.name} words={beside} namesOnly={namesOnly} />
              </Animated.View>
            ) : null}
            {(shown.numbers ?? []).length > 0 ? (
              <Animated.View style={[{ marginTop: 12 * s, maxWidth: roomW - 32 * s }, buttonsStyle]}>
                <PreviewStats numbers={shown.numbers ?? []} centred />
              </Animated.View>
            ) : null}
            {(shown.tokens ?? []).length > 0 ? (
              <Animated.View style={[{ marginTop: 12 * s, maxWidth: roomW - 32 * s }, buttonsStyle]}>
                <Text testID="card-preview-tokens" numberOfLines={capLines(2, screen.fontScale)} className="text-center text-body text-accent">
                  {(shown.tokens ?? []).join(" · ")}
                </Text>
              </Animated.View>
            ) : null}
            {keywordRow ? (
              <Animated.View style={[{ marginTop: 8 * s, maxWidth: roomW - 32 * s }, buttonsStyle]}>
                <KeywordChips chips={drawnKeywords(shown.keywords, timingTips)} wrap={false} onPick={pick} />
              </Animated.View>
            ) : null}
            {all.length > 1 ? (
              <Animated.View testID="card-preview-attached" style={[{ marginTop: 16 * s, maxWidth: roomW - 32 * s }, buttonsStyle]}>
                {/* No grow: a horizontal ScrollView grows by default, and on a phone it stretched the column past the screen's height, so the
                    centred card went off the top and Details off the foot. The strip is one chip tall, as previewStrip counts it. */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 6 * s }}>
                  {all.map((item, index) => (
                    <RelatedChip key={`${item.code}:${index}`} item={item} index={index} selected={index === at} onPress={() => show(index)} />
                  ))}
                </ScrollView>
              </Animated.View>
            ) : null}
            {buttons ? <Animated.View style={[{ flexDirection: "row", alignItems: "center", gap: 12 * s, marginTop: 16 * s }, buttonsStyle]}>{buttons}</Animated.View> : null}
          </>
        )}
      </Pressable>
      {rule ? <KeywordBubble bubble={bubble} open={bubbleOpen} rule={rule} onOpenRule={onOpenRule} onClose={() => setBubbleOpen(false)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
  column: { alignItems: "center", justifyContent: "center" },
});
