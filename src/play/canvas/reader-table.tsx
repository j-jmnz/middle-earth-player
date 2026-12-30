// The table for a screen reader on the phone (docs/design-system-table.md, Screen reader): a native list in place of the Skia canvas
// (table-canvas.native.tsx chooses it under useReaderMode). The zones are headings, in the order reader-table-rows.ts gives, and a card is a
// button that says its whole state and what a tap does now (card-speech.ts). A double tap is the canvas tap (`onTap`), and the custom action
// "Show card" is the long press (`onPreview`). It reads the same selectors as the canvas, for a sighted helper's glance too.
import { useLayoutEffect, useSyncExternalStore, type ComponentProps } from "react";
import { Platform, Pressable, ScrollView, View } from "react-native";
import { useStore } from "zustand";

import type { ScenarioState } from "../../rules/core/state.ts";

import { readerSpot, type Spot } from "../layout/spots.ts";

import type { CardSpeechDeps } from "../words/card-speech.ts";
import { cardSpeech } from "../words/card-speech.ts";
import { lookIdsOf, lookWordOf } from "../words/look-strip.ts";
import { beatIds } from "../store/beat-store.ts";
import { handHidden, NO_HIGHLIGHT } from "../store/peek.ts";
import { orderOf, withMoved } from "../store/hand-order.ts";
import { readerActionsOf, runReaderAction, subscribeReaderActions, type ReaderActions } from "../store/reader-actions.ts";
import { deckOpens } from "../store/seen-top.ts";
import { useReaderGateEnd } from "../spotlight/reader-gate.ts";
import { useReaderRevealEnd } from "../motion/reveal-hold.ts";
import { tableVisibility } from "../choice/panel-visibility.ts";
import { useReaderPanelOpen } from "../choice/reader-panel.ts";
import { hidesFace, isDead, shownSeat } from "../store/selectors.ts";
import type { ReaderSeed, TableCanvasProps } from "./table-canvas-types.ts";
import { readerRows, type ReaderItem } from "./reader-table-rows.ts";
import { nameOfCard } from "./picture-key.ts";
import { announce } from "../../ui/announce.ts";
import { useFocusRing } from "../../ui/focus-ring.ts";
import { useUiScale } from "../../ui/ui-scale.ts";
import { useTableTokens } from "../../ui/use-table-tokens.ts";
import { useWords } from "../../ui/words/index.ts";
import { Text } from "../../ui/text.tsx";

type ReaderProps = Pick<TableCanvasProps, "store" | "width" | "height" | "bottomInset" | "nameOf" | "inactive" | "facts" | "info" | "beats" | "onTap" | "onPreview" | "onShow" | "highlight"> & { readerSeed: ReaderSeed };

const SHOW_CARD: readonly { name: string; label: string }[] = [{ name: "show", label: "Show card" }];
const NO_HAND: readonly string[] = [];
// The hint of a card the open pick does not ask about.
const NOT_PART = "Not part of this choice. Double tap to show the card.";
// A card of the player's own hand moves one place along it: what a drag does on the canvas (store/hand-order.ts).
const HAND_MOVES = [
  { name: "handLeft", word: "a11yHandLeft", key: "ArrowLeft", by: -1 },
  { name: "handRight", word: "a11yHandRight", key: "ArrowRight", by: 1 },
] as const;
const OPEN_LIST = [{ name: "open", label: "Open the list" }];

type ButtonProps = {
  id: string;
  // The stable id a test taps: the card's place in its zone, or the pile's name; a card's own id changes from game to game.
  testID: string;
  label: string;
  hint: string | null;
  picked: number;
  glows: boolean;
  dimmed: boolean;
  muted: boolean;
  faint: boolean;
  actions: readonly { name: string; label: string }[] | null;
  onAction: (name: string) => void;
  onTap: (id: string) => void;
  // A hardware keyboard's key on the focused button. Only Android sends one: the web and the desktop have no list table (ui/screen-reader.ts).
  onKeyDown?: ComponentProps<typeof View>["onKeyDown"];
};

