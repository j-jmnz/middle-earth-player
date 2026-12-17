// The online table: a dealt room by its code (docs/architecture.md, Online session, The screens). It is a route of its own so that it turns to landscape as every table does; the waiting room at `/online/<code>` sends a dealt room here. While online play is not live the route is no place.
import { Redirect, useLocalSearchParams } from "expo-router";

import { onlinePlayLive } from "../../../online/gate";
import { routeCode } from "../../../nav/route-code";
import { WaitingRoom } from "../../../online/waiting-room";

export default function OnlineTableRoute() {
  const params = useLocalSearchParams<{ code: string }>();
  const code = routeCode(params.code);
  if (!onlinePlayLive() || !code) return <Redirect href="/scenarios" />;
  return <WaitingRoom code={code} at="table" />;
}
