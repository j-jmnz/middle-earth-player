// The briefing's frame on the web and the desktop (parts.tsx is the phone's, unchanged; metro.config.js serves this file in its place on the web platform only, and it imports the phone's by
// its own name). Everything is the phone's. In the web app's build the frame also queues pictures where the player is (docs/plans/pwa-iphone-ipad.md, Pictures without a search): a
// briefing queues its scenario's, the campaign setup its first scenarios'. The setup shows its campaign's pictures and the tap that downloads them (images/web/setup-pictures.tsx), and a
// briefing with no network says above Deal how many cards will be drawn as text before the game starts (docs/design-system.md, Briefing).
import { useEffect, type ComponentProps } from "react";

import { webAppBuild } from "../nav/webapp";
import { Label } from "../kit/chrome";
import { requestCampaignStart, requestScenario } from "../images/web/controller";
import { useOfflineLine } from "../images/web/hooks";
import { SetupPictures } from "../images/web/setup-pictures";
import { campaignOf } from "../data/campaign-data";
import { BriefingScreen as PhoneBriefingScreen } from "./parts.tsx";

export { CampaignBanner, DealBar, DifficultyPicker, EncounterDetails, expand, ModePicker, OpenCardContext, ScenarioBanner, useBriefingDecks } from "./parts.tsx";
export type { BriefingDecks, SavedDeck } from "./parts.tsx";

type Props = ComponentProps<typeof PhoneBriefingScreen>;

function PicturedBriefingScreen(props: Props) {
  const { scenarioId, campaignSetup } = props;
  const setupId = campaignSetup?.id ?? null;
  const setupScenarios = campaignSetup?.scenarios;
  // Queued once the screen is open; asking again for what is queued or kept costs nothing, so the effect may run again.
  useEffect(() => {
    if (setupId && setupScenarios) requestCampaignStart(setupId, setupScenarios);
    else if (scenarioId) requestScenario(scenarioId);
  }, [scenarioId, setupId, setupScenarios]);
  const line = useOfflineLine(setupId ? null : scenarioId);
  const bar = props.bar != null && line ? (
    <>
      <Label tone="muted" testID="briefing-offline-line" className="mb-2 text-center">
        {line}
      </Label>
      {props.bar}
    </>
  ) : props.bar;
  const children = setupId ? (
    <>
      <SetupPictures campaignId={setupId} name={campaignOf(setupId)?.name ?? setupId} />
      {props.children}
    </>
  ) : props.children;
  return <PhoneBriefingScreen {...props} bar={bar} >{children}</PhoneBriefingScreen>;
}

export function BriefingScreen(props: Props) {
  return webAppBuild() ? <PicturedBriefingScreen {...props} /> : <PhoneBriefingScreen {...props} />;
}
