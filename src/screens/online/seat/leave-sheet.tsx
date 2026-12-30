// The Leave sheet of an online table in play (docs/design-system.md, Online play; docs/brief.md, Screens, Online table): Back to Scenarios (the table stays open and the player can come back), Give my seat to <name> and
// Stay at the table, and for the host Close table while no move was made, which turns the sheet into the waiting room's question first (one sheet, since iOS does not open a second over one that closes). It is the paper sheet of the online sheets, in the theme in force. Giving the seat is final, so the sheet is its question: the room hears it, and the table then ends this player's place.
import { useState } from "react";
import { View } from "react-native";

import { PrimaryButton, SecondaryButton, TextButton } from "../../kit/chrome";
import { Text } from "../../../ui/text";
import { Sheet, useNight } from "../sheets";
import { giveSeatButton, leaveSheetBody } from "./words";
import { useWords } from "../../../ui/words";

export function LeaveSheet({ open, name, canGive, canClose, onBack, onGive, onClose, onStay }: { open: boolean; name: string; canGive: boolean; canClose: boolean; onBack: () => void; onGive: () => void; onClose: () => void; onStay: () => void }) {
  const w = useWords();
  const night = useNight();
  const [asking, setAsking] = useState(false);
  const text = `text-body ${night ? "text-bone" : "text-ink"}`;
  const keep = () => {
    setAsking(false);
    onStay();
  };
  // The move that went meanwhile takes the question away with the offer.
  if (asking && canClose) {
    return (
      <Sheet visible={open} onClose={keep} closeLabel={w.onCloseKeep} testID="online-leave-sheet" title={w.onCloseTitle}>
        <Text className={text}>{w.onCloseBody}</Text>
        <View className="mt-4 gap-2">
          <PrimaryButton testID="online-leave-close-keep" label={w.onCloseKeep} surface={night ? "night" : "paper"} onPress={keep} />
          <SecondaryButton testID="online-leave-close-confirm" label={w.onCloseConfirm} paper={!night} onPress={onClose} />
        </View>
      </Sheet>
    );
  }
  return (
    <Sheet visible={open} onClose={onStay} closeLabel={w.onSeLeaveStay} testID="online-leave-sheet" title={w.onSeLeaveSheetTitle}>
      <Text className={text}>{leaveSheetBody(name, w)}</Text>
      <View className="mt-4 gap-2">
        <PrimaryButton testID="online-leave-back" label={w.onSeLeaveBack} surface={night ? "night" : "paper"} onPress={onBack} />
        <SecondaryButton testID="online-leave-give" label={giveSeatButton(name, w)} paper={!night} disabled={!canGive} onPress={onGive} />
        {canGive ? null : (
          <Text testID="online-leave-give-note" className={`text-center text-label ${night ? "text-muted" : "text-inkMuted"}`}>
            {w.onSeGiveWaitNote}
          </Text>
        )}
        {canClose ? <SecondaryButton testID="online-leave-close" label={w.onCloseButton} paper={!night} onPress={() => setAsking(true)} /> : null}
        <View className="items-center">
          <TextButton testID="online-leave-stay" label={w.onSeLeaveStay} tone={night ? "accent" : "ink"} onPress={onStay} />
        </View>
      </View>
    </Sheet>
  );
}
