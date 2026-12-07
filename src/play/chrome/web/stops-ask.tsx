// The question the first game asks once on the web and the desktop (docs/design-system-table.md, Pauses and Always use): "How often should the table pause?", on a paper sheet
// over the table with two equal answers, each with the line of what it changes (play/phases/stop-presets.ts). It opens only at a plain moment: the first-game guide is on, the
// quest card's screen is gone (an arriving one included), no spotlight plays, no panel is open and the table sits at an ordinary step window (`plainMoment`); at any other moment
// it waits for the next one. When it opens, focus goes to the sheet's title, so Space and Enter answer nothing until Tab or the pointer has moved focus to an answer
// (play/canvas/table-keys.ts, askKeeps). An answer sets a preset; an answer, Escape, the scrim or Close closes it, and it never shows again (key-prefs.ts, stopsAsked). Mounted by
// the web table gate (play/canvas/table-canvas.tsx); the phone asks nothing.
import { useEffect, useRef, type ComponentRef } from "react";
import { Modal, Pressable, useWindowDimensions, View } from "react-native";
import { useStore } from "zustand";

import { CloseButton } from "../../../ui/buttons.tsx";
import { useFocusRing } from "../../../ui/focus-ring.ts";
import { playSound } from "../../../ui/sound/sound.ts";
import { TONAL_ALPHA } from "../../../ui/surfaces.ts";
import { tableSettings } from "../../../ui/table-settings.ts";
import { withAlphaHex } from "../../../ui/tokens.ts";
import { touch, useUiScale } from "../../../ui/ui-scale.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { keyPrefs } from "../../../ui/web/key-prefs.ts";
import { shortcutSheet } from "../../../ui/web/shortcut-sheet-store.ts";
import { closeStopsAsk, stopsAsk, stopsPanel, tableAdvance } from "../../../ui/web/stops-store.ts";
import { Text } from "../../../ui/text.tsx";
import { useSpotlightHold } from "../../spotlight/use-spotlight.ts";
import { PRESET_NOTES, presetChange, type StopPreset } from "../../phases/stop-presets.ts";
import { plainMoment } from "./plain-moment.ts";
import { SheetFrame } from "../../choice/sheet-paper.tsx";
import type { TableStore } from "../../store/store.ts";

export const ASK_TITLE = "How often should the table pause?";
export const ASK_WHERE = "Press S or click the phase name at the top to change this.";
const ANSWERS: readonly { preset: StopPreset; word: string }[] = [
  { preset: "every", word: "At every step" },
  { preset: "key", word: "Only at key moments" },
];

// The question is due once: the guide is on and it was not asked.
function useAskDue(): boolean {
  const guide = useStore(tableSettings, (state) => state.settings.guide);
  const asked = useStore(keyPrefs, (state) => state.prefs.stopsAsked);
  return guide && !asked;
}

// A moment the question may open at: the quest screen is down (null: the table has not said yet), nothing else is over the table, and the table is at an ordinary window.
function usePlainMoment(store: TableStore): boolean {
  const questDown = useStore(tableAdvance, (state) => state.up === false);
  const panel = useStore(stopsPanel, (state) => state.open);
  const list = useStore(shortcutSheet, (state) => state.open);
  const spotlit = useSpotlightHold(store);
  const plain = useStore(store, (state) => plainMoment(state.game));
  return questDown && plain && !panel && !list && !spotlit;
}

const answer = (preset: StopPreset) => {
  tableSettings.getState().update(presetChange(preset));
  closeStopsAsk();
};

// One answer: its word and the line of what it changes, on a tonal capsule. Both answers are this button, so neither is the one to press.
function Answer({ preset, word }: { preset: StopPreset; word: string }) {
  const t = useTableTokens();
  const s = useUiScale();
  const ring = useFocusRing(true);
  return (
    <Pressable {...ring.props} testID={`stops-ask-${preset}`} collapsable={false} accessibilityRole="button" accessibilityLabel={word} accessibilityHint={PRESET_NOTES[preset]} onPress={() => {
      playSound("ui.confirm");
      answer(preset);
    }}>
      {({ pressed }) => (
        <View className="justify-center rounded-control" style={{ minHeight: touch(s, 44), paddingHorizontal: 16 * s, paddingVertical: 10 * s, backgroundColor: pressed ? t.paperPressed : withAlphaHex(t.ink, TONAL_ALPHA), ...ring.style }}>
          <Text className="font-display text-body" style={{ color: t.ink }}>
            {word}
          </Text>
          <Text className="text-label" style={{ color: t.inkLabel }}>
            {PRESET_NOTES[preset]}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

// The sheet, mounted by the Modal: its own effect puts the focus on the title before the Modal's trap would take the first focusable thing, the scrim.
function AskSheet() {
  const t = useTableTokens();
  const s = useUiScale();
  const { height } = useWindowDimensions();
  const title = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    title.current?.focus();
  }, []);
  return (
    <View className="flex-1 items-center justify-center" style={{ padding: 16 * s }}>
      <Pressable testID="stops-ask-scrim" focusable={false} accessibilityRole="button" accessibilityLabel="Close the question" onPress={closeStopsAsk} style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0, backgroundColor: t.night, opacity: 0.72 }} />
      <View style={{ width: "100%", maxWidth: 440 * s }}>
        <SheetFrame testID="stops-ask" corners="all" animated={false} paddingTop={20} maxHeight={height - 32 * s}>
          <View className="flex-row items-start justify-between" style={{ gap: 8 * s }}>
            <View ref={title} tabIndex={-1} accessible className="shrink" style={{ outlineWidth: 0 }}>
              <Text accessibilityRole="header" className="font-display text-title text-ink">
                {ASK_TITLE}
              </Text>
            </View>
            <CloseButton paper testID="stops-ask-close" onPress={closeStopsAsk} />
          </View>
          <View style={{ gap: 10 * s, marginTop: 14 * s }}>
            {ANSWERS.map((one) => (
              <Answer key={one.preset} {...one} />
            ))}
          </View>
          <Text testID="stops-ask-where" className="text-label text-inkLabel" style={{ marginTop: 12 * s }}>
            {ASK_WHERE}
          </Text>
        </SheetFrame>
      </View>
    </View>
  );
}

export function StopsAsk({ store }: { store: TableStore }) {
  const due = useAskDue();
  const plain = usePlainMoment(store);
  const open = useStore(stopsAsk, (state) => state.open);
  // Opens once it is due at a plain moment; the effect may run again (Activity shows the table again), and by then the answer is stored and nothing is due.
  useEffect(() => {
    if (due && plain) stopsAsk.getState().set(true);
  }, [due, plain]);
  if (!open) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={closeStopsAsk}>
      <AskSheet />
    </Modal>
  );
}
