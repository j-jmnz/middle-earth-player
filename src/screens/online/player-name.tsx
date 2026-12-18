// Another player's name, as one control (docs/design-system.md, Online play; docs/plans/online-multiplayer.md, 9): wherever the name of a player at an online table shows, a tap opens a sheet. The sheet holds the name today;
// the sections on blocking and reporting add their controls to it, and the profile replaces it. Every screen that shows another player's name uses this component, never a plain text.
import { useState } from "react";
import { Pressable, View } from "react-native";

import { PaperSheet, TextButton } from "../kit/chrome";
import { SheetModal } from "../kit/sheet-modal";
import { touch, useUiScale } from "../../ui/ui-scale";
import { Text } from "../../ui/text";
import { BlockControl } from "./block/control";
import { ReportControl } from "./chat/report-control";
import { useNight } from "./sheets";
import { playerNameHint } from "./words";
import { useWords } from "../../ui/words";

/** The name as a control: `className` is the text's own (the screen's size and colour). */
export function PlayerName({ name, testID, className, publicId }: { name: string; testID: string; className?: string; publicId?: string }) {
  const w = useWords();
  const [open, setOpen] = useState(false);
  const s = useUiScale();
  return (
    <>
      <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={name} accessibilityHint={playerNameHint(name, w)} onPress={() => setOpen(true)} hitSlop={8} style={{ minHeight: touch(s, 44), justifyContent: "center" }}>
        <Text numberOfLines={1} className={className ?? "font-display text-heading text-bone"}>
          {name}
        </Text>
      </Pressable>
      <PlayerSheet name={name} publicId={publicId} visible={open} onClose={() => setOpen(false)} testID={`${testID}-sheet`} />
    </>
  );
}

/** The sheet a name opens, for a control that draws the name its own way (the table's turn mark). */
export function PlayerSheet({ name, publicId, visible, onClose, testID }: { name: string; publicId: string | undefined; visible: boolean; onClose: () => void; testID: string }) {
  const w = useWords();
  const night = useNight();
  if (!visible) return null;
  return (
    <SheetModal visible onRequestClose={onClose} scrimLabel={w.onPlayerSheetClose}>
      <View testID={testID} collapsable={false}>
        <PaperSheet
          title={name}
          night={night}
          footer={
            <View className="mt-3 items-center">
              <TextButton testID={`${testID}-close`} label={w.onPlayerSheetClose} tone={night ? "accent" : "ink"} onPress={onClose} />
            </View>
          }
        >
          <Text className={`text-center text-body ${night ? "text-muted" : "text-inkMuted"}`}>{w.onPlayerSheetLine}</Text>
          {publicId ? (
            <View className="mt-4">
              <BlockControl name={name} publicId={publicId} night={night} testID={testID} />
            </View>
          ) : null}
          {publicId ? (
            <View className="mt-4">
              <ReportControl name={name} publicId={publicId} night={night} testID={testID} onOpen={onClose} />
            </View>
          ) : null}
        </PaperSheet>
      </View>
    </SheetModal>
  );
}
