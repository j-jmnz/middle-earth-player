// The grid a dial's panel draws above its lists (docs/design-system-table.md, The Glittering Caves' table pieces): the Caves Map as 4 columns by 3 rows of tiles on paper. A tile shows the cave's name, a bar on each border that shows a path (heavy when
// it connects to the next cave, thin when it leads nowhere), and its marks: player tokens, Helm's token, progress, a searched cave, a clue, Twisting Paths and the Horn. A tap on a tile shows the card large; the grid sends nothing (a move is picked in
// the choice tray). Every tile is one control of at least 44 pt, heard as its `words`.
import { Pressable, View } from "react-native";

import type { DialGrid, GridCell, GridEdges, GridMark } from "../readouts/dials.ts";
import { touch, useUiScale } from "../../ui/ui-scale.ts";
import { useTableTokens } from "../../ui/use-table-tokens.ts";
import { withAlphaHex, type TableTokens } from "../../ui/tokens.ts";
import { Text } from "../../ui/text.tsx";

const GAP = 6;
const BAR = { long: 16, heavy: 4, thin: 2 };

export function DialGridView({ grid, onRead }: { grid: DialGrid; onRead: (cardId: string) => void }) {
  const s = useUiScale();
  const rows = Math.ceil(grid.cells.length / grid.cols);
  return (
    <View testID="dial-grid" style={{ gap: GAP * s }}>
      {Array.from({ length: rows }, (_, row) => (
        <View key={row} style={{ flexDirection: "row", gap: GAP * s }}>
          {grid.cells.slice(row * grid.cols, (row + 1) * grid.cols).map((cell, col) => (
            <Tile key={cell.id} cell={cell} row={row} col={col} onRead={onRead} />
          ))}
        </View>
      ))}
      <View style={{ marginTop: 2 * s }}>
        {grid.legend.map((line) => (
          <Text key={line} className="text-label text-inkMuted">
            {line}
          </Text>
        ))}
      </View>
    </View>
  );
}

// The bar on one border: absent, thin or heavy, centered on the border and reaching half a gap outward so two connected tiles' bars meet.
function Bar({ side, state, t, s }: { side: keyof GridEdges; state: 0 | 1 | 2; t: TableTokens; s: number }) {
  if (state === 0) return null;
  const thick = (state === 2 ? BAR.heavy : BAR.thin) * s;
  const long = BAR.long * s;
  const out = -(GAP / 2) * s;
  const reach = state === 2 ? GAP * s : 0;
  const horizontal = side === "N" || side === "S";
  const style = horizontal
    ? { width: long, height: thick + reach, left: "50%" as const, marginLeft: -long / 2, top: side === "N" ? (state === 2 ? out : 0) : undefined, bottom: side === "S" ? (state === 2 ? out : 0) : undefined }
    : { height: long, width: thick + reach, top: "50%" as const, marginTop: -long / 2, left: side === "W" ? (state === 2 ? out : 0) : undefined, right: side === "E" ? (state === 2 ? out : 0) : undefined };
  return <View pointerEvents="none" style={{ position: "absolute", borderRadius: 1 * s, backgroundColor: state === 2 ? t.ink : t.inkLabel, ...style }} />;
}

function Mark({ mark, t, s }: { mark: GridMark; t: TableTokens; s: number }) {
  if (mark.kind === "token") {
    const size = 18 * s;
    return (
      <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", backgroundColor: mark.hollow ? "transparent" : t.accentDeep, borderWidth: 2, borderColor: t.accentDeep }}>
        <Text className={`font-display text-label ${mark.hollow ? "text-ink" : "text-onAccent"}`}>{mark.text}</Text>
      </View>
    );
  }
  if (mark.kind === "helm") {
    return (
      <View style={{ paddingHorizontal: 4 * s, height: 18 * s, borderRadius: 3 * s, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: t.ink }}>
        <Text className="font-display text-label text-ink">{mark.text}</Text>
      </View>
    );
  }
  return <Text className={`text-label ${mark.kind === "searched" ? "font-display text-ink" : "text-inkMuted"}`}>{mark.text}</Text>;
}

// One tile: at least a thumb in both directions. A searched cave is dimmed and ruled with a cross; its name stays readable.
function Tile({ cell, row, col, onRead }: { cell: GridCell; row: number; col: number; onRead: (cardId: string) => void }) {
  const t = useTableTokens();
  const s = useUiScale();
  return (
    <Pressable
      testID={`caves-map-cell-${row + 1}-${col + 1}`}
      accessibilityRole="button"
      accessibilityLabel={cell.words}
      accessibilityHint="Shows the card"
      onPress={() => onRead(cell.id)}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: touch(s, 60),
        minWidth: touch(s, 44),
        borderRadius: 4 * s,
        paddingHorizontal: 6 * s,
        paddingVertical: 4 * s,
        justifyContent: "space-between",
        backgroundColor: pressed ? withAlphaHex(t.ink, 0.2) : withAlphaHex(t.ink, cell.searched ? 0.14 : 0.04),
        borderWidth: 1,
        borderColor: t.inkLine,
        borderStyle: cell.searched ? "dashed" : "solid",
      })}
    >
      <Text numberOfLines={2} className="text-center text-label text-ink">
        {cell.name}
      </Text>
      <View className="flex-row flex-wrap items-center justify-center" style={{ gap: 3 * s, minHeight: 18 * s }}>
        {cell.marks.map((mark) => (
          <Mark key={`${mark.kind}${mark.text}`} mark={mark} t={t} s={s} />
        ))}
      </View>
      {(["N", "E", "S", "W"] as const).map((side) => (
        <Bar key={side} side={side} state={cell.edges[side]} t={t} s={s} />
      ))}
    </Pressable>
  );
}
