// A campaign's pictures on the campaign setup screen of the web app (docs/design-system.md, Campaign setup): where they are ("Ready offline", "First scenarios ready offline", "34% on this device") and the tap that starts or stops
// that campaign's download. The hub's tile says it shorter (campaign/hub-parts.canvaskit.tsx, `statusWords`) and is one tap target that opens this screen.
import { View } from "react-native";

import { Label, ProgressBar, Section, TextButton } from "../../kit/chrome";
import { startGroup, stopGroup } from "./controller";
import { useCampaignStatus, useNoRoomNow } from "./hooks";
import { useWords } from "../../../ui/words";

export function SetupPictures({ campaignId, name }: { campaignId: string; name: string }) {
  const { progress, running, setup } = useCampaignStatus(campaignId);
  const noRoom = useNoRoomNow();
  const w = useWords();
  const ready = progress.total > 0 && progress.held === progress.total;
  if (progress.total === 0) return null;
  const group = `campaign:${campaignId}`;
  return (
    <View testID="setup-pictures" className="gap-1">
      <Section title={w.setupPicturesTitle} className="mt-4" />
      <Label tone="muted" testID="setup-pictures-status">
        {setup}
      </Label>
      {noRoom ? (
        <Label tone="danger" testID="setup-pictures-no-room">
          {w.noRoomLine}
        </Label>
      ) : null}
      {running ? <ProgressBar value={progress.held} max={progress.total} /> : null}
      {ready ? null : (
        <View className="-mx-3 items-start">
          <TextButton
            label={running ? w.setupPicturesStop : w.actionDownload}
            tone="accent"
            testID={running ? "setup-pictures-stop" : "setup-pictures-start"}
            accessibilityLabel={running ? w.setupPicturesStopLabel({ name }) : w.setupPicturesDownloadLabel({ name })}
            onPress={() => (running ? stopGroup(group) : startGroup(group))}
          />
        </View>
      )}
    </View>
  );
}
