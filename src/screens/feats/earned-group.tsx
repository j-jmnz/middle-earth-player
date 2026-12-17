// The Feats earned group at the end of a game (docs/design-system-feats.md, The end of a game): under the score on the Resolution and the standalone outcome, one row for each feat the game earned, built like a list row.
// It appears when the game's facts have been judged, with no animation and no reserved space: a game that earned none shows nothing, and the group is drawn where it never
// moves a control (the screens put it after the last choice and above the report; the ActionBar stands outside the scroll). One haptic and one polite announcement play the first time it is shown for a game.
// Quiet and Off show nothing and play nothing. With Progress at the end of a game on, one muted line names a counted feat the game moved, with the group or alone.
import { useEffect, useEffectEvent, useState, useSyncExternalStore } from "react";
import { View } from "react-native";
import { useStore } from "zustand";

import { FEAT_BY_ID, type Feat } from "../../campaign/feats/catalogue";
import type { RunRecord } from "../../campaign/runs";
import { announce } from "../../ui/announce";
import { tickSent } from "../../ui/haptics";
import { tableSettings } from "../../ui/table-settings";
import { useWords, wordsNow } from "../../ui/words";
import { useDatabases } from "../data/databases";
import { firstTelling, getFeatNews, newFeatsOf, subscribeFeatNews } from "../data/feat-news";
import { listFeats, type PendingRun } from "../data/feat-store";
import { listRuns } from "../data/run-store";
import { Label, Section } from "../kit/chrome";
import { afterPaint } from "../nav/after-paint";
import { earnedSheet } from "./earned-sheet";
import { readMoved, type Moved } from "./read";
import { FeatRow } from "./rows";
import { FeatSheet } from "./sheet";
import type { SheetModel } from "./sheet-model";
import { featName, groupAnnouncement, movedLine } from "./words";

const NONE: readonly string[] = [];

/** The ids of the feats the game of `runId` earned and no screen has forgotten, as they land. */
export function useNewFeats(runId: string | null): readonly string[] {
  return useSyncExternalStore(
    subscribeFeatNews,
    () => (runId == null ? NONE : newFeatsOf(runId)),
    () => NONE,
  );
}

const landedOf = (runId: string | null): boolean => runId != null && getFeatNews().landed.has(runId);

/**
 * The group for the game of `runId`. `pending` builds the run the screen will write when the game is a win that is not written yet (feat-store.ts, `previewFeats`); it is read when a row is pressed and when the
 * facts have landed, never in a render. Two rows never share a place: the group is one block of rows and, under them, the progress line.
 */
// `kept`: a game reopened from History passes the feats its run earned (feat-store.ts, featsOfRun). They are shown as they are, with no haptic, no announcement and no progress line: the game is not new.
export function FeatsEarned({ runId, pending, onOpenHistory, kept = null }: { runId: string | null; pending: () => PendingRun | null; onOpenHistory: (history: { refId: string; kind: RunRecord["kind"] }) => void; kept?: readonly string[] | null }) {
  const w = useWords();
  const { catalog, user } = useDatabases();
  const setting = useStore(tableSettings, (state) => state.settings.feats);
  const progressOn = useStore(tableSettings, (state) => state.settings.featsProgress);
  const fresh = useNewFeats(runId);
  const ids = kept ?? fresh;
  const landed = useSyncExternalStore(
    subscribeFeatNews,
    () => landedOf(runId),
    () => false,
  );
  const [moved, setMoved] = useState<readonly Moved[]>([]);
  const [sheet, setSheet] = useState<SheetModel | null>(null);
  const shown = setting === "on" && runId != null;
  const pendingRun = useEffectEvent(pending);
  const feats = ids.flatMap((id) => FEAT_BY_ID.get(id) ?? []);

  // The one haptic and the one announcement, the first time the group is shown for the game: not again on a re-render, a return to the screen (Activity runs the effect again) or a change of setting.
  const names = feats.map((feat) => featName(feat, w)).join("\u0000");
  useEffect(() => {
    if (!shown || runId == null || names === "" || kept != null) return;
    if (!firstTelling(runId)) return;
    tickSent();
    announce(groupAnnouncement(names.split("\u0000"), wordsNow()));
  }, [shown, runId, names, kept]);

  // What the game moved, once its facts have landed and while Progress is on. The judge runs after a paint, not in the frame that shows the group.
  const wanted = shown && progressOn && landed && runId != null && kept == null;
  useEffect(() => {
    if (!wanted || runId == null) return undefined;
    return afterPaint(() => setMoved(readMoved(catalog, user, runId, pendingRun())));
  }, [wanted, runId, catalog, user, ids]);

  const open = (feat: Feat) => {
    const run = listRuns(user).find((one) => one.id === runId) ?? null;
    const held = listFeats(user).find((row) => row.id === feat.id);
    const game = run ?? pending()?.run ?? null;
    setSheet(earnedSheet(catalog, feat, held?.earnedAt ?? Date.now(), game, run != null));
  };

  // A line from an earlier read is not shown once Progress is turned off.
  const line = wanted ? moved : [];
  if (!shown || (feats.length === 0 && line.length === 0)) return null;
  return (
    <View testID="feats-earned-group" className="mt-8">
      {feats.length > 0 ? (
        <>
          <Section title={w.ftEarnedHead} testID="feats-earned" />
          <View className="gap-1.5 pt-1">
            {feats.map((feat) => (
              <FeatRow key={feat.id} feat={feat} onPress={() => open(feat)} />
            ))}
          </View>
        </>
      ) : null}
      {line.length > 0 ? (
        <Label className="mt-2" testID="feats-progress-line">
          {line.map((one) => movedLine(one.feat, one.progress, w)).join(" · ")}
        </Label>
      ) : null}
      {sheet ? (
        <FeatSheet
          model={sheet}
          onClose={() => setSheet(null)}
          onHistory={(history) => {
            setSheet(null);
            onOpenHistory(history);
          }}
        />
      ) : null}
    </View>
  );
}
