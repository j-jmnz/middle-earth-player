// The one Modal the paper sheets open in (docs/design-system.md, Tablets): the filter sheet and the deck editor's unsaved-changes sheet.
// It dims the screen behind with a tap-to-close scrim, stands the way the window does (sheetOrientations, src/ui/orientation/screen-orientation.ts: an iOS Modal is portrait only unless told), and
// outside compact floats the sheet centred, at most 560 wide with all four corners rounded. In compact it is the phone's sheet,
// risen from the bottom edge, as before.
import type { ReactNode } from "react";
import { Modal, Pressable, View } from "react-native";
import { useStore } from "zustand";

import { usePalette } from "./palette-hook";
import { SheetCornersContext } from "../../play/choice/sheet-paper";
import { sheetOrientations } from "../../ui/orientation/screen-orientation";
import { SHEET_MAX } from "../../ui/size-class";
import { tableSettings } from "../../ui/table-settings";
import { ControlSlotContext, useIsTablet, useSizeClass } from "../../ui/use-size-class";
import { useOpenSound } from "../../ui/sound/use-open-sound";
import { useCountedSheet } from "./sheet-count";

export function SheetModal({
  visible,
  onRequestClose,
  scrimLabel,
  animationType = "fade",
  overlay,
  children,
}: {
  visible: boolean;
  // The scrim, Android Back and the iOS dismiss gesture all call it.
  onRequestClose: () => void;
  scrimLabel: string;
  animationType?: "none" | "fade" | "slide";
  // Drawn over the sheet and its scrim, filling the window (the Feats sheet's enlarged badge). It owns its own close.
  overlay?: ReactNode;
  children: ReactNode;
}) {
  const palette = usePalette();
  const { size, s, width, height } = useSizeClass();
  const floating = size !== "compact";
  const tablet = useIsTablet();
  const orientation = useStore(tableSettings, (state) => state.settings.orientation);
  useOpenSound(visible);
  useCountedSheet(visible);
  return (
    <Modal visible={visible} transparent animationType={animationType} onRequestClose={onRequestClose} supportedOrientations={sheetOrientations(orientation, tablet, width > height)}>
      {/* A reader's escape gesture closes the sheet, as the scrim and Back do. */}
      <View className={floating ? "flex-1 items-center justify-center" : "flex-1 justify-end"} accessibilityViewIsModal onAccessibilityEscape={onRequestClose}>
        <Pressable accessibilityRole="button" accessibilityLabel={scrimLabel} onPress={onRequestClose} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: palette.night, opacity: 0.72 }} />
        {/* Outside compact a sheet's buttons are as wide as their words and centred (use-size-class.ts). */}
        <ControlSlotContext.Provider value="sheet">
          <SheetCornersContext.Provider value={floating ? "all" : "top"}>
            {floating ? <View style={{ width: "100%", maxWidth: SHEET_MAX * s }}>{children}</View> : children}
          </SheetCornersContext.Provider>
          {overlay}
        </ControlSlotContext.Provider>
      </View>
    </Modal>
  );
}
