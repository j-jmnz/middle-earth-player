// The list of the game's rounds, newest first, each with its figures (docs/design-system-table.md, Reading panels): a tap opens that round. It stands in the panel's place on a phone and beside the lines on a wide window.
import { Pressable, View } from "react-native";

import { useFocusRing } from "../../../ui/focus-ring.ts";
import { Text } from "../../../ui/text.tsx";
import { withAlphaHex } from "../../../ui/tokens.ts";
import { touch, useUiScale } from "../../../ui/ui-scale.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { useWords } from "../../../ui/words/index.ts";
import type { RoundFigures, Scoring } from "../../store/round-figures.ts";
import { bestWords, questWords, threatWords } from "./log-words.ts";

/** A round of the list; `figures` null for the Setup and for a round kept with none. `playing`: the game is on and this is its round. */
export type RoundRow = { round: number; figures: RoundFigures | null; playing: boolean };

function Row({ row, selected, ally, onPick }: { row: RoundRow; selected: boolean; ally: number | undefined; onPick: (round: number) => void }) {
  const t = useTableTokens();
  const s = useUiScale();
  const w = useWords();
  const ring = useFocusRing(true);
  const { round, figures, playing } = row;
  const name = round === 0 ? w.logSetup : w.pausesRound({ round });
  const quest = figures ? questWords(figures, w) : null;
  const threat = figures ? threatWords(figures, ally, w) : null;
  const lost = figures && figures.lost.length > 0 ? figures.lost.join(", ") : null;
  const score = playing ? w.logInPlay : figures?.score != null ? String(figures.score) : null;
  const said = [name, playing ? score : score && `${w.logScoreIf}: ${score}`, quest && `${w.phaseName.Quest ?? ""}: ${quest}`, threat && `${w.threatTitle}: ${threat.said}`, lost && `${w.logLost}: ${lost}`].filter(Boolean).join(". ");
  return (
    <Pressable {...ring.props} testID={`log-round-${round}`} accessibilityRole="button" accessibilityLabel={said} accessibilityState={{ selected }} aria-current={selected} onPress={() => onPick(round)}>
      {({ pressed }) => (
        <View style={{ minHeight: touch(s, 44), justifyContent: "center", borderRadius: 12 * s, paddingHorizontal: 10 * s, paddingVertical: 7 * s, gap: 1 * s, backgroundColor: withAlphaHex(t.ink, selected ? 0.1 : pressed ? 0.06 : 0), ...ring.style }}>
          <View className="flex-row items-baseline justify-between gap-3">
            <Text className="shrink font-display text-heading text-ink">{name}</Text>
            {score ? <Text className={playing ? "text-label text-inkMuted" : "font-semibold text-body text-ink"}>{score}</Text> : null}
          </View>
          {quest ? <Text className="text-label text-inkMuted">{`${w.phaseName.Quest ?? ""} ${quest}`}</Text> : null}
          {threat ? <Text className="text-label text-inkMuted">{`${w.threatTitle} ${threat.text}`}</Text> : null}
          {lost ? <Text className="text-label text-danger">{`${w.logLost}: ${lost}`}</Text> : null}
        </View>
      )}
    </Pressable>
  );
}

/** `titled`: the list stands beside the lines, so it names itself. */
export function LogRounds({ titled = false, rows, viewed, best, ally, onPick }: { titled?: boolean; rows: readonly RoundRow[]; viewed: number | null; best: ReturnType<Scoring["best"]>; ally: number | undefined; onPick: (round: number) => void }) {
  const s = useUiScale();
  const w = useWords();
  return (
    <View testID="log-rounds" style={{ gap: 4 * s }}>
      {titled ? (
        <Text accessibilityRole="header" className="font-display text-heading text-ink" style={{ paddingHorizontal: 10 * s }}>
          {w.logRounds}
        </Text>
      ) : null}
      <View className="flex-row flex-wrap justify-between gap-x-3" style={{ paddingHorizontal: 10 * s }}>
        <Text className="text-label text-inkMuted">{best ? `${w.logBest}: ${bestWords(best, w)}` : ""}</Text>
        <Text className="text-label text-inkMuted">{best ? w.resScore : w.logScoreIf}</Text>
      </View>
      {rows.map((row) => (
        <Row key={row.round} row={row} selected={row.round === viewed} ally={ally} onPick={onPick} />
      ))}
    </View>
  );
}
