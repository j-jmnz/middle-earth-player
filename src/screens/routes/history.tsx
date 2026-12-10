// The run history. `kind` (campaign or standalone) is the tab that opened it; `game` names the playthrough or game to scroll to.
import { useLocalSearchParams } from "expo-router";

import { HistoryView } from "../history/view";
import { routeCode } from "../nav/route-code";

export default function History() {
  const params = useLocalSearchParams<{ kind: string; game: string }>();
  // `game` is a playthrough's or a standalone game's id: a feat's sheet opens History on the game that earned it (feats/sheet.tsx).
  return <HistoryView initial={routeCode(params.kind) === "standalone" ? "standalone" : "campaign"} reveal={routeCode(params.game) ?? null} />;
}
