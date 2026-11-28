// The sheet the ? key opens over the table on the web and the desktop (docs/design-system-table.md, Pointer and keys): the shortcut list on paper, floating centred over
// a scrim. The scrim, its Close button, Escape, ? and Space close it (play/canvas/table-keys.ts stops every key but Tab and Enter while it is open, so none reaches
// the table). Mounted by
// the web table gate (play/canvas/table-canvas.tsx); the phone has no such sheet.
import { Modal, Pressable, View } from "react-native";
import { useStore } from "zustand";

import { shortcutSheet } from "../../../ui/web/shortcut-sheet-store.ts";
import { CloseButton } from "../../../ui/buttons.tsx";
import { SheetFrame } from "../../choice/sheet-paper.tsx";
import { SHEET_MAX } from "../../../ui/size-class.ts";
import { useUiScale } from "../../../ui/ui-scale.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { Text } from "../../../ui/text.tsx";
import { ShortcutList } from "./shortcut-list.tsx";

const close = () => shortcutSheet.getState().set(false);

export function ShortcutSheet() {
  const open = useStore(shortcutSheet, (state) => state.open);
  const t = useTableTokens();
  const s = useUiScale();
  if (!open) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <View className="flex-1 items-center justify-center" style={{ padding: 16 * s }}>
        <Pressable testID="shortcut-sheet-scrim" accessibilityRole="button" accessibilityLabel="Close the keyboard shortcuts" onPress={close} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: t.night, opacity: 0.72 }} />
        <View style={{ width: "100%", maxWidth: SHEET_MAX * s }}>
          <SheetFrame testID="shortcut-sheet" corners="all" animated={false} paddingTop={16}>
            <View className="flex-row items-center justify-between" style={{ marginBottom: 12 * s }}>
              <Text accessibilityRole="header" className="font-display text-title text-ink">
                Keyboard shortcuts
              </Text>
              <CloseButton paper testID="shortcut-sheet-close" onPress={close} />
            </View>
            <ShortcutList surface="paper" testID="shortcut-sheet-list" />
          </SheetFrame>
        </View>
      </View>
    </Modal>
  );
}
