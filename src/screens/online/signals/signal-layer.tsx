// The layer of live signals over the table's canvas (docs/design-system-table.md, Live signals; docs/architecture.md, Online session): the other player's marks, this player's prepared answer, the line that says one went, and the card menu.
// It also runs what this player's hand shows to the other seat (the view source) while it is mounted. It reads the board, the canvas's slots and the table's game itself, so a signal re-renders this layer and not the table.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { View } from "react-native";
import { useStore } from "zustand";

import type { OnlineSnapshot, OnlineStore } from "../../../campaign/online";
import { slotsOf, subscribeSlots } from "../../../play/store/slot-reads";
import { placesOf, subscribePlaces } from "../../../play/store/spot-reads";
import { publishReaderActions } from "../../../play/store/reader-actions";
import { spotAt, type SpotRect } from "../../../play/layout/spots";
import { slotBounds } from "../../../play/layout/hits";
import { attentionOf } from "../../../play/store/attention";
import { menuRowsOf, nameOfCard, typeOfCard, type MenuRow } from "../../../play/store/signal-facts";
import type { ReduceContext, TableStore } from "../../../play/store/store";
import { pointAtPlaceRow, PREPARED_MARK } from "../../../play/words/online/signals";
import { Text } from "../../../ui/text";
import { useTableTokens } from "../../../ui/use-table-tokens";
import { useUiScale } from "../../../ui/ui-scale";
import { CardMenu } from "./card-menu";
import { watchHover } from "./hover";
import { heardOf } from "./heard";
import { pointSpot, readerActions, runRow } from "./layer-actions";
import { marksOf, placerOf, spotWords } from "./marks-of";
import type { PreparedNow } from "./use-prepared";
import { createViewSource, type ViewSource } from "./send";
import { SignalMarks, type OwnMark } from "./signal-marks";
import { useAnnounced } from "./use-announced";
import { useEcho } from "./use-echo";
import { tableSettings } from "../../../ui/table-settings";
import { useStoreValue } from "../use-store-value";
import type { Mark } from "./marks-of";

/** Whether the room reads fixed phrases (it sent `RoomView.talk`): a module-level selector, so the layer wakes only when that changes. */
const readsPhrasesOf = (snapshot: OnlineSnapshot): boolean => snapshot.room?.talk !== undefined;

export type LayerFrame = { top: number; width: number; height: number };

export type SignalLayerProps = {
  store: OnlineStore;
  table: TableStore;
  ctx: ReduceContext;
  frame: LayerFrame;
  /** This player's seat; null for a spectator, who sees both seats' marks and sends none. */
  seat: number | null;
  prepared: PreparedNow;
  openHands: boolean;
  /** The card the table shows large now. */
  open: string | null;
  /** The card the menu stands on, or null when it is closed. */
  menu: string | null;
  onMenuClose: () => void;
  /** Opens the card large (the table's preview). */
  view: (id: string) => void;
  /** What a tap on a pile does (opens its list): the place menu offers it for a pile. */
  tap: (id: string) => void;
};

const rectOf = (slot: Parameters<typeof slotBounds>[0]) => {
  const { x, y, w, h } = slotBounds(slot);
  return { x, y, w, h };
};

/** The menu of a long press on empty ground or a pile: the place it is on, the pile there (if any) and the press point. */
type PlaceMenu = { place: SpotRect; pile: string | null; at: { x: number; y: number } };

const NO_MARKS: readonly Mark[] = [];

