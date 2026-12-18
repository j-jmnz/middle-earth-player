// Block on a player's name sheet (docs/design-system.md, Online play; docs/plans/online-multiplayer.md, 10): the button, one muted line that says what a block does and that the other player is not told, and a second tap
// that confirms ("Tap again to block <name>"). A block is made on the account server and undone in Settings. The sheet is drawn on paper in the Light theme and on night otherwise.
import { useState } from "react";
import { View } from "react-native";

import { blockPlayer } from "../../account/api";
import { SecondaryButton } from "../../kit/chrome";
import { Text } from "../../../ui/text";
import { useChatKit } from "../chat/host";
import { useOnlineAccount } from "../use-account";
import { blockArmed, blockButton, blockedDone, blockNote } from "../words";
import { useWords } from "../../../ui/words";

type Step = "idle" | "armed" | "busy" | "done" | "failed";

export function BlockControl({ name, publicId, night, testID }: { name: string; publicId: string; night: boolean; testID: string }) {
  const w = useWords();
  const { io } = useOnlineAccount();
  const kit = useChatKit();
  const [step, setStep] = useState<Step>("idle");
  const muted = `text-label ${night ? "text-muted" : "text-inkMuted"}`;

  async function press(): Promise<void> {
    if (step === "idle" || step === "failed") return setStep("armed");
    if (step !== "armed") return;
    setStep("busy");
    const done = await blockPlayer(io, publicId);
    // At a table the room stops passing the player's lines at once; the account's block holds from the next table on.
    if (done.ok && kit?.other?.publicId === publicId) kit.chat.block(publicId);
    setStep(done.ok ? "done" : "failed");
  }

  if (step === "done") {
    return (
      <Text testID={`${testID}-done`} className={`text-center text-body ${night ? "text-bone" : "text-ink"}`}>
        {blockedDone(name, w)}
      </Text>
    );
  }
  return (
    <View className="gap-2">
      <SecondaryButton testID={`${testID}-block`} label={step === "armed" || step === "busy" ? blockArmed(name, w) : blockButton(name, w)} tone={step === "armed" || step === "busy" ? "danger" : "accent"} paper={!night} disabled={step === "busy"} onPress={() => void press()} />
      <Text className={`px-1 ${muted}`}>{blockNote(name, w)}</Text>
      {step === "failed" ? (
        <Text testID={`${testID}-failed`} className="px-1 text-label text-danger">
          {w.onBlockFailed}
        </Text>
      ) : null}
    </View>
  );
}
