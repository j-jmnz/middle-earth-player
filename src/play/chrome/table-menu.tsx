// The table menu (docs/design-system-table.md, Top bar): the update offer when there is one, Log, Set aside while a card is set aside, Rules, Booklet, Table settings and, apart, Leave the table, in a
// popover under the menu button at the top right. React Native views over the canvas, never on the canvas. The frame, the scrim
// and the motion are the shared popover frame (popover-frame.tsx). A row closes the menu and then acts (the caller's onSelect).
// Android Back closes it first (back.ts).
import { useRef } from "react";
import { useWindowDimensions, View } from "react-native";
import { useStore } from "zustand";

import { GlassIconButton } from "../../ui/buttons.tsx";
import { PopoverFrame, PopoverRow, type PressableRef } from "../../ui/popover-frame.tsx";
import { tableSettings } from "../../ui/table-settings.ts";
import { Text } from "../../ui/text.tsx";
import { useUiScale } from "../../ui/ui-scale.ts";
import { useWords } from "../../ui/words/index.ts";
import { presetOf, presetWord } from "../phases/stop-presets.ts";
import { menuItems, type MenuItemId, type MenuNav } from "./table-menu-items.ts";

const MENU_WIDTH = 240;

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
  const { height } = useWindowDimensions();
  // The Pauses row names the preset in use, so a phone, which has no Pauses button, shows it too.
  const pauses = useStore(tableSettings, (state) => presetWord(presetOf(state.settings), w));
  return (
    <PopoverFrame
      open={open}
      place={{ top, right }}
      width={MENU_WIDTH * s}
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
      {menuItems(nav, without, update, setAside ?? 0, pauses, w).map((item, index) => (
        // Leaving stands apart from the rows that open something over the table: 8 pt of space, and its word in danger.
        <View key={item.id} style={item.id === "leave" ? { marginTop: 8 * s } : undefined}>
          <PopoverRow item={item} rowRef={index === 0 ? first : undefined} onPress={() => onSelect(item.id)} />
        </View>
      ))}
    </PopoverFrame>
  );
}
