// The part of the table's choice hook that knows the other player of a two-handed game (use-table-choice.ts calls it; docs/design-system-table.md, The other player's window). A card of theirs
// that the window draws is on the table: a choice that reaches it opens no tray. The icon beside their dial turns gold, and the dock says where the card is while the window is closed.
import { useMemo } from "react";
import { useStore } from "zustand";

import { otherWindow } from "../../chrome/other-player/window-store.ts";
import { actingSeat, onTableFor } from "../../store/selectors.ts";
import { bothSeats, castOf, otherSeat, playerSeats, type SeatCast } from "./seats.ts";
import type { ReduceContext, ScenarioState, TableStore } from "../../store/store.ts";
import { useReaderMode } from "../../../ui/screen-reader.ts";
import type { Sheet } from "../sheet-types.ts";
import { withZones } from "../zone-pick.ts";
import { hotCards, orInWindow, type OtherChoice } from "./other-choice.ts";

const NO_CAST: SeatCast = { enemies: [], characters: [] };

/**
 * `onTable`: whether an option is on the table for the open choice: a card drawn whole, in the window or on the table itself, or a zone. `folded` and `avatarAttached` as onTableFor reads them. `tells`: the dock says where the other player's
 * cards are (the window is closed). `both`: the table shows both players (docs/design-system-table.md, Both players), so every card of theirs is on it and there is no window.
 */
export function useOtherChoice({ store, ctx, game, sheet, folded, avatarAttached, both }: { store: TableStore; ctx: ReduceContext; game: ScenarioState; sheet: Sheet; folded: ReadonlySet<string>; avatarAttached?: (cardId: string) => boolean; both: boolean }): { onTable: (cardId: string) => boolean; other: OtherChoice | null; tells: boolean } {
  const mySeat = useStore(store, (state) => state.mySeat);
  const spectating = useStore(store, (state) => state.spectating);
  // A screen reader's choice is listed on paper, the other player's cards too, so the dock sends it to no window.
  const reader = useReaderMode();
  const open = useStore(otherWindow, (state) => state.open);
  const two = !both && playerSeats(game, { mySeat, spectating }) != null;
  const seat = both ? null : otherSeat(game, { mySeat, spectating });
  const cast = useMemo(() => (seat == null ? NO_CAST : castOf(game, ctx, seat)), [game, ctx, seat]);
  const onTable = useMemo(() => {
    const own = onTableFor(game, actingSeat(game), folded, avatarAttached);
    if (!both) return withZones(sheet, orInWindow(own, new Set([...cast.enemies, ...cast.characters])));
    const halves = (bothSeats(game, { mySeat, spectating }) ?? []).map((one) => onTableFor(game, one, folded, avatarAttached));
    return withZones(sheet, (id: string) => own(id) || halves.some((has) => has(id)));
  }, [sheet, game, folded, avatarAttached, both, cast, mySeat, spectating]);
  // A character of theirs that fights an enemy of the asked player is drawn beside it, on the asked player's own table.
  const hot = useMemo(() => hotCards(sheet, cast, onTableFor(game, actingSeat(game))), [sheet, cast, game]);
  const other = useMemo((): OtherChoice | null => (two ? { seat, cast, hot } : null), [two, seat, cast, hot]);
  return { onTable, other, tells: !open && !reader };
}
