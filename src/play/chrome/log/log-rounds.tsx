// The list of the game's rounds, newest first, each with its figures (docs/design-system-table.md, Reading panels): a tap opens that round. It stands in the panel's place on a phone and beside the lines on a wide window.
import { Pressable, View } from "react-native";

import { useFocusRing } from "../../../ui/focus-ring.ts";
import { Text } from "../../../ui/text.tsx";
import { withAlphaHex } from "../../../ui/tokens.ts";
import { touch, useUiScale } from "../../../ui/ui-scale.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { useWords } from "../../../ui/words/index.ts";
import type { RoundFigures } from "../../store/log/round-figures.ts";
import { questWords, roundWords, threatWords } from "./log-words.ts";

/** A round of the list; `figures` null for the Setup and for a round kept with none. */
export type RoundRow = { round: number; figures: RoundFigures | null };

function Row({ row, selected, ally, onPick }: { row: RoundRow; selected: boolean; ally: number | undefined; onPick: (round: number) => void }) {
  const t = useTableTokens();
  const s = useUiScale();
  const w = useWords();
  const ring = useFocusRing(true);
  const { round, figures } = row;
  const name = roundWords(round, w);
  const quest = figures ? questWords(figures, w) : null;
  const threat = figures ? threatWords(figures, ally, w) : null;
  const lost = figures && figures.lost.length > 0 ? `${w.logLost}: ${figures.lost.join(", ")}` : null;
  const score = figures?.score ?? null;
  const questLine = quest && `${w.phaseName.Quest ?? ""} ${quest}`;
  const line = [questLine, threat && `${w.threatTitle} ${threat.text}`].filter(Boolean).join(" · ");
  const said = [name, score != null && `${w.resScore} ${score}`, questLine, threat && `${w.threatTitle} ${threat.said}`, lost].filter(Boolean).join(". ");
  return (
    <Pressable {...ring.props} testID={`log-round-${round}`} accessibilityRole="button" accessibilityLabel={said} accessibilityState={{ selected }} aria-current={selected} onPress={() => onPick(round)}>
      {({ pressed }) => (
        <View style={{ minHeight: touch(s, 44), justifyContent: "center", borderRadius: 12 * s, paddingHorizontal: 10 * s, paddingVertical: 7 * s, gap: 1 * s, backgroundColor: withAlphaHex(t.ink, selected ? 0.08 : pressed ? 0.06 : 0), ...ring.style }}>
          {selected ? <View style={{ position: "absolute", left: 0, top: 8 * s, bottom: 8 * s, width: 3 * s, borderRadius: 2 * s, backgroundColor: t.ink }} /> : null}
          <View className="flex-row items-center justify-between gap-3">
            <Text className="shrink font-display text-heading text-ink">{name}</Text>
            {score != null ? <Text className="font-semibold text-body text-ink">{score}</Text> : null}
          </View>
          {line ? <Text className={`text-label ${selected ? "text-ink" : "text-inkMuted"}`}>{line}</Text> : null}
          {lost ? <Text className="text-label text-inkDanger">{lost}</Text> : null}
        </View>
      )}
    </Pressable>
  );
}

/** `best`: the score of the player's best win. `titled`: the list stands beside the lines, so it names itself. */
export function LogRounds({ titled = false, rows, viewed, best, ally, onPick }: { titled?: boolean; rows: readonly RoundRow[]; viewed: number | null; best: number | null; ally: number | undefined; onPick: (round: number) => void }) {
  const s = useUiScale();
  const w = useWords();
  return (
    <View testID="log-rounds" style={{ gap: 4 * s }}>
      <View className="flex-row items-end justify-between gap-3" style={{ paddingHorizontal: 10 * s }}>
        <View className="shrink">
          {titled ? (
            <Text accessibilityRole="header" className="font-display text-heading text-ink">
              {w.logRounds}
            </Text>
          ) : null}
          {best != null ? <Text className="text-label text-ink">{`${w.logBest} ${best}`}</Text> : null}
        </View>
        <Text className="text-label text-inkMuted">{w.resScore}</Text>
      </View>
      {rows.map((row) => (
        <Row key={row.round} row={row} selected={row.round === viewed} ally={ally} onPick={onPick} />
      ))}
    </View>
  );
}
