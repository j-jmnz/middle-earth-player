// The Achievements part of the Feats route (docs/design-system-feats.md, Achievements): a row for each booklet's list (the seal, the name, "As printed in the campaign booklet · 3 done", a chevron) and, for the
// list that is open, one parchment sheet in its place: the seal, the printed lines in their order with a check each, and the Campaign-only Achievements apart. A line the app decides shows its state and is not
// pressable; a line it cannot decide has a dashed box and is the control the player ticks by hand (docs/brief.md, Feats). The words and the model are in printed-words.ts.
import { useState } from "react";
import { Pressable, View } from "react-native";

import type { PrintedList } from "../../campaign/achievements/catalogue";
import { GameIcon } from "../../ui/game-icon";
import { parchmentSurface, rowSurface } from "../../ui/surfaces";
import { Text } from "../../ui/text";
import { withAlphaHex } from "../../ui/tokens";
import { useUiScale } from "../../ui/ui-scale";
import { useTableTokens } from "../../ui/use-table-tokens";
import { useTheme } from "../../ui/theme";
import { useWords } from "../../ui/words";
import { BodyText, Chevron } from "../kit/chrome";
import { usePalette } from "../kit/palette-hook";
import { FeatPicture } from "./picture";
import { isSearching, noAchievementMatch } from "./search";
import { ShareButton } from "./share/share-button";
import { doneLine, listLabel, rowLabel, textParts, type PrintedRow, type PrintedSheet } from "./printed-words";

type Props = {
  // The sheets to show (printed-words.ts), cut to the lines that match the search when there is one.
  sheets: readonly PrintedSheet[];
  // What the player typed: a list with a match stands open, and none says so.
  query: string;
  // The player ticked or unticked a line the app cannot decide.
  onTick: (id: string, on: boolean) => void;
  // The player taps Share on a done line (share-button.tsx).
  onShare: (row: PrintedRow, list: PrintedList) => void;
  // Whether a done line has what its card needs (the date it was done); a line that has not gets no Share.
  canShare: (id: string) => boolean;
};

const CHECK = 24;

/** The printed text of a line: the name in display type, then the text as one paragraph, each icon drawn in its place. */
function Paragraph({ row }: { row: PrintedRow }) {
  const s = useUiScale();
  const w = useWords();
  return (
    <Text className="text-body text-ink" style={{ lineHeight: 21 * s }}>
      <Text className="font-display text-ink" style={{ fontSize: 15 * s }}>
        {/[?!]$/.test(row.name) ? row.name : `${row.name}:`}
      </Text>
      {" "}
      {textParts(row.text, w).map((part, at) => (part.kind === "text" ? part.text : <GameIcon key={at} name={part.name} size={14 * s} tint="ink" label={part.word} />))}
    </Text>
  );
}

/** The box at a line's leading edge: a square with the item radius, an ink check when done; dashed for a line the player ticks. */
function Box({ done, byHand }: { done: boolean; byHand: boolean }) {
  const s = useUiScale();
  const palette = usePalette();
  return (
    <View importantForAccessibility="no-hide-descendants" style={{ width: CHECK * s, height: CHECK * s, borderRadius: 6 * s, borderWidth: 1.5, borderStyle: byHand ? "dashed" : "solid", borderColor: palette.ink, alignItems: "center", justifyContent: "center" }}>
      {done ? <Text className="text-ink" style={{ fontSize: 16 * s, lineHeight: 18 * s }}>{"✓"}</Text> : null}
    </View>
  );
}

function RowBody({ row }: { row: PrintedRow }) {
  const w = useWords();
  const s = useUiScale();
  return (
    <View className="flex-row items-start" style={{ gap: 10 * s }}>
      <Box done={row.done} byHand={row.byHand} />
      <View className="min-w-0 flex-1">
        <Paragraph row={row} />
        {row.done ? <Text className="text-label font-bold text-inkLabel">{w.dockDone}</Text> : null}
        {row.byHand ? <Text className="text-label text-inkLabel">{w.ftByHand}</Text> : null}
      </View>
    </View>
  );
}

/** One line of a sheet. A line to tick is the whole text as a control (44 pt at least); any other is not pressable. A done line's Share stands at the right of its Done line, beside the line's own control and not inside it, so a press on one never reaches the other. */
function Line({ row, first, canShare, onTick, onShare }: { row: PrintedRow; first: boolean; canShare: boolean; onTick: (id: string, on: boolean) => void; onShare: (row: PrintedRow) => void }) {
  const s = useUiScale();
  const w = useWords();
  const palette = usePalette();
  const frame = { flexDirection: "row" as const, alignItems: "flex-end" as const, borderTopWidth: first ? 0 : 1, borderTopColor: withAlphaHex(palette.inkLine, 0.25) };
  const target = { flex: 1, minWidth: 0, paddingVertical: 10 * s, minHeight: 44 * s };
  const body = !row.byHand ? (
    <View testID={`printed-${row.id}`} accessible accessibilityRole="checkbox" accessibilityState={{ checked: row.done, disabled: true }} accessibilityLabel={rowLabel(row, w)} style={target}>
      <RowBody row={row} />
    </View>
  ) : (
    <Pressable testID={`printed-${row.id}`} collapsable={false} accessibilityRole="checkbox" accessibilityState={{ checked: row.done }} accessibilityLabel={rowLabel(row, w)} onPress={() => onTick(row.id, !row.done)} style={target}>
      <RowBody row={row} />
    </Pressable>
  );
  return (
    <View style={frame}>
      {body}
      {row.done && canShare ? <ShareButton testID={`printed-share-${row.id}`} label={w.ftShareNamed({ name: row.name })} onPress={() => onShare(row)} /> : null}
    </View>
  );
}

