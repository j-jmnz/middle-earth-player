// The dock beside the table, in reach of the right thumb: what the engine is asking (the moment, a sentence), the engine's
// numbers for it (willpower against threat, attack against defense), what the player has picked on the table, and the buttons that
// confirm it (docs/design-system-table.md). It has no panel: it stands on the command column's fade. A choice's options are rows in
// its own space, above the buttons (choice/tray.tsx). Picking happens on the table; nothing here is sent until a button is pressed
// (dock/buttons.tsx). The last move's line in the head above it says what the last intent did (readouts/last-move.tsx).
import { useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";

import { showsReason } from "./fit.ts";
import { PauseReasonLine } from "./pause-reason-line.tsx";
import { DockButtons, type DockExtra } from "./buttons.tsx";
import { lineCount } from "./armed-room.ts";
import { isDense, labelChars, PILL_PT, planWords, rowsRoom, smallPictures, TITLE_PX, trayRoom, wordsWindow } from "./budget.ts";
import { RowsRoom } from "./rows-room.ts";
import { dockLines } from "./lines.ts";
import { type DockStrip, stripGround, stripRoom, stripTitle } from "./strip.ts";
import { useSteady } from "./steady.ts";
import { useReaderMoment } from "./use-reader-moment.ts";
import { momentHint } from "../reader-moment.ts";
import { useReaderMode } from "../../../ui/screen-reader.ts";
import type { Readout } from "../../readouts/readout.ts";
import { Stats } from "../sheet-paper.tsx";
import type { Unavailable } from "../sheet-types.ts";
import type { Dock, DockButton } from "../table-choice.ts";
import { useFocusRing } from "../../../ui/focus-ring.ts";
import { CONTROL_RADIUS } from "../../../ui/radius.ts";
import { withAlphaHex } from "../../../ui/tokens.ts";
import { capLines, touch, touchSlop, useUiScale } from "../../../ui/ui-scale.ts";
import { useSmallTable } from "../../../ui/use-size-class.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { Text } from "../../../ui/text.tsx";
import { useWords } from "../../../ui/words/index.ts";

/** The engine's numbers for the moment, large, and what they come to: inline in the dock, on no band. */
// `oneLine`: the result is one line (the choice rows are open in the dock on a short phone); its words stay in the label.
function ReadoutView({ readout, tight = false, oneLine = false, onNumbers }: { readout: Readout; tight?: boolean; oneLine?: boolean; onNumbers?: (height: number) => void }) {
  // The result keeps its three lines at the phone's default text size and larger text grows it (the pinned block is measured, room.block and
  // fit.ts); a dense dock with the rows open keeps it one line at every size, a fixed slot: a cut result is whole behind the "i".
  const { fontScale } = useWindowDimensions();
  // A small phone's column is narrower, so the same words take a line more.
  const lines = useSmallTable() ? 4 : 3;
  return (
    <View testID={`readout-${readout.kind}`} className="px-2">
      {readout.stats.length > 0 ? (
        <View className="flex-row items-center justify-center gap-2" onLayout={(event) => onNumbers?.(Math.round(event.nativeEvent.layout.height))}>
          {readout.stats.map((stat, index) => (
            <View key={stat.word} className="flex-row items-center gap-2">
              {index > 0 ? <Text className="text-label text-faint">{readout.join ?? "against"}</Text> : null}
              <Stats stats={[stat]} surface="night" size="title" />
            </View>
          ))}
        </View>
      ) : null}
      {readout.result ? (
        <Text testID="readout-result" numberOfLines={oneLine ? 1 : capLines(lines, fontScale)} accessibilityLabel={readout.result} className={`${tight ? "" : "mt-0.5"} text-center text-label text-muted`}>
          {readout.result}
        </Text>
      ) : null}
    </View>
  );
}

// The dock's padding (dock/budget.ts counts it): above the words, under the buttons, and both on a short phone.
const TOP_PAD = 10;
const FOOT_PAD = 8;
const DENSE_PAD = 4;
// The "i" button: a 26 pt round, with a 44 pt target.
const PILL = 26;

// The tone of a line of words under the title: the guide and the note muted, under the bone title; what the rules refuse faint.
export const lineTone = (kind: "guide" | "note" | "unavailable") => (kind === "unavailable" ? "text-faint" : "text-muted");

export function TableDock({
  step,
  lead = "",
  title,
  onTitle,
  note,
  picked,
  unavailable = [],
  readout,
  refusal,
  dock,
  onButton,
  onArm,
  extras = [],
  more = [],
  aidsFolded = false,
  onMore,
  onLines,
  resetKey,
  momentKey = "",
  stay = false,
  guide = null,
  trayOpen = false,
  hidden = false,
  count = "",
  tray = null,
  head = null,
  above = null,
  onTop,
  onHeight,
  onNumbers,
  numbersTaken,
  lineCap,
  strip = null,
}: {
  // The step in words ("Combat", "Pauses on, Combat"): not drawn, the rail names the phase; a screen reader hears it before the title.
  step: string;
  // What leads the title: the seat that is asked in two-handed play ("Player 1 · "), or "". A Response's or an Action's timing ends the
  // title ("Pathless Country · Response"): the step overline is not drawn, so this is how the player knows a chance to respond from a plain question.
  lead?: string;
  title: string;
  // The title names the card the moment is about (a look's card, a Response's source): a tap on it opens that card in the preview, as Read does.
  onTitle?: () => void;
  note: string | null;
  // The lines the folded line may take: one on a dense dock and two on a taller one, unless the moment asks for more (the outcome sheet's reason wraps to three).
  lineCap?: number;
  // The cards picked so far, in words ("Frodo Baggins, Sam Gamgee"), or an ability's printed line, or null: heard in the
  // primary's hint; no line shows it.
  picked: string | null;
  unavailable?: readonly Unavailable[];
  readout: Readout | null;
  refusal: string | null;
  dock: Dock;
  onButton: (button: DockButton) => void;
  // An online table hears the armed button (dock/use-arm-report.ts).
  onArm?: (button: DockButton | null) => void;
  extras?: readonly DockExtra[];
  // The quiet pills folded behind the More pill, and what it does (dock/extras.ts, dockPills; dock/more.tsx).
  more?: readonly DockExtra[];
  // Every reading aid is behind More at this text size (dock/extras.ts, foldAids); More then sits on the answers' row.
  aidsFolded?: boolean;
  onMore?: (foot: number) => void;
  // The "i" pill opens the full title and every line in a popover (dock/more.tsx); it reports the screen y of the pill's top.
  onLines?: (top: number) => void;
  // Changes with the moment and the pick: an armed button goes back to unarmed.
  resetKey: string;
  // The open sheet's key, and whether a screen reader's focus stays where it is when it changes (use-reader-moment.ts): both are for the reader only.
  momentKey?: string;
  stay?: boolean;
  // The first-game guide's line for the moment (reference.ts); it is turned off in the table settings.
  guide?: string | null;
  // The choice's options are open in the dock (`tray`, choice/tray.tsx): the title asks the question and the folded line waits behind
  // the "i", so the rows get the room; on a short phone the readout is one line (its words stay in the accessibility label).
  trayOpen?: boolean;
  // The choice's count ("Defend · pick 1 of 6"): not drawn, a screen reader hears it with the title while the rows are open ("Defend, pick 1 of 6").
  count?: string;
  // The choice's rows, drawn between the words and the buttons.
  tray?: ReactNode;
  // The command column's head (readouts/command-head-view.tsx), laid out in the room above the dock content. The same layout pass that
  // grows the dock moves the head's foot, so the head never draws over the dock while the dock's measured height catches up.
  head?: ReactNode;
  // A transient line at the head of the dock's words (the online chat's preview of a new line): drawn in the dock's own layout, so it never lies over a pile or the readout.
  above?: ReactNode;
  // The screen y of the top of the dock's content: the choice tray's outside-tap layer over the column stops there.
  onTop?: (top: number) => void;
  // The quest advance screen holds a question over the table (quest-advance-view.tsx): it asks the same choice, so the dock stays laid out but is not drawn, heard or touched.
  hidden?: boolean;
  // The dock at the right end of the shared row of the table that shows both players (dock/strip.ts), and not in the command column: it hangs from the top, with the last move's line (`head`) under it.
  strip?: DockStrip | null;
  // The dock's own height (the content stack, padding included): the column's head fills the room above it.
  // `hasNumbers`: whether the readout's numbers row is in it.
  onHeight?: (height: number, hasNumbers: boolean) => void;
  // The height of the readout's numbers row while it shows: the head plans against the dock with it, whether or not the quest meter has taken it over (command-head.ts, dockWithNumbers).
  onNumbers?: (height: number) => void;
  // The height of the numbers row the quest meter has taken from the readout, 0 while the dock draws it: the words and the rows are budgeted as if it stood here (column-plan.ts, numbersTaken).
  numbersTaken: number;
}) {
  const t = useTableTokens();
  const w = useWords();
  // The "i" button's focus ring (ui/focus-ring.ts), on the 26 pt round inside its 44 pt target.
  const pillRing = useFocusRing();
  // The UI scale (ui-scale.ts): the dock's padding and budget are Medium's sizes times it.
  const s = useUiScale();
  const root = useRef<ComponentRef<typeof View>>(null);
  const pillRef = useRef<ComponentRef<typeof View>>(null);
  const titleRef = useRef<ComponentRef<typeof View>>(null);
  useReaderMoment(titleRef, { momentKey, title: lead + title, note, stay });
  // A reader hears the moment's note after the title, as its hint (use-reader-moment.ts).
  const readerHint = useReaderMode() ? momentHint(note) : undefined;
  // `block` is the pinned block with its numbers row, counted back while the quest meter has it: the words and the rows get the same lines either way, so the dock
  // never grows into the room the row left, where it would turn the meter off, take the row back and shrink again on every frame.
  const [room, setRoom] = useState({ column: 0, block: 0, text: 198, own: 0 });
  const block = useSteady(room.block);
  const measure = () => root.current?.measureInWindow((_x, y) => onTop?.(Math.round(y)));
  // The folded line is one line on a short phone (under DENSE_BELOW tall, as the choice rows) and two on a taller one.
  const { height: screenHeight, fontScale } = useWindowDimensions();
  const dense = strip != null || isDense(screenHeight, s);
  // The height the words, the rows and the buttons share.
  const columnRoom = strip ? stripRoom(strip, trayOpen) : room.column;
  const cap = lineCap ?? (dense ? 1 : 2);
  const smallTable = useSmallTable();
  const lines = dockLines({ guide, note, unavailable, chars: cap * labelChars(room.text - PILL_PT * s, s, fontScale) }, w);
  // The words' window (budget in dock/budget.ts): the title keeps the lines that fit above the folded line and the buttons (and, with the
  // choice open, above one row), and the rest of it waits behind the "i", which sits on the title row when the room cannot hold a
  // folded line. With the choice open the folded line waits behind the "i" too.
  const space = columnRoom > 0 ? wordsWindow({ room: columnRoom, block: block + (trayOpen ? trayRoom(smallPictures(screenHeight, s), fontScale) * s : 0), dense }, s) : Infinity;
  // The readout's result (one line while the rows are open) and the refusal (three lines) are fixed slots on a dense dock; a cut one is whole behind the "i".
  const chars = labelChars(room.text, s, fontScale);
  const cutWords = (dense && trayOpen && readout?.result != null && lineCount(readout.result, chars) > 1) || (dense && refusal != null && lineCount(refusal, chars) > 3);
  // The lines the folded line takes: its words at the width of a label line, at most the cap.
  const lineRows = lines.first ? Math.min(cap, lineCount(lines.first.text, labelChars(room.text - PILL_PT * s, s, fontScale))) : 1;
  const plan = planWords({ space, dense, clamp: trayOpen, title: lead + title, textWidth: room.text, hasLine: !trayOpen && lines.first != null, foldable: lines.foldable || (trayOpen && lines.first != null) || cutWords, text: fontScale, lineRows }, s);
  // At the end of the shared row a title that would be cut takes a smaller size (dock/strip.ts).
  const titleFit = strip && plan.cut ? stripTitle(space, s, fontScale) : { size: "text-heading", lines: plan.titleLines };
  // On a small phone the round is as tall as the title's line, so it does not push the numbers down or lose its foot under them.
  const pillSize = (smallTable ? TITLE_PX : PILL) * s;
  const pill = plan.pill ? (
    // The "i" button (`dock-more`) opens the full title and every line; the More pill (`dock-more-actions`) folds the reading aids.
    // 26 pt round with a 44 pt target that stays clear of the line's words (6 pt gap) and inside the dock's padding.
    <Pressable
      {...pillRing.props}
      ref={pillRef}
      testID="dock-more"
      collapsable={false}
      accessibilityRole="button"
      accessibilityLabel={w.a11yMoreMoment}
      hitSlop={{ top: touchSlop(s, pillSize), bottom: touchSlop(s, pillSize), left: 6 * s, right: Math.max(12 * s, touch(s, 44) - pillSize - 6 * s) }}
      onPress={() => pillRef.current?.measureInWindow((_x, y) => onLines?.(Math.round(y)))}
    >
      <View className="items-center justify-center" style={{ width: pillSize, height: pillSize, borderRadius: CONTROL_RADIUS, backgroundColor: withAlphaHex(t.bone, 0.1), ...pillRing.style }}>
        <Text className="text-label font-semibold" style={{ color: t.bone }}>
          i
        </Text>
      </View>
    </Pressable>
  ) : null;
  const readoutLine = dense && trayOpen;
  // A title that opens its card is underlined faintly, so the name reads as a link to the card.
  const titleStyle = onTitle ? { flexShrink: 0, textDecorationLine: "underline" as const, textDecorationColor: withAlphaHex(t.bone, 0.35) } : { flexShrink: 0 };
  return (
    <View
      pointerEvents="box-none"
      style={strip ? { maxHeight: strip.most, ...stripGround(strip, room.own, trayOpen, s, t) } : { flex: 1, minHeight: 0, justifyContent: "flex-end" }}
      onLayout={(event) => setRoom((now) => ({ ...now, column: Math.round(event.nativeEvent.layout.height) }))}
    >
      {strip ? null : head}
      {/* No panel: the dock stands on the command column's fade (table/view.tsx). The words, the choice's rows (when it is open) and the
          numbers and buttons are stacked from the foot of the column up. The column's empty top above them passes taps to the canvas. */}
      <View
        ref={root}
        collapsable={false}
        testID="dock"
        pointerEvents={hidden ? "none" : "auto"}
        importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}
        accessibilityElementsHidden={hidden === true}
        className="px-3"
        onLayout={(event) => {
          measure();
          const own = Math.round(event.nativeEvent.layout.height);
          if (strip) setRoom((now) => (now.own === own ? now : { ...now, own }));
          onHeight?.(own, (readout?.stats.length ?? 0) > 0);
        }}
        style={{
          paddingTop: (dense ? DENSE_PAD : TOP_PAD) * s,
          paddingBottom: (dense ? DENSE_PAD : FOOT_PAD) * s,
          flexShrink: 1,
          opacity: hidden ? 0 : 1,
        }}
      >
        {/* The words above the numbers are budgeted to fit (planWords); the guard scrolls only on a taller screen's long lines. The
            readout, the armed line and every button are pinned to the dock's foot and never scroll away. */}
        {above}
        <ScrollView style={{ flexGrow: 0, flexShrink: trayOpen ? 0 : 1, minHeight: 0 }} showsVerticalScrollIndicator={false} nestedScrollEnabled>
          <View onLayout={(event) => setRoom((now) => ({ ...now, text: Math.round(event.nativeEvent.layout.width) }))} style={{ paddingBottom: (dense ? 2 : 8) * s }}>
            <View className="flex-row items-start gap-1.5">
              {/* A budgeted slot (planWords): the title keeps the lines the room holds at the phone's text size; a cut title is whole behind the "i". */}
              <Text ref={titleRef} testID="sheet-title" accessibilityRole="header" accessibilityLabel={[step, title, trayOpen ? count.replaceAll(" · ", ", ") : ""].filter(Boolean).join(". ")} accessibilityHint={readerHint} numberOfLines={titleFit.lines} className={`flex-1 font-display text-bone ${titleFit.size}`} style={titleStyle} onPress={onTitle} suppressHighlighting>
                {lead + title}
              </Text>
              {plan.pillOnTitle ? pill : null}
            </View>
            {plan.showLine && lines.first ? (
              <View className="mt-0.5 flex-row items-start gap-1.5">
                {/* A budgeted slot (dockLines, labelChars at the font scale): one line shows on a dense dock, two on a taller one; the rest is behind the "i". A screen reader hears every line from it. */}
                <Text testID={lines.first.testID} numberOfLines={cap} accessibilityLabel={lines.spoken} className={`flex-1 text-label ${lineTone(lines.first.kind)}`}>
                  {lines.first.text}
                </Text>
                {plan.pillOnTitle ? null : pill}
              </View>
            ) : null}
          </View>
        </ScrollView>
        <RowsRoom value={dense && trayOpen && columnRoom > 0 ? rowsRoom({ column: columnRoom, block, titleLines: plan.titleLines, dense, text: fontScale }, s) : 0}>{tray}</RowsRoom>
        <View
          collapsable={false}
          onLayout={(event) => setRoom((now) => ({ ...now, block: Math.round(event.nativeEvent.layout.height) + numbersTaken }))}
          className={dense ? "gap-0.5" : "gap-1"}
          style={{ flexShrink: 0, paddingTop: trayOpen ? (dense ? 2 : 4) * s : 0 }}
        >
          {readout ? <ReadoutView readout={readout} tight={dense} oneLine={readoutLine} onNumbers={onNumbers} /> : null}
          {refusal ? (
            <Text testID="sheet-refusal" numberOfLines={dense ? 3 : capLines(3, fontScale)} className="text-center text-label text-danger">
              {refusal}
            </Text>
          ) : null}
          {dock.reason && showsReason(dense, s, fontScale) ? <PauseReasonLine reason={dock.reason} onButton={onButton} /> : null}
          <DockButtons key={resetKey} dock={dock} extras={extras} more={more} aidsFolded={aidsFolded} onMore={onMore} picked={picked} dense={dense} chars={chars} onButton={onButton} onArm={onArm} />
        </View>
      </View>
      {strip && strip.move > 0 && !trayOpen ? <View pointerEvents="box-none" style={{ height: strip.move }}>{head}</View> : null}
    </View>
  );
}
