// The Log's own state and what it reads of the game (log-panel.tsx draws it): the round the player went to, the filter and whether the list of rounds is open. Mounted while the panel is open.
import { useState } from "react";
import { Platform } from "react-native";
import { useStore } from "zustand";

import { useSizeClass } from "../../../ui/use-size-class.ts";
import type { LogNames } from "../../store/log.ts";
import { logSections, threatTrack, type LogFilter } from "../../store/log-entries.ts";
import { roundFigures, type Scoring } from "../../store/round-figures.ts";
import { logPage, type RoundLog } from "../../store/rounds.ts";
import type { TableStore } from "../../store/store.ts";
import { LogPanel, type LogView } from "./log-panel.tsx";
import type { RoundRow } from "./log-rounds.tsx";

/** What the Log reads with, from the screens: the names of its lines, and the score src/play does not count. */
export type LogSource = { names: LogNames; scoring: Scoring };

export function LogReading({ store, log: { names, scoring }, latest, wide, onClose }: { store: TableStore; log: LogSource; latest: boolean; wide: boolean; onClose: () => void }) {
  const game = useStore(store, (state) => state.game);
  const roundSteps = useStore(store, (state) => state.roundSteps);
  const roundNotes = useStore(store, (state) => state.roundNotes);
  const earlier = useStore(store, (state) => state.earlier);
  // The earlier round the player went back to, or null: the panel then follows the round being played.
  const [viewed, setViewed] = useState<number | null>(null);
  const [filter, setFilter] = useState<LogFilter>("all");
  const [listed, setListed] = useState(false);
  // Read once, as the panel opens.
  const [best] = useState(() => scoring.best());
  const { round } = game;
  // An Undo can make it the round being played again.
  if (viewed === round) setViewed(null);
  const short = useSizeClass().short;
  const page = logPage({ earlier, roundSteps, roundNotes }, round, viewed);
  const over = game.lost || game.stageCleared;
  const rounds: readonly RoundLog[] = [...earlier, { round, steps: roundSteps, notes: roundNotes }];
  const rows: RoundRow[] = rounds.map((log) => ({ round: log.round, figures: roundFigures(log, game, names, scoring), playing: log.round === round && !over, result: log.round !== round ? null : game.lost ? "lost" as const : game.stageCleared ? "won" as const : null })).reverse();
  const threat = filter === "threat";
  const view: LogView = {
    page,
    current: round,
    sections: threat ? [] : logSections(page, names, filter),
    threat: threat ? threatTrack(rounds, names) : null,
    figures: rows.find((row) => row.round === page.round)?.figures ?? null,
    rows,
    best,
    ally: game.ally,
  };
  return (
    <LogPanel
      view={view}
      filter={filter}
      listed={listed}
      // In a browser window with height the sheet opens at the newest line.
      latest={latest || (Platform.OS === "web" && !short)}
      wide={wide}
      short={short}
      onPage={(next) => {
        setViewed(next);
        setListed(false);
        // A round picked from the list or by its button is read whole or by the filter the player set; the Threat list is every round's.
        if (threat) setFilter("all");
      }}
      onFilter={(next) => {
        setFilter(next);
        setListed(false);
      }}
      onList={setListed}
      onClose={onClose}
    />
  );
}
