// A campaign's pictures on the campaign setup screen of the web app (docs/design-system.md, Campaign setup): where they are ("Ready offline", "Pictures 40%") and the tap that starts or stops
// that campaign's download. The hub's tile says the same words (campaign/hub-parts.canvaskit.tsx) but is one tap target that opens this screen.
import { View } from "react-native";

import { Label, ProgressBar, Section, TextButton } from "../../kit/chrome";
import { startGroup, stopGroup } from "./controller";
import { useCampaignStatus } from "./hooks";

export function SetupPictures({ campaignId, name }: { campaignId: string; name: string }) {
  const { progress, running, words } = useCampaignStatus(campaignId);
  const ready = progress.total > 0 && progress.held === progress.total;
  if (progress.total === 0) return null;
  const group = `campaign:${campaignId}`;
  return (
    <View testID="setup-pictures" className="gap-1">
      <Section title="Pictures" className="mt-4" />
      <Label tone="muted" testID="setup-pictures-status">
        {words || "Not on this device yet."}
      </Label>
      {running ? <ProgressBar value={progress.held} max={progress.total} /> : null}
      {ready ? null : (
        <View className="-mx-3 items-start">
          <TextButton
            label={running ? "Stop" : "Download"}
            tone="accent"
            testID={running ? "setup-pictures-stop" : "setup-pictures-start"}
            accessibilityLabel={`${running ? "Stop downloading" : "Download"} the pictures of ${name}`}
            onPress={() => (running ? stopGroup(group) : startGroup(group))}
          />
        </View>
      )}
    </View>
  );
}
