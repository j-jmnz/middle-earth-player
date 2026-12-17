// All tables' place, `/online/tables` (docs/architecture.md, Online session, The screens): the player's online tables. Where online play is not live it is no place: it goes to the Scenarios tab.
import { Redirect } from "expo-router";

import { onlinePlayLive } from "../../online/gate";
import { TablesScreen } from "../../online/front/tables-screen";

export default function Tables() {
  if (!onlinePlayLive()) return <Redirect href="/scenarios" />;
  return <TablesScreen />;
}
