// The online result: a finished game by its room code (docs/architecture.md, Online session, The screens). Portrait, as the standalone outcome is; the table's route leads here when the game ends. While online play is not live the route is no place.
import { Redirect, useLocalSearchParams } from "expo-router";

import { onlinePlayLive } from "../../../online/gate";
import { routeCode } from "../../../nav/route-code";
import { WaitingRoom } from "../../../online/waiting-room";

export default function OnlineResultRoute() {
  const params = useLocalSearchParams<{ code: string }>();
  const code = routeCode(params.code);
  if (!onlinePlayLive() || !code) return <Redirect href="/scenarios" />;
  return <WaitingRoom code={code} at="result" />;
}
