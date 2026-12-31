// The table's layout plan: the room the command column gives the quest meter, how far the top rows reach over the dock, the screen the
// combat spotlight fills and the bar's bottom edge. Plain arithmetic over what the view measured; the view lays the pieces out from it.
import { useMemo } from "react";

import { PEEK_ROOM, PEEK_TOP } from "../../play/readouts/peek-banner";
import type { HeadMode } from "../../play/readouts/command-head";
import type { columnReach, RowFeet } from "../../play/layout/column-reach";
import { columnPlan } from "./column-plan";
import { barTopOf } from "../../play/chrome/top-bar-layout";
import type { StageArea } from "../../play/spotlight/stage";
import { commandWidth as commandWidthOf } from "./command";
import { TOP_BAR } from "./top-bar";

type Insets = { top: number; right: number; bottom: number; left: number };

export type TableLayoutInput = {
  screen: { width: number; height: number; small?: boolean };
  insets: Insets;
  /** The UI scale. */
  s: number;
  /** The canvas wrapper's left edge in the row, once measured. */
  canvasX: number;
  columnHeight: number;
  dockHeight: number;
  /** The dock's height with its numbers row (column-plan.ts). */
  planDock: number;
  numbersRow: number;
  feet: RowFeet | null;
  /** A peek is showing its words while the table has split into separate staging areas. */
  peekWords: boolean;
  separate: boolean;
  /** The readout is the quest's, with numbers. */
  questNumbers: boolean;
  /** The quest meter is live in this phase. */
  scaleLive: boolean;
  /** The dock's width at the table that shows both players (src/play/layout/halves.ts, halvesDock): it stands over the shared row, and no row of cards runs on under it. Null on one player's table. */
  dock?: number | null;
  /** The band above the top bar for an online table's banner, in points (0 for none): the bar and everything under it move down by it. */
  bannerRoom?: number;
};

export type TableLayout = {
  commandWidth: number;
  footPad: number;
  peekRoom: number;
  reach: ReturnType<typeof columnReach>;
  room: number;
  bare: number;
  meterShown: boolean;
  numbersTaken: number;
  /** What the head draws: the meter's mode in `room` while `meterShown`, else "hidden" (command-head-view.tsx). */
  headMode: HeadMode;
  barTop: number;
  barBottom: number;
  stageArea: StageArea;
  narrow: boolean;
  columnClear: number;
};

export function useTableLayout(input: TableLayoutInput): TableLayout {
  const { screen, insets, s, canvasX } = input;
  const both = input.dock != null;
  const feet = both ? null : input.feet;
  const commandWidth = input.dock ?? commandWidthOf(screen.width, s, screen.small);
  // Once stage 2B has split the table a peek shows the other seat's staging row, which the pill would cover: the canvas leaves the pill its room above the row.
  const peekRoom = input.peekWords && input.separate ? (PEEK_ROOM - PEEK_TOP) * s : 0;
  const { footPad, reach, room, bare, meterShown, numbersTaken, headMode } = columnPlan({ ...input, feet, scaleLive: input.scaleLive && !both, peekRoom });
  // The screen the combat spotlight fills: its size, where the canvas's corner is on it (under the top bar, after the left inset) and the safe insets (spotlight/stage.ts).
  // The bar's top: under the top inset, and never at the screen's very edge (BAR_TOP).
  const barTop = barTopOf(insets.top + (input.bannerRoom ?? 0), s);
  const barBottom = barTop + TOP_BAR * s;
  const stageArea = useMemo<StageArea>(
    () => ({ width: screen.width, height: screen.height, origin: { x: insets.left + canvasX, y: barBottom }, safe: { top: insets.top, right: insets.right, bottom: insets.bottom, left: insets.left } }),
    [screen.width, screen.height, insets.left, insets.top, insets.right, insets.bottom, canvasX, barBottom],
  );
  const narrow = (screen.width - insets.left - insets.right) / s < 760;
  // A tap on a covered row reaches the canvas, which folds the tray or picks, so the tray's outside layer over the column starts under it.
  const columnClear = reach === 0 || !feet ? 0 : peekRoom + (reach === 2 ? feet.engaged : feet.staging);
  return { commandWidth, footPad, peekRoom, reach, room, bare, meterShown, numbersTaken, headMode, barTop, barBottom, stageArea, narrow, columnClear };
}
