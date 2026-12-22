// The grid a dial's panel draws above its lists (docs/design-system-table.md, The Glittering Caves' table pieces, and The Nine are Abroad's map grid): the Caves Map as 4 columns by 3 rows of tiles on paper, and The Nine are Abroad's Middle-earth map, a grid with gap cells. A tile shows the cave's name, a bridge across the gap where two caves connect and a notch
// where a path leads nowhere, and its marks: player tokens, Helm's token with his side, progress, a searched cave, a clue, Twisting Paths and the Horn. Marks on paper wear ink and paper in both themes, never the accent. While a question offers caves
// (`pick`), the offered tiles are outlined and a tap picks one; otherwise a tap shows the card large. Every tile is one control of at least 44 pt, heard as its `words`.
import { Pressable, useWindowDimensions, View } from "react-native";

import type { DialGrid, GridCell, GridEdges, GridMark } from "../readouts/dials.ts";
import { longPressA11y, mergeA11yActions } from "../../ui/long-press-action.ts";
import { touch, useUiScale } from "../../ui/ui-scale.ts";
import { useTableTokens } from "../../ui/use-table-tokens.ts";
import { withAlphaHex, type TableTokens } from "../../ui/tokens.ts";
import { GameIcon } from "../../ui/game-icon.tsx";
import { Text } from "../../ui/text.tsx";
import { useWords } from "../../ui/words/index.ts";

const GAP = 12;
// A grid taller than the Caves' three rows (the Middle-earth Map has four) on a window this short or shorter draws tighter tiles so the whole grid shows: a smaller gap and the 44 pt touch floor as the tile's height.
const SHORT_WINDOW = 480;
const CAVES_ROWS = 3;
const TIGHT_GAP = 6;
// A bridge (a connection) is as wide as `long` and reaches `GAP / 2` out of its tile and `BRIDGE_IN` into it, so the two bridges of connected tiles meet across the gap; a notch (a path to nowhere) is `NOTCH` deep, hollow.
const BAR = { long: 22, bridgeIn: 5, notch: 6, notchLong: 16 };

/** What the grid does with a tap while a question offers caves: the cells it may pick (outlined), those picked now (filled), and the pick itself. `line` tells the player what to tap; `hint(id)` is what a screen reader hears of one tile. */
export type GridPick = { offered: ReadonlySet<string>; picked: ReadonlySet<string>; line: string; hint: (cellId: string) => string; onPick: (cellId: string) => void };

// The box every cell shares, a gap included: a tile's padding and border add to its flex basis, so an empty cell wears them too and the columns line up.
const TILE_BOX = (s: number) => ({ flex: 1, minWidth: touch(s, 44), paddingHorizontal: 6 * s, borderWidth: 1, borderColor: "transparent" }) as const;

