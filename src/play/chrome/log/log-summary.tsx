// The round in figures over the Log's lines (docs/design-system-table.md, Reading panels): the quest, each player's threat, the heroes lost, the score of a win on that table and the player's best win.
import { View } from "react-native";

import { Text } from "../../../ui/text.tsx";
import { withAlphaHex } from "../../../ui/tokens.ts";
import { useUiScale } from "../../../ui/ui-scale.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { useWords } from "../../../ui/words/index.ts";
import type { RoundFigures, Scoring } from "../../store/round-figures.ts";
import { bestWords, questFailed, questWords, threatWords } from "./log-words.ts";

type Best = ReturnType<Scoring["best"]>;

function Figure({ label, value, said, bad = false, stacked }: { label: string; value: string; said?: string; bad?: boolean; stacked: boolean }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${said ?? value}`} className={stacked ? "shrink" : "flex-row justify-between gap-3"}>
      <Text className="text-label text-inkMuted">{label}</Text>
      <Text className={`shrink font-semibold text-label ${stacked ? "" : "text-right"} ${bad ? "text-inkDanger" : "text-ink"}`}>{value}</Text>
    </View>
  );
}

/** `best`: null where the list of rounds beside it says it, or with no win. `line`: one line, for a window with no height for more. `across`: the figures side by side, for a wide panel. `playing`: the round on the table, whose score is the score now. */
export function LogSummary({ figures, best, ally, playing, layout }: { figures: RoundFigures; best: Best; ally: number | undefined; playing: boolean; layout: "line" | "column" | "across" }) {
  const t = useTableTokens();
  const s = useUiScale();
  const w = useWords();
  const quest = questWords(figures, w);
  const threat = threatWords(figures, ally, w);
  const scoreLabel = playing ? w.logScoreNow : w.logScoreIf;
  if (layout === "line") {
    return (
      <View testID="log-summary" className="flex-row flex-wrap justify-between gap-x-3">
        <Text className={`text-label ${questFailed(figures) ? "text-inkDanger" : "text-ink"}`}>{`${groupQuest(w)} ${quest ?? w.logQuestNone}`}</Text>
        {figures.score != null ? <Text accessibilityLabel={`${scoreLabel}: ${figures.score}`} className="font-semibold text-label text-ink">{w.logScoreShort({ score: figures.score })}</Text> : null}
      </View>
    );
  }
  const stacked = layout === "across";
  return (
    <View testID="log-summary" className={stacked ? "flex-row flex-wrap justify-between" : ""} style={{ borderRadius: 12 * s, paddingHorizontal: 12 * s, paddingVertical: 8 * s, gap: (stacked ? 20 : 3) * s, backgroundColor: withAlphaHex(t.ink, 0.06) }}>
      <Figure stacked={stacked} label={groupQuest(w)} value={quest ?? w.logQuestNone} bad={questFailed(figures)} />
      <Figure stacked={stacked} label={w.threatTitle} value={threat.text} said={threat.said} />
      <Figure stacked={stacked} label={w.logLost} value={figures.lost.length > 0 ? figures.lost.join(", ") : w.logNone} bad={figures.lost.length > 0} />
      {figures.score != null ? <Figure stacked={stacked} label={scoreLabel} value={String(figures.score)} /> : null}
      {best ? <Figure stacked={stacked} label={w.logBest} value={bestWords(best, w)} /> : null}
    </View>
  );
}

const groupQuest = (w: ReturnType<typeof useWords>): string => w.phaseName.Quest ?? "Quest";