function Lines({ rows, canShare, onTick, onShare }: { rows: readonly PrintedRow[]; canShare: (id: string) => boolean; onTick: (id: string, on: boolean) => void; onShare: (row: PrintedRow) => void }) {
  return (
    <View>
      {rows.map((row, at) => (
        <Line key={row.id} row={row} first={at === 0} canShare={canShare(row.id)} onTick={onTick} onShare={onShare} />
      ))}
    </View>
  );
}

/** The seal and the words at the head of a sheet. */
function SheetHead({ sheet }: { sheet: PrintedSheet }) {
  const w = useWords();
  const s = useUiScale();
  const light = useTheme() === "light";
  const { list } = sheet;
  return (
    <>
      <FeatPicture id={list.seal} tier="kindred" size={76} seated={light} />
      <View className="min-w-0 flex-1">
        <Text className="text-label text-inkLabel" style={{ textTransform: "uppercase", letterSpacing: 1 * s }}>
          {w.ftListEyebrow}
        </Text>
        <Text className="font-display text-ink" style={{ fontSize: 22 * s, lineHeight: 28 * s }}>
          {list.name}
        </Text>
        <Text className="text-label text-inkMuted">{doneLine(sheet.done, w)}</Text>
      </View>
    </>
  );
}

/** The parchment sheet of the open list. Its head is the control that closes it, except while a search holds it open (`onClose` is null). */
function Sheet({ sheet, onClose, onTick, onShare, canShare }: { sheet: PrintedSheet; onClose: (() => void) | null; onTick: (id: string, on: boolean) => void; onShare: (row: PrintedRow, list: PrintedList) => void; canShare: (id: string) => boolean }) {
  const w = useWords();
  const s = useUiScale();
  const t = useTableTokens();
  const palette = usePalette();
  const { list } = sheet;
  const share = (row: PrintedRow) => onShare(row, list);
  return (
    <View testID={`printed-sheet-${list.id}`} className="rounded-container" style={{ padding: 14 * s, ...parchmentSurface(t) }}>
      {onClose ? (
        <Pressable testID={`printed-close-${list.id}`} collapsable={false} accessibilityRole="button" accessibilityLabel={w.a11yCloseList({ label: listLabel(list, sheet.done, w) })} accessibilityState={{ expanded: true }} onPress={onClose} className="flex-row items-center" style={{ gap: 12 * s, minHeight: 44 * s }}>
          <SheetHead sheet={sheet} />
          <Chevron direction="down" color={palette.inkLabel} size={9} />
        </Pressable>
      ) : (
        <View accessible accessibilityRole="header" accessibilityLabel={listLabel(list, sheet.done, w)} className="flex-row items-center" style={{ gap: 12 * s, minHeight: 44 * s }}>
          <SheetHead sheet={sheet} />
        </View>
      )}
      <View className="mt-2">
        <Lines rows={sheet.rows} canShare={canShare} onTick={onTick} onShare={share} />
      </View>
      {sheet.campaignRows.length > 0 ? (
        <View testID={`printed-campaign-${list.id}`} className="mt-3">
          <Text accessibilityRole="header" className="text-label font-bold text-inkLabel" style={{ paddingBottom: 4 * s }}>
            {w.ftCampaignOnly}
          </Text>
          <Lines rows={sheet.campaignRows} canShare={canShare} onTick={onTick} onShare={share} />
        </View>
      ) : null}
    </View>
  );
}

/** A closed list: its seal, name, count and a chevron. */
function ListRow({ sheet, onOpen }: { sheet: PrintedSheet; onOpen: () => void }) {
  const w = useWords();
  const s = useUiScale();
  const t = useTableTokens();
  const palette = usePalette();
  const { list } = sheet;
  return (
    <Pressable testID={`printed-list-${list.id}`} collapsable={false} accessibilityRole="button" accessibilityLabel={listLabel(list, sheet.done, w)} accessibilityState={{ expanded: false }} onPress={onOpen}>
      {({ pressed }) => (
        <View className="flex-row items-center rounded-item" style={{ padding: 12 * s, gap: 12 * s, ...rowSurface(pressed, t) }}>
          <FeatPicture id={list.seal} tier="kindred" size={52} />
          <View className="min-w-0 flex-1">
            <Text className="font-display text-heading text-bone">{list.name}</Text>
            <Text className="text-label text-muted">{doneLine(sheet.done, w)}</Text>
          </View>
          <Chevron direction="right" color={palette.faint} size={8} />
        </View>
      )}
    </Pressable>
  );
}

export function PrintedLists({ sheets, query, onTick, onShare, canShare }: Props) {
  const w = useWords();
  const [open, setOpen] = useState<string | null>(null);
  const searching = isSearching(query);
  if (searching && sheets.length === 0) {
    return (
      <BodyText tone="muted" className="pt-3 text-center" testID="feats-lists-empty">
        {noAchievementMatch(query, w)}
      </BodyText>
    );
  }
  return (
    <View testID="feats-lists" className="pt-3" style={{ gap: 10 }}>
      {sheets.map((sheet) =>
        searching ? (
          <Sheet key={sheet.list.id} sheet={sheet} onClose={null} onTick={onTick} onShare={onShare} canShare={canShare} />
        ) : open === sheet.list.id ? (
          <Sheet key={sheet.list.id} sheet={sheet} onClose={() => setOpen(null)} onTick={onTick} onShare={onShare} canShare={canShare} />
        ) : (
          <ListRow key={sheet.list.id} sheet={sheet} onOpen={() => setOpen(sheet.list.id)} />
        ),
      )}
    </View>
  );
}
