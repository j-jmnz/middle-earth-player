// What both levels of the Feats screen read and share (docs/design-system-feats.md, Feats screen): the feats read on focus (read.ts) and the sheet a press builds from them. The first level and a family's page each
// hold their own copy, since each is its own route; a screen left drops its sheet, so Back never returns to an open one.
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

import type { Feat } from "../../campaign/feats/catalogue";
import { scenarioName } from "../data/campaign-data";
import { cardNames } from "../data/card-names";
import { useDatabases } from "../data/databases";
import { NO_FEATS, readFeats, type FeatsData } from "./read";
import { aheadModel, earnedModel, type SheetModel } from "./sheet-model";

export type FeatsRead = {
  data: FeatsData;
  sheet: SheetModel | null;
  // A press on a feat builds its sheet from what was read: the record of an earned feat, the progress of one not earned.
  open: (feat: Feat) => void;
  closeSheet: () => void;
  // Reads again (a printed line ticked by hand).
  reread: () => void;
  // The time each earned feat was earned, for the cells.
  earnedAt: ReadonlyMap<string, number>;
};

export function useFeats(): FeatsRead {
  const { catalog, user } = useDatabases();
  const [data, setData] = useState<FeatsData>(NO_FEATS);
  const [sheet, setSheet] = useState<SheetModel | null>(null);
  const load = useCallback(() => setData(readFeats(catalog, user)), [catalog, user]);
  // Read when the screen is shown; the sheet ends when it is left.
  useFocusEffect(
    useCallback(() => {
      load();
      return () => setSheet(null);
    }, [load]),
  );
  const open = (feat: Feat) => {
    const row = data.earned.get(feat.id);
    if (!row) {
      setSheet(aheadModel(feat, data.progress.get(feat.id)));
      return;
    }
    const run = row.runId == null ? null : (data.runs.get(row.runId) ?? null);
    const names = cardNames(catalog, run?.heroes.flat() ?? []);
    setSheet(earnedModel(feat, row.earnedAt, run, run != null, scenarioName, (code) => names.get(code) ?? code));
  };
  const earnedAt = new Map([...data.earned].map(([id, row]) => [id, row.earnedAt]));
  return { data, sheet, open, closeSheet: () => setSheet(null), reread: load, earnedAt };
}
