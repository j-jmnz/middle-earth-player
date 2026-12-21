// The sheet the ? key opens over the table on the web and the desktop (docs/design-system-table.md, Pointer and keys): the shortcut list (or a gamepad's buttons while it is in use) on paper, floating centred over
// a scrim, no taller than the window (the list scrolls under the title and Close). The scrim, which is not a tab stop (Close is the one), its Close button, Escape, ? and Space close it (play/canvas/table-keys.ts stops every key but Tab and Enter while it is open, so none reaches
// the table). Mounted by
// the web table gate (play/canvas/table-canvas.tsx); the phone has no such sheet.
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { useStore } from "zustand";

import { shortcutSheet } from "../../../ui/web/shortcut-sheet-store.ts";
import { CloseButton } from "../../../ui/buttons.tsx";
import { SheetFrame } from "../../choice/sheet-paper.tsx";
import { SHEET_MAX } from "../../../ui/size-class.ts";
import { useUiScale } from "../../../ui/ui-scale.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { Text } from "../../../ui/text.tsx";
import { useWords } from "../../../ui/words/index.ts";
import { usePadActive } from "../../../ui/web/gamepad/pad-store.ts";
import { PadList } from "./pad-list.tsx";
import { ShortcutList } from "./shortcut-list.tsx";

const close = () => shortcutSheet.getState().set(false);

export function ShortcutSheet() {
  const open = useStore(shortcutSheet, (state) => state.open);
  const t = useTableTokens();
  const s = useUiScale();
  const w = useWords();
  const { height } = useWindowDimensions();
  // The list of the input in use.
  const pad = usePadActive();
  if (!open) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <View className="flex-1 items-center justify-center" style={{ padding: 16 * s }}>
        <Pressable testID="shortcut-sheet-scrim" focusable={false} accessibilityRole="button" accessibilityLabel={w.a11yCloseShortcuts} onPress={close} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: t.night, opacity: 0.72 }} />
        <View style={{ width: "100%", maxWidth: SHEET_MAX * s }}>
          <SheetFrame testID="shortcut-sheet" corners="all" animated={false} paddingTop={16} maxHeight={height - 32 * s}>
            <View className="flex-row items-center justify-between" style={{ marginBottom: 12 * s }}>
              <Text accessibilityRole="header" className="font-display text-title text-ink">
                {pad ? w.padButtons : w.menuKeys}
              </Text>
              <CloseButton paper testID="shortcut-sheet-close" onPress={close} />
            </View>
            {/* The title and Close stay; the list scrolls under them in a short window. */}
            <ScrollView style={{ flexShrink: 1 }} showsVerticalScrollIndicator>
              {pad ? <PadList surface="paper" testID="shortcut-sheet-pad" /> : <ShortcutList surface="paper" where="table" testID="shortcut-sheet-list" />}
            </ScrollView>
          </SheetFrame>
        </View>
      </View>
    </Modal>
  );
}
