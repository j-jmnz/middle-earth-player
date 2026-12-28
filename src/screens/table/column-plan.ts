// The command column's plan (docs/design-system-table.md, Command column): how far the top rows reach over the dock, the room the head has
// above it and whether the quest meter shows. Plain arithmetic over what the table view measured; use-table-layout.ts reads it.
import { HEAD_GAP, headPlan, headRoom, type HeadMode } from "../../play/readouts/command-head";
import { columnReach, coveredTop, type RowFeet } from "../../play/layout/column-reach";
import { footPadOf } from "../../play/choice/dock/fit";

export type ColumnPlanInput = {
  insets: { bottom: number };
  /** The UI scale. */
  s: number;
  columnHeight: number;
  dockHeight: number;
  /** The dock's height with its numbers row, whether or not the meter has taken that row (command-head.ts, dockWithNumbers), held through rounding (dock/steady.ts). */
  planDock: number;
  numbersRow: number;
  feet: RowFeet | null;
  /** The room a peek's pill keeps above the top rows (use-table-layout.ts). */
  peekRoom: number;
  /** The readout is the quest's, with numbers. */
  questNumbers: boolean;
  /** The quest meter is live in this phase. */
  scaleLive: boolean;
};

export type ColumnPlan = {
  footPad: number;
  reach: ReturnType<typeof columnReach>;
  room: number;
  bare: number;
  meterShown: boolean;
  /** The height of the numbers row the meter has taken from the dock, 0 while the dock draws it. */
  numbersTaken: number;
  /** What the head draws: the meter's mode in `room` while `meterShown`, else "hidden" (command-head-view.tsx). */
  headMode: HeadMode;
};

/**
 * The command column's plan: the reach of the top rows, the head's room and whether the meter shows. Pure, so a test reads it. The head and the
 * dock's readout read one answer (`meterShown`): the meter shows exactly when the dock leaves its numbers out (readout.ts, dockReadout).
 */
export function columnPlan(input: ColumnPlanInput): ColumnPlan {
  const { insets, s, columnHeight, dockHeight, planDock, numbersRow, feet, peekRoom, questNumbers, scaleLive } = input;
  // The head stands in the column's room above the dock (command-head.ts), the quest meter in the Quest phase only; while it shows, the dock keeps only the readout's result line.
  const footPad = footPadOf(insets.bottom, s);
  // The reach (the top rows wholly above the dock, which a crowded row may run on under, column-reach.ts) is planned without the head, against the dock with its
  // numbers row, the same height whether or not the meter has taken it; the head then gets only the room under the rows the reach covers (no flip between the two).
  const column = { height: columnHeight, foot: footPad, dock: planDock, margin: 8 * s, top: peekRoom };
  const reach = columnReach(column, feet);
  const covered = coveredTop(column, feet, reach);
  const room = headRoom(columnHeight, footPad, dockHeight, HEAD_GAP * s, covered);
  // The same room with no row counted: what the last move's line may stand in when the head has none (command-head.ts, movePlan).
  const bare = headRoom(columnHeight, footPad, dockHeight, HEAD_GAP * s, 0);
  const planRoom = headRoom(columnHeight, footPad, planDock, HEAD_GAP * s, covered);
  const headShown = columnHeight > 0 && dockHeight > 0 && headPlan(planRoom, s, scaleLive) !== "hidden";
  const meterShown = headShown && scaleLive;
  const headMode = meterShown ? headPlan(room, s) : "hidden";
  return { footPad, reach, room, bare, meterShown, numbersTaken: meterShown && questNumbers ? numbersRow : 0, headMode };
}
