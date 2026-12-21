// The won runs a screen of a progression reads (docs/brief.md, Progression). The first paint reads the table as it is; the queued runs are written after the render, when the screen takes the
// focus, so a read in a render never notifies a store (.claude/rules/code-standards.md, The React Compiler). A game won since the screen was left reads on its return.
import { useFocusEffect } from "expo-router";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { useCallback, useState } from "react";

import type { JudgedRun } from "../../campaign/progression/judge";
import { keepSame } from "../data/keep-same";
import { listWonRuns } from "../data/progression-data";

/** The won runs, as the judge reads them; `enabled` false reads none (a screen with no progression to judge pays nothing). */
export function useWonRuns<TRun>(user: BaseSQLiteDatabase<"sync", TRun>, enabled: boolean = true): JudgedRun[] {
  const [wins, setWins] = useState<JudgedRun[]>(() => (enabled ? listWonRuns(user, false) : []));
  useFocusEffect(
    useCallback(() => {
      if (enabled) setWins((held) => keepSame(held, listWonRuns(user)));
    }, [user, enabled]),
  );
  return wins;
}