export function SignalLayer({ store, table, ctx, frame, seat, prepared, openHands, open, menu, onMenuClose, view, tap }: SignalLayerProps) {
  const t = useTableTokens();
  const s = useUiScale();
  const board = useSyncExternalStore(store.board.subscribe, store.board.getSnapshot);
  const slots = useSyncExternalStore((listener) => subscribeSlots(table, listener), () => slotsOf(table));
  const places = useSyncExternalStore((listener) => subscribePlaces(table, listener), () => placesOf(table));
  const [spotMenu, setSpotMenu] = useState<PlaceMenu | null>(null);
  const game = useStore(table, (state) => state.game);
  const names = useStore(table, (state) => state.seatNames);
  const watching = useStore(table, (state) => state.watching);
  const size = { width: frame.width, height: frame.height };
  const { echo, note, sent, refused } = useEcho();
  // Fixed phrases (docs/design-system-table.md, Live signals): offered while the room reads them (`RoomView.talk`), and neither sent nor read while Table chat is off on this device.
  const roomReads = useStoreValue(store, readsPhrasesOf);
  const chatOff = useStore(tableSettings, (state) => state.settings.chatOff);
  const phrases = roomReads && !chatOff;
  const line = note ?? prepared.line;
  // The prepared line stands at the canvas's foot; a chip keeps out of its room while it shows.
  const reserved = line ? [{ x: 0, y: frame.height - 42 * s, w: frame.width, h: 42 * s }] : [];
  const ctxOf = { me: seat, names, slots, spots: places.spots, words: places.words, reserved, scale: s, openHands, typeOf: (id: string) => typeOfCard(game, ctx, id), frame: size, echo: seat === null ? null : echo };
  const placer = placerOf(ctxOf);
  // This player's own prepared marks are placed first, so the other player's chips stand clear of them.
  const held = prepared.prepared;
  const ownIds = held === null ? [] : held.kind === "defend" ? [held.cardId] : held.cardIds;
  const own: OwnMark[] = slots.filter((one) => ownIds.includes(one.id) && one.zone !== "hand").map((one) => {
    const rect = rectOf(one);
    return { key: `own:${one.id}`, rect, box: placer.near({ label: PREPARED_MARK, rect, prefer: "above" }) };
  });
  // Off in Settings (Other player's marks): none of the other player's marks is placed, drawn or said; the player's own prepared mark and lines stay.
  const marksShown = useStore(tableSettings, (state) => state.settings.marksShown);
  const marks = marksShown ? marksOf(board, ctxOf, placer).filter((mark) => phrases || mark.kind !== "ring" || mark.say === undefined) : NO_MARKS;

  // A Point, a card the other player reads and a dropped prepared answer are said to a screen reader; a plain look is not.
  const heard = marks.flatMap((mark) => heardOf(mark, names, seat, (id) => nameOfCard(game, ctx, id)));
  useAnnounced(line ? [...heard, { key: `line:${line}`, text: line }] : heard);

  // What this player's hand shows goes to the other seat while the layer stands; a spectator sends nothing.
  const source = useRef<ViewSource | null>(null);
  useEffect(() => {
    if (seat === null) return;
    const made = createViewSource(table, attentionOf(table), store);
    source.current = made;
    const stop = made.start();
    return () => {
      source.current = null;
      stop();
    };
  }, [seat, table, store]);
  useEffect(() => source.current?.open(open), [open]);
  useEffect(() => {
    if (seat === null) return;
    return watchHover({ width: frame.width, height: frame.height }, () => slotsOf(table), (id) => source.current?.hover(id));
  }, [seat, table, frame.width, frame.height]);

  // A long press on empty ground or a pile (the canvas's gesture, through the attention) names the place under it; the menu offers Point at this place, and Open the pile for a pile.
  useEffect(() => {
    if (seat === null) return;
    return attentionOf(table).onHold((x, y) => {
      const place = spotAt(placesOf(table).spots, x, y);
      if (place === null) return;
      const pile = slotsOf(table).find((one) => one.kind === "pile" && x >= one.x && x <= one.x + one.w && y >= one.y && y <= one.y + one.h);
      setSpotMenu({ place, pile: pile?.id ?? null, at: { x, y } });
    });
  }, [seat, table]);

  const slot = menu === null ? undefined : slots.find((one) => one.id === menu);
  const rows = menu === null ? [] : menuRowsOf(game, ctx, seat, menu, watching, held, phrases);
  const acts = { store, table, holder: prepared.holder, held, round: game.round, sent, refused };
  const onRow = (row: MenuRow) => {
    onMenuClose();
    if (menu === null || row === "pointPlace" || row === "openPile") return;
    if (row === "view") return view(menu);
    runRow(acts, menu, row);
  };
  // A screen reader's custom actions (layer-actions.ts): the card menu's rows on a card of the table, and Point at a zone's heading or a pile.
  useEffect(() => {
    if (seat === null) return;
    publishReaderActions(table, readerActions({ store, table, holder: prepared.holder, held, round: game.round, sent, refused }, game, ctx, seat, watching, names, phrases));
    return () => publishReaderActions(table, null);
  }, [table, store, seat, game, ctx, watching, held, names, prepared.holder, sent, refused, phrases]);

  const onPlaceRow = (row: MenuRow) => {
    const now = spotMenu;
    setSpotMenu(null);
    if (now === null) return;
    if (row === "pointPlace") pointSpot(acts, now.place.spot);
    else if (row === "openPile" && now.pile !== null) tap(now.pile);
  };

  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 0, top: frame.top, width: frame.width, height: frame.height }}>
      <SignalMarks marks={marks} own={own} frame={size} onDismiss={(from) => store.board.dismiss(from)} />
      {line ? (
        <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 8, alignItems: "center" }}>
          <View testID="signal-line" accessible style={{ backgroundColor: t.night, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6, maxWidth: "90%" }}>
            <Text className="text-label" style={{ color: t.bone }}>
              {line}
            </Text>
          </View>
        </View>
      ) : null}
      <CardMenu rect={slot ? rectOf(slot) : null} rows={rows} frame={size} onRow={onRow} onClose={onMenuClose} />
      <CardMenu rect={spotMenu ? { x: spotMenu.at.x, y: spotMenu.at.y, w: 0, h: 0 } : null} rows={spotMenu?.pile != null ? ["openPile", "pointPlace"] : ["pointPlace"]} pointLabel={spotMenu ? pointAtPlaceRow(spotWords(spotMenu.place.spot, names, seat)) : undefined} frame={size} onRow={onPlaceRow} onClose={() => setSpotMenu(null)} />
    </View>
  );
}
