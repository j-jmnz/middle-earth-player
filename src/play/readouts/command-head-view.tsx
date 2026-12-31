// The command column's head (docs/design-system-table.md, Command column): the last move's line (Last move) and, in the Quest phase only, the quest
// meter under it, standing above the dock in the room the dock leaves free. The dock lays it out in that room (table-dock.tsx, `head`), from the
// column's top to the dock's top, its content at the foot so the meter sits just above the dock; it never pushes the dock (it grows into free room
// only) and clips what does not fit, so a plan made from the dock's last measured height never draws over the dock while that height catches up.
// command-head.ts says what it draws in that room. A tap on the meter lists the cards that make up its threat (`onMeter`); a tap on the line
// opens the Log (`onMove`).
import { useWindowDimensions, View } from "react-native";

import { HEAD_GAP, METER_MOST, MOVE_GAP, MOVE_STRIP_GAP, movePlan, moveRoom, type HeadMode, type MovePlan } from "./command-head.ts";
import { LastMove } from "./last-move.tsx";
import { QuestMeterView } from "./quest-meter-view.tsx";
import type { QuestScale } from "./quest-scale.ts";
import type { Moment } from "../store/outcome.ts";
import { useUiScale } from "../../ui/ui-scale.ts";

const HIDDEN: MovePlan = { mode: "hidden", inside: false };

// `mode`: the meter's mode from the column's plan (use-table-layout.ts, columnPlan), "hidden" unless the dock leaves its numbers out, so the meter
// and the dock's numbers row never show at once.
export function CommandHead({ scale, mode, room, bare, move, moveKey, onMeter, onMove }: { scale: QuestScale; mode: HeadMode; room: number; bare: number; move: Moment | null; moveKey: string; onMeter?: () => void; onMove: () => void }) {
  const s = useUiScale();
  // The line's words follow the phone's text size, so its planned height does too.
  const text = useWindowDimensions().fontScale;
  const line = move ? movePlan(room, bare, mode, s, text) : HIDDEN;
  if (mode === "hidden" && line.mode === "hidden") return null;
  const meterRoom = room - moveRoom(line, s, text);
  return (
    // `-mx-2` undoes the command column's `px-2`, so the head spans the column's whole width as the dock's fade does.
    <View testID="command-head" pointerEvents="box-none" className="-mx-2 justify-end" style={{ flex: 1, minHeight: 0, overflow: "hidden", marginBottom: HEAD_GAP * s, paddingHorizontal: 12 * s, paddingTop: 2 * s }}>
      {move && line.mode !== "hidden" ? (
        <View style={{ marginBottom: (line.mode === "strip" ? MOVE_STRIP_GAP : MOVE_GAP) * s }}>
          <LastMove key={moveKey} moment={move} mode={line.mode} onPress={onMove} />
        </View>
      ) : null}
      {mode === "hidden" ? null : <QuestMeterView scale={scale} compact={mode === "compact" || line.compact === true} height={Math.min(METER_MOST * s, meterRoom)} onPress={onMeter} />}
    </View>
  );
}
