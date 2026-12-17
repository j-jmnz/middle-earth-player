// The place an invite link and the sign-in's return open: an online table by its room code (docs/architecture.md, Online session, The screens). While online play is not live the route is no place: it goes to the Scenarios tab.
// A phone's browser sees the invite page first (online/invite-gate.ts); Play in the browser goes on to the waiting room, for this visit only.
import { Redirect, useLocalSearchParams } from "expo-router";
import { useState } from "react";

import { fingerIsMain } from "../../../ui/web/main-pointer";
import { useSizeClass } from "../../../ui/use-size-class";
import { onlinePlayLive } from "../../online/gate";
import { InvitePage } from "../../online/invite-page";
import { showsInvitePage } from "../../online/invite-gate";
import { routeCode } from "../../nav/route-code";
import { webAppBuild } from "../../nav/webapp";
import { WaitingRoom } from "../../online/waiting-room";

export default function OnlineTable() {
  const params = useLocalSearchParams<{ code: string; claim?: string }>();
  const code = routeCode(params.code);
  const { size } = useSizeClass();
  const [phoneBrowser] = useState(() => webAppBuild() && fingerIsMain());
  // The invite page shows until the player picks the browser; a sign-in's return (a claim in the address) skips it, and the pick stays when the claim is taken out of the address.
  const [browser, setBrowser] = useState(() => params.claim !== undefined);
  if (!onlinePlayLive() || !code) return <Redirect href="/scenarios" />;
  if (!browser && showsInvitePage({ webApp: webAppBuild(), finger: phoneBrowser, compact: size === "compact", claimed: false })) return <InvitePage code={code} onBrowser={() => setBrowser(true)} />;
  return <WaitingRoom code={code} />;
}
