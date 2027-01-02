// The table menu (docs/design-system-table.md, Top bar): the update offer when there is one, Log, Set aside while a card is set aside, Rules, Booklet, Table settings and, apart, Leave the table, in a
// popover under the menu button at the top right. React Native views over the canvas, never on the canvas. The frame, the scrim
// and the motion are the shared popover frame (popover-frame.tsx). A row closes the menu and then acts (the caller's onSelect).
// Android Back closes it first (back.ts).
import { useRef } from "react";
import { useWindowDimensions, View, type ViewStyle } from "react-native";
import { useStore } from "zustand";

import { GlassIconButton } from "../../ui/buttons.tsx";
import { POPOVER_PAD, POPOVER_ROW, PopoverFrame, PopoverRow, type PressableRef } from "../../ui/popover-frame.tsx";
import { tableSettings } from "../../ui/table-settings.ts";
import { Text } from "../../ui/text.tsx";
import { touch, useUiScale } from "../../ui/ui-scale.ts";
import { useSmallTable } from "../../ui/use-size-class.ts";
import { useWords } from "../../ui/words/index.ts";
import { presetOf, presetWord } from "../phases/stop-presets.ts";
import { menuInTwoColumns } from "./menu/table-menu-fit.ts";
import { menuItems, type MenuItem, type MenuItemId, type MenuNav } from "./table-menu-items.ts";

const MENU_WIDTH = 240;
// On a small phone, and where one column does not fit, the rows stand in two columns (menu/table-menu-fit.ts), and the rows that end the game or the visit (Restart, Resign, Leave the table) share the last line, so the menu is
// no taller with Restart than without it. Two of them take a half each; three are each as wide as their words ask, since thirds would cut Leave the table.
const TWO_COLUMNS = 380;
const HALF = { width: "50%" } as const;
// The update names its version, which a half cuts.
const WHOLE = { width: "100%" } as const;
const GROWS = { flexGrow: 1 } as const;
const isParting = (item: MenuItem) => item.id === "restart" || item.id === "resign" || item.id === "leave";

/** Three dots drawn as views, in the colour the button gives them. */
function DotsMark({ color }: { color: string }) {
  const s = useUiScale();
  return (
    <View accessible={false} importantForAccessibility="no-hide-descendants" style={{ gap: 4 * s }}>
      {[0, 1, 2].map((dot) => (
        <View key={dot} style={{ width: 4 * s, height: 4 * s, borderRadius: 2 * s, backgroundColor: color }} />
      ))}
    </View>
  );
}

/** The round glass button at the right of the top bar, 44 pt: three dots drawn as views (no printed icon fits), accent while the menu is open. */
export function MenuButton({ open, onPress }: { open: boolean; onPress: () => void }) {
  const w = useWords();
  return <GlassIconButton testID="table-menu" label={w.a11yMenu} expanded={open} active={open} onPress={onPress} mark={(color) => <DotsMark color={color} />} />;
}

/**
 * The popover and the layer that closes it. Render it last among the table's panels so it sits over them. `top` and `right`
 * place it under the menu button, inside the safe-area insets; `bottom` is the room kept under it. A menu taller than the window
 * between them scrolls inside its frame (a landscape phone with the update offer and Bug report tools), so every row stays in reach.
 */
export function TableMenu({ open, nav, without, update, setAside, top, right, bottom, onClose, onSelect }: { open: boolean; nav: MenuNav; without?: readonly MenuItemId[]; update?: string | null; setAside?: number; top: number; right: number; bottom: number; onClose: () => void; onSelect: (id: MenuItemId) => void }) {
  // Focus moves to the first row when the menu opens, so a screen reader starts inside it.
  const first = useRef<PressableRef>(null);
  const s = useUiScale();
  const w = useWords();
  const { width, height, fontScale } = useWindowDimensions();
  const smallTable = useSmallTable();
  // The Pauses row names the preset in use, so a phone, which has no Pauses button, shows it too.
  const pauses = useStore(tableSettings, (state) => presetWord(presetOf(state.settings), w));
  const items = menuItems(nav, without, update, setAside ?? 0, pauses, w);
  // The heading's line is the label's 17 pt at the phone's text size, with 6 pt over it and 4 pt under it.
  const heading = nav.heading ? 10 * s + 17 * s * fontScale : 0;
  const columns = menuInTwoColumns({ small: smallTable, fontScale, rows: items.length, row: touch(s, POPOVER_ROW), gap: 8 * s, pad: POPOVER_PAD * s, heading, maxHeight: height - top - bottom });
  const parting = items.filter(isParting);
  const three = parting.length > 2;
  const row = (item: MenuItem, style?: ViewStyle, snug?: boolean) => (
    <View key={item.id} style={style}>
      <PopoverRow item={item} snug={snug} rowRef={item === items[0] ? first : undefined} onPress={() => onSelect(item.id)} />
    </View>
  );
  return (
    <PopoverFrame
      open={open}
      place={{ top, right }}
      width={columns ? Math.min(TWO_COLUMNS * s, width - 2 * right) : MENU_WIDTH * s}
      origin="100% 0%"
      ids={{ layer: "table-menu-layer", scrim: "table-menu-scrim", popover: "table-menu-popover" }}
      closeLabel={w.a11yCloseMenu}
      focusRef={first}
      surface="notice"
      maxHeight={height - top - bottom}
      onClose={onClose}
    >
      {nav.heading ? (
        <Text testID="table-menu-heading" accessibilityRole="header" className="text-label text-muted" style={{ paddingHorizontal: 10 * s, paddingTop: 6 * s, paddingBottom: 4 * s }}>
          {nav.heading}
        </Text>
      ) : null}
      {columns ? (
        <>
          <View className="flex-row flex-wrap">{items.filter((item) => !isParting(item)).map((item) => row(item, item.id === "update" ? WHOLE : HALF))}</View>
          <View className="flex-row flex-wrap" style={{ marginTop: 4 * s }}>
            {parting.map((item) => row(item, three ? GROWS : HALF, three))}
          </View>
        </>
      ) : (
        // Leaving stands apart from the rows that open something over the table: 8 pt of space, and its word in danger.
        items.map((item) => row(item, item.id === "leave" ? { marginTop: 8 * s } : undefined))
      )}
    </PopoverFrame>
  );
}
