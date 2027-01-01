// The progressions' journeys the Campaigns hub reads (docs/design-system.md, Campaigns (campaign list)): read on focus with the saves, kept while they read the same.
import { useCallback, useState } from "react";

import { useDatabases } from "../data/databases";
import { keepSame } from "../data/keep-same";
import { saveWrittenAt } from "./data";
import { useProgressions } from "../data/progression-store";
import { readJourneys, type Journey } from "./hub";

/** The journeys that are not archived, when each campaign save was written (so the journey played last is the hero), and `read`, which reads both again. A player with none of those pays for neither. */
export function useJourneys(): { journeys: Journey[]; writtenAt: Record<string, number>; hasProgression: boolean; read: () => void } {
  const { user } = useDatabases();
  const progressions = useProgressions();
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [writtenAt, setWrittenAt] = useState<Record<string, number>>({});
  const read = useCallback(() => {
    const shown = progressions.filter((item) => item.archivedAt === undefined);
    setJourneys((held) => keepSame(held, readJourneys(user, shown)));
    setWrittenAt((held) => keepSame(held, shown.length === 0 ? {} : Object.fromEntries(saveWrittenAt(user))));
  }, [user, progressions]);
  return { journeys, writtenAt, hasProgression: progressions.length > 0, read };
}