// One button: the card's or pile's words, 44 pt high at least. `dimmed`: a pick is open and does not ask about it (drawn faint and told in its hint; it is
// not disabled, since TalkBack may then block its click and actions, and a double tap still goes to the canvas tap, which opens the card large). The pressed fill is on a view inside: NativeWind drops a style function on a
// Pressable that also has a className.
function ReaderButton({ id, testID, label, hint, picked, glows, dimmed, muted, faint, actions, onAction, onTap, onKeyDown }: ButtonProps) {
  const t = useTableTokens();
  const ring = useFocusRing();
  return (
    <Pressable
      {...ring.props}
      testID={testID}
      accessible
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint ?? undefined}
      accessibilityState={{ selected: picked > 0 }}
      accessibilityActions={actions ? [...actions] : undefined}
      onAccessibilityAction={(event) => onAction(event.nativeEvent.actionName)}
      onPress={() => onTap(id)}
      onKeyDown={onKeyDown}
    >
      {({ pressed }) => (
        // The ring is on a view of its own so a dimmed row's opacity does not fade it.
        <View className="rounded-item" style={ring.style}>
          <View
            className={`min-h-touch justify-center rounded-item px-2 py-1 ${picked > 0 ? "bg-accentLine" : "bg-raised"} ${glows ? "border border-accent" : ""} ${dimmed || muted ? "opacity-60" : ""}`}
            style={pressed ? { backgroundColor: t.hairline } : undefined}
          >
            <Text className={faint ? "text-label text-faint" : "text-label text-bone"}>{label}</Text>
            {hint ? <Text className="text-label text-muted">{hint}</Text> : null}
          </View>
        </View>
      )}
    </Pressable>
  );
}

function Item({ item, place, game, seat, deps, onTap, onPreview, onShow, extra, hand, onOrder }: { item: ReaderItem; place: number; game: ScenarioState; seat: number; deps: CardSpeechDeps; extra: ReaderActions; hand: readonly string[]; onOrder: (cardId: string, to: number) => void } & Pick<ReaderProps, "onTap" | "onPreview" | "onShow">) {
  const w = useWords();
  const highlight = deps.highlight;
  if (item.kind === "text") return <Text className="text-label text-bone">{item.text}</Text>;
  if (item.kind === "pile") {
    // An online table adds Point at this pile (store/reader-actions.ts) beside Open the list.
    const spot = readerSpot(item.pile, seat);
    const pileActions = [...(item.opens ? OPEN_LIST : []), ...(spot === null ? [] : extra.ofSpot(spot))];
    return (
      <ReaderButton
        id={item.id}
        testID={`reader-pile-${item.pile}`}
        label={item.label}
        hint={item.hint}
        picked={highlight.picked.get(item.id) ?? 0}
        glows={highlight.tappable.has(item.id)}
        dimmed={highlight.dimOthers && !highlight.tappable.has(item.id)}
        muted={false}
        faint={false}
        actions={pileActions.length === 0 ? null : pileActions}
        onAction={(name) => (name === "open" ? onTap(item.id) : spot !== null && extra.runSpot(spot, name))}
        onTap={onTap}
      />
    );
  }
  const card = game.cards[item.id];
  // A Reanimated Dead is facedown, but its owner knows it: it opens a preview that says what it is (realm-preview.ts).
  const faceDown = hidesFace(card) && !isDead(card);
  const said = cardSpeech(game, seat, item.id, deps);
  // An online table adds Point at this card and the prepared answers (store/reader-actions.ts), so no card menu is needed.
  const at = hand.indexOf(item.id);
  const moves = at < 0 ? [] : HAND_MOVES.filter((move) => hand[at + move.by] !== undefined).map((move) => ({ ...move, label: w[move.word] }));
  // Shift with Left or Right moves the focused card, as it moves the canvas's lifted one, and the focus goes with it.
  const onKeyDown: ButtonProps["onKeyDown"] = (event) => {
    const { key, shiftKey, ctrlKey, metaKey, altKey } = event.nativeEvent;
    const move = shiftKey && !ctrlKey && !metaKey && !altKey ? moves.find((one) => one.key === key) : undefined;
    if (!move) return;
    const row = event.currentTarget;
    onOrder(item.id, at + move.by);
    if (typeof row !== "number") requestAnimationFrame(() => row.focus());
  };
  const more = [...moves, ...extra.of(item.id)];
  const dimmed = highlight.dimOthers && !highlight.tappable.has(item.id);
  return (
    <ReaderButton
      id={item.id}
      testID={`reader-card-${item.zone}-${place}`}
      label={said.label}
      hint={dimmed && !faceDown && !highlight.muted.has(item.id) ? NOT_PART : said.hint}
      picked={highlight.picked.get(item.id) ?? 0}
      glows={highlight.tappable.has(item.id)}
      dimmed={dimmed}
      muted={highlight.muted.has(item.id)}
      faint={faceDown}
      actions={faceDown && more.length === 0 ? null : [...(faceDown ? [] : SHOW_CARD), ...more]}
      onAction={(name) => {
        const move = moves.find((one) => one.name === name);
        if (move) onOrder(item.id, at + move.by);
        else runReaderAction(name, item.id, onShow ?? onPreview, extra);
      }}
      onTap={onTap}
      onKeyDown={moves.length === 0 ? undefined : onKeyDown}
    />
  );
}

