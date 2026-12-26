// The list of the game's rounds, newest first, each with its figures (docs/design-system-table.md, Reading panels): a tap opens that round. It stands in the panel's place on a phone and beside the lines on a wide window.
import { Pressable, View } from "react-native";

import { useFocusRing } from "../../../ui/focus-ring.ts";
import { Text } from "../../../ui/text.tsx";
import { withAlphaHex } from "../../../ui/tokens.ts";
import { touch, useUiScale } from "../../../ui/ui-scale.ts";
import { useTableTokens } from "../../../ui/use-table-tokens.ts";
import { useWords } from "../../../ui/words/index.ts";
import type { RoundFigures, Scoring } from "../../store/round-figures.ts";
import { bestWords, questFailed, questWords, threatWords } from "./log-words.ts";

/** A round of the list; `figures` null for the Setup and for a round kept with none. `playing`: the game is on and this is its round. `result`: how the game ended, on its last round. */
export type RoundRow = { round: number; figures: RoundFigures | null; playing: boolean; result: "lost" | "won" | null };

function Row({ row, selected, ally, onPick }: { row: RoundRow; selected: boolean; ally: number | undefined; onPick: (round: number) => void }) {
  const t = useTableTokens();
  const s = useUiScale();
  const w = useWords();
  const ring = useFocusRing(true);
  const { round, figures, playing, result } = row;
  const name = round === 0 ? w.logSetup : w.pausesRound({ round });
  const quest = figures ? questWords(figures, w) : null;
  const threat = figures ? threatWords(figures, ally, w) : null;
  const lost = figures && figures.lost.length > 0 ? figures.lost.join(", ") : null;
  const state = playing ? w.logInPlay : result === "lost" ? w.statusLost : result === "won" ? w.statusWon : null;
  const score = figures?.score != null && state == null ? String(figures.score) : null;
  const muted = selected ? "text-ink" : "text-inkMuted";
  const said = [name, state, score && `${w.logScoreIf}: ${score}`, quest && `${w.phaseName.Quest ?? ""}: ${quest}`, threat && `${w.threatTitle}: ${threat.said}`, lost && `${w.logLost}: ${lost}`].filter(Boolean).join(". ");
  return (
    <Pressable {...ring.props} testID={`log-round-${round}`} accessibilityRole="button" accessibilityLabel={said} accessibilityState={{ selected }} aria-current={selected} onPress={() => onPick(round)}>
      {({ pressed }) => (
        <View style={{ minHeight: touch(s, 44), justifyContent: "center", borderRadius: 12 * s, paddingHorizontal: 10 * s, paddingVertical: 7 * s, gap: 1 * s, backgroundColor: withAlphaHex(t.ink, selected ? 0.08 : pressed ? 0.06 : 0), ...ring.style }}>
          {selected ? <View style={{ position: "absolute", left: 0, top: 8 * s, bottom: 8 * s, width: 3 * s, borderRadius: 2 * s, backgroundColor: t.ink }} /> : null}
          <View className="flex-row items-center justify-between gap-3">
            <Text className="shrink font-display text-heading text-ink">{name}</Text>
            {state ? <Text className={`text-label ${result === "lost" ? "text-inkDanger" : muted}`}>{state}</Text> : null}
            {score ? <Text className="font-semibold text-body text-ink">{score}</Text> : null}
          </View>
          {quest && figures ? <Text className={`text-label ${questFailed(figures) ? "text-inkDanger" : muted}`}>{`${w.phaseName.Quest ?? ""} ${quest}`}</Text> : null}
          {threat ? <Text className={`text-label ${muted}`}>{`${w.threatTitle} ${threat.text}`}</Text> : null}
          {lost ? <Text className="text-label text-inkDanger">{`${w.logLost}: ${lost}`}</Text> : null}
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
      <View style={{ paddingHorizontal: 10 * s }}>
        {best ? <Text className="text-label text-ink">{`${w.logBest}: ${bestWords(best, w)}`}</Text> : null}
        <Text className="text-right text-label text-inkMuted">{w.logScoreIf}</Text>
      </View>
      {rows.map((row) => (
        <Row key={row.round} row={row} selected={row.round === viewed} ally={ally} onPick={onPick} />
      ))}
    </View>
  );
}
