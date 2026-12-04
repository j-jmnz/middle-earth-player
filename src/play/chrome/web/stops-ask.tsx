// The question the first game asks once on the web and the desktop (docs/design-system-table.md, Stops and Always use): "How often should the table stop?", on a paper sheet
// over the table, after the quest card's screen is gone. Either answer sets a preset (play/phases/stop-presets.ts); an answer, Escape or the scrim closes it, and it never shows
// again (key-prefs.ts, stopsAsked). It shows only while the first-game guide is on. Mounted by the web table gate (play/canvas/table-canvas.tsx); the phone asks nothing.
import { useEffect } from "react";
import { Modal, Pressable, useWindowDimensions, View } from "react-native";
import { useStore } from "zustand";

import { PrimaryButton } from "../../../ui/buttons.tsx";
import { tableSettings } from "../../../ui/table-settings.ts";
import { useUiScale } from "../../../ui/ui-scale.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { keyPrefs } from "../../../ui/web/key-prefs.ts";
import { closeStopsAsk, stopsAsk, tableAdvance } from "../../../ui/web/stops-store.ts";
import { Text } from "../../../ui/text.tsx";
import { presetChange } from "../../phases/stop-presets.ts";
import { SheetFrame } from "../../choice/sheet-paper.tsx";

export const ASK_TITLE = "How often should the table stop?";
export const ASK_WHERE = "You can change it later in the Stops panel: press S, or choose Stops in the menu.";

// The question is due once: the guide is on, it was not asked, and the quest card's screen is not up (null: the table has not said yet).
function useAskDue(): boolean {
  const guide = useStore(tableSettings, (state) => state.settings.guide);
  const asked = useStore(keyPrefs, (state) => state.prefs.stopsAsked);
  const up = useStore(tableAdvance, (state) => state.up);
  return guide && !asked && up === false;
}

const answer = (preset: "every" | "key") => {
  tableSettings.getState().update(presetChange(preset));
  closeStopsAsk();
};

export function StopsAsk() {
  const due = useAskDue();
  const open = useStore(stopsAsk, (state) => state.open);
  const t = useTableTokens();
  const s = useUiScale();
  const { height } = useWindowDimensions();
  // Opens once it is due; the effect may run again (Activity shows the table again), and by then the answer is stored and nothing is due.
  useEffect(() => {
    if (due) stopsAsk.getState().set(true);
  }, [due]);
  if (!open) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={closeStopsAsk}>
      <View className="flex-1 items-center justify-center" style={{ padding: 16 * s }}>
        <Pressable testID="stops-ask-scrim" focusable={false} accessibilityRole="button" accessibilityLabel="Close the question" onPress={closeStopsAsk} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: t.night, opacity: 0.72 }} />
        <View style={{ width: "100%", maxWidth: 440 * s }}>
          <SheetFrame testID="stops-ask" corners="all" animated={false} paddingTop={20} maxHeight={height - 32 * s}>
            <Text accessibilityRole="header" className="font-display text-title text-ink">
              {ASK_TITLE}
            </Text>
            <View style={{ gap: 10 * s, marginTop: 14 * s }}>
              <PrimaryButton surface="paper" testID="stops-ask-every" label="At every window" onPress={() => answer("every")} />
              <PrimaryButton surface="paper" testID="stops-ask-key" label="Only at key moments" onPress={() => answer("key")} />
            </View>
            <Text testID="stops-ask-where" className="text-label text-inkLabel" style={{ marginTop: 12 * s }}>
              {ASK_WHERE}
            </Text>
          </SheetFrame>
        </View>
      </View>
    </Modal>
  );
}
