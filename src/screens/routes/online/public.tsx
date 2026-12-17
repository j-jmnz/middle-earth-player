// The public tables' place, `/online/public` (docs/architecture.md, Online session, The screens): the list of tables any signed-in player can join. Where online play is not live it is no place: it goes to the Scenarios tab.
import { Redirect } from "expo-router";

import { onlinePlayLive } from "../../online/gate";
import { PublicTablesScreen } from "../../online/public/tables";

export default function PublicTables() {
  if (!onlinePlayLive()) return <Redirect href="/scenarios" />;
  return <PublicTablesScreen />;
}