export function DialGridView({ grid, onRead, pick, legend }: { grid: DialGrid; onRead: (cardId: string) => void; pick?: GridPick | null; legend?: boolean }) {
  const s = useUiScale();
  const rows = Math.ceil(grid.cells.length / grid.cols);
  const height = useWindowDimensions().height;
  const tight = rows > CAVES_ROWS && height < SHORT_WINDOW;
  const gap = (tight ? TIGHT_GAP : GAP) * s;
  return (
    <View testID="dial-grid" style={{ gap }}>
      {pick ? (
        <Text testID="dial-grid-pick-line" className="text-label font-semibold text-ink">
          {pick.line}
        </Text>
      ) : null}
      {Array.from({ length: rows }, (_, row) => (
        <View key={row} style={{ flexDirection: "row", gap }}>
          {grid.cells.slice(row * grid.cols, (row + 1) * grid.cols).map((cell, col) => (
            cell.gap ? <View key={cell.id} style={TILE_BOX(s)} /> : <Tile key={cell.id} cell={cell} row={row} col={col} onRead={onRead} pick={pick ?? null} testPrefix={grid.cellId ?? "caves-map-cell"} tight={tight} />
          ))}
        </View>
      ))}
      {legend === false ? null : (
        <View style={{ marginTop: 2 * s }}>
          {grid.legend.map((line) => (
            <Text key={line} className="text-label text-inkMuted">
              {line}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

// The mark on one border: a bridge, solid ink, where the path connects to the next cave (the two bridges meet across the gap), or a notch, a hollow cut in the border, where it leads nowhere. They differ in shape, not only in weight.
function Bar({ side, state, t, s }: { side: keyof GridEdges; state: 0 | 1 | 2; t: TableTokens; s: number }) {
  if (state === 0) return null;
  const bridge = state === 2;
  const depth = (bridge ? GAP / 2 + 1 + BAR.bridgeIn : BAR.notch) * s;
  const long = (bridge ? BAR.long : BAR.notchLong) * s;
  // A bridge starts half a gap outside the tile's edge; a notch sits just inside it.
  const out = bridge ? -(GAP / 2 + 1) * s : 0;
  const horizontal = side === "N" || side === "S";
  const style = horizontal
    ? { width: long, height: depth, left: "50%" as const, marginLeft: -long / 2, top: side === "N" ? out : undefined, bottom: side === "S" ? out : undefined }
    : { height: long, width: depth, top: "50%" as const, marginTop: -long / 2, left: side === "W" ? out : undefined, right: side === "E" ? out : undefined };
  const look = bridge ? { backgroundColor: t.ink } : { borderWidth: 1.5, borderColor: t.ink, backgroundColor: t.paper };
  return <View pointerEvents="none" style={{ position: "absolute", borderRadius: 1 * s, ...look, ...style }} />;
}

function Mark({ mark, t, s }: { mark: GridMark; t: TableTokens; s: number }) {
  if (mark.kind === "token") {
    const size = 20 * s;
    // Ink and paper in both themes (13:1): filled until the player moves, an outline after; the fill, not the colour, says which.
    return (
      <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", backgroundColor: mark.hollow ? "transparent" : t.ink, borderWidth: 2, borderColor: t.ink }}>
        <Text className="font-display text-label" style={{ color: mark.hollow ? t.ink : t.paper }}>
          {mark.text}
        </Text>
      </View>
    );
  }
  if (mark.kind === "damage") {
    // The damage on a main quest of The Siege of Erebor: the damage icon and the number, boxed one short of the damage that abandons it.
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 2 * s, paddingHorizontal: 3 * s, borderRadius: 3 * s, borderWidth: mark.warn ? 3 : 0, borderColor: t.ink }}>
        <GameIcon name="damage" size={12 * s} tint="ink" />
        <Text className="font-display text-label text-ink">{mark.text}</Text>
      </View>
    );
  }
  if (mark.kind === "helm" || mark.kind === "here" || mark.kind === "reach" || mark.kind === "near" || mark.kind === "shown") {
    // "Helm" and his side word, in a square box: the square tells Helm from a player's disc. The group's mark on the Middle-earth Map ("Group") and a region it may move to ("Move") wear the same box, the second dashed.
    return (
      <View style={{ paddingHorizontal: 4 * s, paddingVertical: 1 * s, borderRadius: 3 * s, alignItems: "center", justifyContent: "center", borderWidth: mark.kind === "near" ? 3 : 2, borderColor: t.ink, borderStyle: mark.kind === "reach" ? "dashed" : "solid", backgroundColor: mark.kind === "here" ? withAlphaHex(t.ink, 0.18) : "transparent" }}>
        <Text className="font-display text-label text-ink">{mark.text}</Text>
        {mark.sub ? <Text className="text-label text-ink">{mark.sub}</Text> : null}
      </View>
    );
  }
  if (mark.kind === "tokens" || mark.kind === "cards") {
    // Each has its own drawn form, so the two counts never read as one number: a filled disc for the resource tokens, a small card outline for the cards lying on the region.
    const disc = mark.kind === "tokens";
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 3 * s, marginHorizontal: 3 * s }}>
        <View style={disc ? { width: 9 * s, height: 9 * s, borderRadius: 4.5 * s, backgroundColor: t.ink } : { width: 8 * s, height: 11 * s, borderRadius: 1.5 * s, borderWidth: 1.5, borderColor: t.ink }} />
        <Text className="font-display text-label text-ink">{mark.text}</Text>
      </View>
    );
  }
  return <Text className={`text-label ${mark.kind === "searched" ? "font-display text-ink" : "text-inkMuted"}`}>{mark.text}</Text>;
}

// One tile: at least a thumb in both directions. A searched cave is dimmed and ruled with a cross; its name stays readable. While a question offers caves, an offered tile has a heavy ink outline, a picked one a fill and a check, and the others fade.
function Tile({ cell, row, col, onRead, pick, testPrefix, tight }: { cell: GridCell; row: number; col: number; onRead: (cardId: string) => void; pick: GridPick | null; testPrefix: string; tight: boolean }) {
  const t = useTableTokens();
  const w = useWords();
  const s = useUiScale();
  const offered = pick?.offered.has(cell.id) === true;
  const picked = pick?.picked.has(cell.id) === true;
  const faded = pick != null && !offered && !picked;
  // A screen reader reads the card with an action, as a row's long press does (docs/design-system.md, Screen reader).
  const actions = mergeA11yActions(pick ? longPressA11y(w.a11yShowCard, () => onRead(cell.id), w) : null);
  return (
    <Pressable
      testID={`${testPrefix}-${row + 1}-${col + 1}`}
      accessibilityRole="button"
      accessibilityLabel={cell.words}
      accessibilityActions={actions.accessibilityActions}
      onAccessibilityAction={actions.onAccessibilityAction}
      accessibilityHint={[pick && (offered || picked) ? pick.hint(cell.id) : w.a11yShowsCard, actions.accessibilityHint].filter(Boolean).join(". ")}
      accessibilityState={pick && (offered || picked) ? { selected: picked } : undefined}
      onPress={() => (pick && (offered || picked) ? pick.onPick(cell.id) : onRead(cell.id))}
      onLongPress={pick ? () => onRead(cell.id) : undefined}
      style={{ flex: 1, minWidth: touch(s, 44), minHeight: touch(s, tight ? 44 : 60), opacity: faded ? 0.55 : 1 }}
    >
      {/* The surface is a view inside: NativeWind replaces a style function on a Pressable with an empty style on the phone. */}
      {({ pressed }) => (
        <View style={{
            flexGrow: 1,
            paddingHorizontal: 6 * s,
            borderRadius: 4 * s,
            paddingVertical: (tight ? 2 : 4) * s,
            justifyContent: "space-between",
            backgroundColor: pressed ? withAlphaHex(t.ink, 0.2) : withAlphaHex(t.ink, picked ? 0.22 : cell.searched ? 0.14 : 0.04),
            borderWidth: offered || picked ? 3 : 1,
            borderColor: offered || picked ? t.ink : t.inkLine,
            borderStyle: cell.searched && !offered && !picked ? "dashed" : "solid",
          }}>
          <Text numberOfLines={2} className="text-center text-label text-ink">
            {cell.name}
          </Text>
          <View className="flex-row flex-wrap items-center justify-center" style={{ gap: 3 * s, minHeight: 18 * s }}>
            {cell.marks.map((mark) => (
              <Mark key={`${mark.kind}${mark.text}`} mark={mark} t={t} s={s} />
            ))}
          </View>
          {picked ? (
            <Text className="absolute font-display text-label text-ink" style={{ top: 1 * s, right: 4 * s }}>
              ✓
            </Text>
          ) : null}
          {(["N", "E", "S", "W"] as const).map((side) => (
            <Bar key={side} side={side} state={cell.edges[side]} t={t} s={s} />
          ))}
        </View>
      )}
    </Pressable>
  );
}
