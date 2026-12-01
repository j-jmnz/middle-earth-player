// The Campaigns hub's parts on the web and the desktop (hub-parts.tsx is the phone's, unchanged; metro.config.js serves this file in its place on the web platform only, and it imports the
// phone's by its own name). Everything is the phone's. In the web app's build a campaign's tile ("New playthrough", `new-<id>`) also says where its pictures are, "Ready offline" or
// "Pictures 40%" after the scenario count (docs/design-system.md, Campaigns (campaign list)); the campaign setup screen it opens holds the tap that starts or stops that download.
import type { ComponentProps } from "react";

import { webAppBuild } from "../nav/webapp";
import { useCampaignStatus } from "../images/web/hooks";
import { CatalogTile as PhoneCatalogTile } from "./hub-parts.tsx";

export { CatalogGrid, LockedTiles, OtherRuns, PrimaryPlate, RunHero, RunRow } from "./hub-parts.tsx";

const NEW_PREFIX = "new-";

function StatusTile(props: ComponentProps<typeof PhoneCatalogTile>) {
  const { words } = useCampaignStatus(props.testID.slice(NEW_PREFIX.length));
  if (!words) return <PhoneCatalogTile {...props} />;
  return <PhoneCatalogTile {...props} line={`${props.line} · ${words}`} accessibilityLabel={`${props.accessibilityLabel}, ${words}`} />;
}

export function CatalogTile(props: ComponentProps<typeof PhoneCatalogTile>) {
  return webAppBuild() && props.testID.startsWith(NEW_PREFIX) ? <StatusTile {...props} /> : <PhoneCatalogTile {...props} />;
}