// A zone's heading. An online table adds Point at this area (store/reader-actions.ts) as a custom action on it, so a screen reader can point at a zone as a sighted player does with a long press.
function ZoneHeading({ id, heading, spot, extra }: { id: string; heading: string; spot: Spot | null; extra: ReaderActions }) {
  const actions = spot === null ? [] : extra.ofSpot(spot);
  return (
    <Text testID={`reader-zone-${id}`} accessibilityRole="header" accessibilityActions={actions.length === 0 ? undefined : [...actions]} onAccessibilityAction={(event) => spot !== null && extra.runSpot(spot, event.nativeEvent.actionName)} className="text-label text-muted">
      {heading}
    </Text>
  );
}

export function ReaderTable({ store, width, height, bottomInset, nameOf, inactive, facts, info, beats, onTap, onPreview, onShow, highlight: marked, readerSeed }: ReaderProps) {
  const s = useUiScale();
  const w = useWords();
  // No canvas plays the spotlight here, so the gate of an attack ends at once.
  useReaderGateEnd(store);
  // Nor does one show the revealed cards in turn (motion/reveal-hold.ts).
  useReaderRevealEnd(store);
  // A reading panel over the table is modal on iOS; Android hides the table from TalkBack while it is open (reader-panel.ts).
  const panelOpen = useReaderPanelOpen();
  const seat = useStore(store, (state) => shownSeat(state.game, state.viewedSeat, state.mySeat));
  const game = useStore(store, (state) => state.game);
  const extra = useSyncExternalStore((listener) => subscribeReaderActions(store, listener), () => readerActionsOf(store));
  // Peeking at the other seat: nothing is outlined, a tap only previews (use-table-choice.ts).
  const peeking = useStore(store, (state) => state.viewedSeat != null || state.watching);
  const highlight = peeking ? NO_HIGHLIGHT : marked;
  // The cards the last move's Discover lines lay in the look strip.
  const beatKey = useStore(beats, (state) => state.key);
  const discover = peeking ? 0 : lookIdsOf(beatIds(beatKey)).length;
  const lookWord = lookWordOf(beatIds(beatKey));
  // No row of this table is folded away: every card is a button, so the pick reaches all of them (row-fold.ts).
  useLayoutEffect(() => {
    store.getState().setRowFolds({ staging: [], engaged: [] });
    store.getState().setCrowded(false);
  }, [store]);
  const deck = useStore(store, (state) => deckOpens(state, "deck", seat));
  const encounterDeck = useStore(store, (state) => deckOpens(state, "encounterDeck", seat));
  const hideHand = useStore(store, (state) => handHidden(state.mySeat, seat, state.openHands, state.spectating));
  const handOrder = useStore(store, (state) => orderOf(state.handOrders, seat));
  const rows = readerRows(game, seat, { facts, cards: readerSeed.cards, nameOf, playable: highlight.tappable, discover, lookWord, opens: { deck, encounterDeck }, hideHand, handOrder });
  // The cards the player may move along the hand: their own, never a hand they peek at or watch.
  const ordering = useStore(store, (state) => state.viewedSeat == null && !state.spectating);
  const hand = ordering ? (rows.find((section) => section.key === "hand")?.items ?? []).flatMap((item) => (item.kind === "card" ? [item.id] : [])) : NO_HAND;
  const onOrder = (cardId: string, to: number) => {
    store.getState().setHandOrder(seat, withMoved(hand, cardId, to));
    announce(w.a11yHandPlace({ name: nameOfCard(game.cards, cardId, nameOf), at: String(to + 1), count: String(hand.length) }));
  };
  const deps: CardSpeechDeps = { nameOf, inactive, facts, info, highlight, cards: readerSeed.cards, sheet: readerSeed.sheet, peeking };
  return (
    <ScrollView testID="reader-table" importantForAccessibility={tableVisibility(Platform.OS, panelOpen)} style={{ width, height }} contentContainerStyle={{ padding: 12 * s, paddingBottom: 12 * s + bottomInset }}>
      {rows.map((section) => (
        <View key={section.key} className="mb-3 gap-1">
          {section.heading ? (
            <ZoneHeading id={section.key} heading={section.heading} spot={readerSpot(section.key, seat)} extra={extra} />
          ) : null}
          {section.items.map((item, index) => (
            <Item key={item.kind === "text" ? `text:${index}` : item.id} item={item} place={section.items.slice(0, index).filter((before) => before.kind === "card").length} game={game} seat={seat} deps={deps} onTap={onTap} onPreview={onPreview} onShow={onShow} extra={extra} hand={hand} onOrder={onOrder} />
          ))}
        </View>
      ))}
    </ScrollView>
  );
}
