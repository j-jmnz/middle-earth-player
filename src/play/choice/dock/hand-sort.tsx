// Sort hand (docs/design-system-table.md, Order the hand; user request, 2026-12-29): the dock's quiet pill, and the popover beside it that orders the player's own hand by type,
// cost or sphere, or puts it back as it was drawn. It sorts the hand once, when tapped: a card drawn later comes in at the right end. It sends no intent. The popover
// stands where the More popover does (dock/more.tsx), level with the dock's foot, and closes as that one does: a tap outside, Back, a new moment or a new pick.
import { useCallback, useRef, useState } from "react";
import { useStore } from "zustand";

import type { DockExtra } from "./buttons.tsx";
import { SORT_ID } from "./extras.ts";
import { MORE_GAP, MORE_WIDTH } from "./more.tsx";
import { HAND_SORTS, sortedHand, type HandSort } from "../../store/hand-order.ts";
import { shownSeat } from "../../store/selectors.ts";
import type { ReduceContext, TableStore } from "../../store/store.ts";
import { announce } from "../../../ui/announce.ts";
import { PopoverFrame, PopoverRow, type PressableRef } from "../../../ui/popover-frame.tsx";
import { useReaderMode } from "../../../ui/screen-reader.ts";
import { Text } from "../../../ui/text.tsx";
import { useUiScale } from "../../../ui/ui-scale.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { groupWord, useWords } from "../../../ui/words/index.ts";

export type HandSortState = { pill: DockExtra | null; open: boolean; show: () => void; close: () => void };

/**
 * The pill, and whether its popover is open. The pill is null when there is nothing to sort: fewer than two cards, a peek at the other seat, a spectator, a game that is over
 * or a sheet over the table (`busy`). `key` names the moment and the pick (`resetKey`): another one closes the popover.
 */
export function useHandSort(store: TableStore, busy: boolean, key: string): HandSortState {
  const w = useWords();
  const sorts = useStore(store, (state) => state.viewedSeat == null && !state.spectating && (state.game.seats[shownSeat(state.game, null, state.mySeat)]?.hand.length ?? 0) > 1);
  const [at, setAt] = useState<string | null>(null);
  const shown = sorts && !busy;
  if (at !== null && (at !== key || !shown)) setAt(null);
  const close = useCallback(() => setAt(null), []);
  const show = useCallback(() => setAt(key), [key]);
  return { pill: shown ? { label: w.dockSort, row: w.sortHand, accessibilityLabel: w.sortHand, testID: SORT_ID, onPress: show } : null, open: at !== null && at === key && shown, show, close };
}

// Orders the hand the player sees as theirs, as it stands when the row is tapped.
function sort(store: TableStore, ctx: ReduceContext, by: HandSort): void {
  const { game, mySeat, setHandOrder } = store.getState();
  const seat = shownSeat(game, null, mySeat);
  setHandOrder(
    seat,
    sortedHand(game.seats[seat]?.hand ?? [], by, (id) => ctx.cards.get(game.cards[id]?.code ?? "")),
  );
}

// `top`: the screen y it hangs from beside a dock that hangs from the top (dock/strip.ts); unset, it stands at the dock's foot (`footPad`). `owner`: whose hand it sorts, where both players' hands lie open.
export function HandSortPopover({ open, footPad, top, owner, store, ctx, commandWidth, insetRight, onClose }: { open: boolean; footPad: number; top?: number; owner?: string; store: TableStore; ctx: ReduceContext; commandWidth: number; insetRight: number; onClose: () => void }) {
  const w = useWords();
  const s = useUiScale();
  const t = useTableTokens();
  const reader = useReaderMode();
  const first = useRef<PressableRef>(null);
  return (
    <PopoverFrame
      open={open}
      place={{ right: insetRight + commandWidth + MORE_GAP * s, ...(top == null ? { bottom: Math.round(footPad) } : { top: Math.round(top) }) }}
      width={MORE_WIDTH * s}
      origin={top == null ? "100% 100%" : "100% 0%"}
      ids={{ layer: "hand-sort-layer", scrim: "hand-sort-scrim", popover: "hand-sort-popover" }}
      closeLabel={w.a11yCloseSortHand}
      focusRef={first}
      onClose={onClose}
    >
      {owner ? (
        <Text testID="hand-sort-owner" className="text-label" style={{ color: t.muted, paddingHorizontal: 10 * s, paddingTop: 8 * s }}>
          {owner}
        </Text>
      ) : null}
      {HAND_SORTS.map((by, index) => {
        const label = groupWord(w.sortHandBy, by);
        return (
          <PopoverRow
            key={by}
            item={{ testID: `hand-sort-${by}`, label, accessibilityLabel: `${owner ? `${owner}, ` : ""}${w.sortHand}: ${label}` }}
            rowRef={index === 0 ? first : undefined}
            onPress={() => {
              onClose();
              sort(store, ctx, by);
              announce(w.a11yHandSorted({ order: label }));
            }}
          />
        );
      })}
      {/* The other way to order the hand, said where the player looks for one. The list table has no drag. */}
      {reader ? null : (
        <Text testID="hand-sort-hint" className="text-label" style={{ color: t.muted, paddingHorizontal: 10 * s, paddingBottom: 8 * s }}>
          {w.sortHandHint}
        </Text>
      )}
    </PopoverFrame>
  );
}
