// The part of the table's choice hook that knows the other player of a two-handed game (use-table-choice.ts calls it; docs/design-system-table.md, The other player's window). A card of theirs
// that the window draws is on the table: a choice that reaches it opens no tray. The icon beside their dial turns gold, and the dock says where the card is while the window is closed.
import { useMemo } from "react";
import { useStore } from "zustand";

import { otherWindow } from "../../chrome/other-player/window-store.ts";
import { actingSeat, onTableFor } from "../../store/selectors.ts";
import { castOf, otherSeat, playerSeats, type SeatCast } from "./seats.ts";
import type { ReduceContext, ScenarioState, TableStore } from "../../store/store.ts";
import { useReaderMode } from "../../../ui/screen-reader.ts";
import type { Sheet } from "../sheet-types.ts";
import { hotCards, type OtherChoice } from "./other-choice.ts";

const NO_CAST: SeatCast = { enemies: [], characters: [] };

/** `drawn`: the cards the window draws. `tells`: the dock says where those cards are (the window is closed). */
export function useOtherChoice({ store, ctx, game, sheet }: { store: TableStore; ctx: ReduceContext; game: ScenarioState; sheet: Sheet }): { drawn: ReadonlySet<string>; other: OtherChoice | null; tells: boolean } {
  const mySeat = useStore(store, (state) => state.mySeat);
  const spectating = useStore(store, (state) => state.spectating);
  // A screen reader's choice is listed on paper, the other player's cards too, so the dock sends it to no window.
  const reader = useReaderMode();
  const open = useStore(otherWindow, (state) => state.open);
  const two = playerSeats(game, { mySeat, spectating }) != null;
  const seat = otherSeat(game, { mySeat, spectating });
  const cast = useMemo(() => (seat == null ? NO_CAST : castOf(game, ctx, seat)), [game, ctx, seat]);
  const drawn = useMemo(() => new Set([...cast.enemies, ...cast.characters]), [cast]);
  // A character of theirs that fights an enemy of the asked player is drawn beside it, on the asked player's own table.
  const hot = useMemo(() => hotCards(sheet, cast, onTableFor(game, actingSeat(game))), [sheet, cast, game]);
  const other = useMemo((): OtherChoice | null => (two ? { seat, cast, hot } : null), [two, seat, cast, hot]);
  return { drawn, other, tells: !open && !reader };
}
