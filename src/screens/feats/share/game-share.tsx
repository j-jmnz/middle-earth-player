// The Share button of a game that just ended (docs/design-system-feats.md, The end of a game): a text button under the score tiles and above the Feats earned group on the Resolution and the standalone outcome. It opens the share
// sheet on the game card, built from the run of the game when the button is pressed: the run the screen will write, or the written one, and the feats the game earned. The screen's one primary stays Done.
// With Feats On only, as the group is.
import { useState } from "react";
import { View } from "react-native";
import { useStore } from "zustand";

import type { GameFields } from "../../../campaign/feats/share/card-fields.ts";
import { tableSettings } from "../../../ui/table-settings";
import { useTheme } from "../../../ui/theme";
import { useDatabases } from "../../data/databases";
import type { PendingRun } from "../../data/feat-store";
import { listRuns } from "../../data/run-store";
import { useNewFeats } from "../earned-group";
import { runGameCard } from "./share-cards";
import { ShareButton } from "./share-button";
import { ShareSheet } from "./share-sheet";
import { useWords } from "../../../ui/words";

export function GameShare({ runId, pending }: { runId: string | null; pending: () => PendingRun | null }) {
  const { catalog, user } = useDatabases();
  const setting = useStore(tableSettings, (state) => state.settings.feats);
  const night = useTheme() !== "light";
  const w = useWords();
  const fresh = useNewFeats(runId);
  const [card, setCard] = useState<GameFields | null>(null);
  if (setting !== "on" || runId == null) return null;
  const open = () => {
    const run = listRuns(user).find((one) => one.id === runId) ?? pending()?.run ?? null;
    if (run) setCard(runGameCard(catalog, user, run, fresh, Date.now()));
  };
  return (
    <View className="mt-2 items-center" testID="game-share">
      <ShareButton testID="game-share-button" label={w.a11yShareGame} night={night} onPress={open} />
      {card ? <ShareSheet fields={card} onClose={() => setCard(null)} /> : null}
    </View>
  );
}
