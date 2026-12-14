// "Streaks and pace" (docs/design-system.md, Profile): the longest winning and losing run, the current one, games a week and the longest game.
import type { Pace } from "../../../campaign/profile/pace";
import { scenarioName } from "../../data/campaign-data";
import { durationWords } from "../../history/words";
import { FactRow } from "../rows";
import { streakWords, weeklyWords } from "../words";
import { Block, Columns } from "./block";

type Fact = { id: string; title: string; figure: string; line?: string | null };

export function PaceSection({ pace, wide }: { pace: Pace; wide: boolean }) {
  const facts: Fact[] = [
    ...(pace.longestWin > 0 ? [{ id: "win", title: "Longest winning streak", figure: String(pace.longestWin) }] : []),
    ...(pace.longestLoss > 0 ? [{ id: "loss", title: "Longest losing streak", figure: String(pace.longestLoss) }] : []),
    ...(pace.current ? [{ id: "current", title: "Current streak", figure: streakWords(pace.current) }] : []),
    ...(pace.perWeek == null ? [] : [{ id: "weekly", title: "Games a week", figure: weeklyWords(pace.perWeek), line: "On average, from your first game to your last" }]),
    ...(pace.longest ? [{ id: "longest", title: "Longest game", figure: durationWords(pace.longest.activeMs), line: scenarioName(pace.longest.scenarioId) }] : []),
  ];
  if (facts.length === 0) return null;
  return (
    <Block id="pace" title="Streaks and pace">
      <Columns wide={wide}>
        {facts.map((fact) => (
          <FactRow key={fact.id} testID={`profile-pace-${fact.id}`} title={fact.title} figure={fact.figure} line={fact.line} said={`${fact.title}, ${fact.figure}${fact.line ? `, ${fact.line}` : ""}`} />
        ))}
      </Columns>
    </Block>
  );
}
