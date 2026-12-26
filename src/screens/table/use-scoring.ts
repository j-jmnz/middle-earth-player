// What the table's Log says of the score (play/store/log/round-figures.ts, Scoring), which src/play does not count: the score of a table, and the player's best win of this scenario from History.
import { useMemo } from "react";

import { bestWin } from "../../campaign/profile/best-win";
import { scoreOf } from "../../campaign/score";
import type { Scoring } from "../../play/store/log/round-figures";
import { useDatabases } from "../data/databases";
import { wonRuns } from "../data/run-store";
import type { OpenedTable } from "./view";

/** `seats`: the players of this game. `difficulty`: null for a table with none known, or one that is watched, which has no best win. */
export function useScoring(session: OpenedTable, scenarioId: string, seats: number, difficulty: string | null): Scoring {
  const { user } = useDatabases();
  const cards = session.world.cards;
  return useMemo(
    () => ({
      of: (state) => scoreOf(state, cards).score,
      best: () => (difficulty == null ? null : bestWin(wonRuns(user, scenarioId), { scenarioId, seatCount: seats, difficulty })),
    }),
    [user, cards, scenarioId, seats, difficulty],
  );
}
