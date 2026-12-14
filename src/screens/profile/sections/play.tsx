// "In play" (docs/design-system.md, Profile): what the play facts of the finished games say. It says how many games they come from when that is
// fewer than all of them.
import type { PlayFigures } from "../../../campaign/profile/play-figures";
import { scenarioName } from "../../data/campaign-data";
import { plural } from "../../history/words";
import { FactRow } from "../rows";
import { countsLine, perGameWords, sourceWords } from "../words";
import { Block, Columns } from "./block";

type Fact = { id: string; title: string; figure: string; line?: string | null };

export function PlaySection({ play, wide }: { play: PlayFigures; wide: boolean }) {
  const facts: Fact[] = [
    { id: "enemies", title: "Enemies destroyed", figure: String(play.enemies) },
    ...(play.byPhase.length > 0 ? [{ id: "phase", title: "Destroyed by phase", figure: String(play.byPhase.reduce((sum, one) => sum + one.destroyed, 0)), line: countsLine(play.byPhase.map((one) => ({ name: one.phase, count: one.destroyed }))) }] : []),
    ...(play.byTrait.length > 0 ? [{ id: "trait", title: "Destroyed by trait", figure: String(play.byTrait.reduce((sum, one) => sum + one.destroyed, 0)), line: countsLine(play.byTrait.map((one) => ({ name: one.trait, count: one.destroyed })), 5) }] : []),
    { id: "attack", title: "Biggest attack", figure: String(play.biggestAttack) },
    { id: "explored", title: "Locations explored", figure: String(play.explored) },
    ...(play.largestPush == null ? [] : [{ id: "push", title: "Most characters on one quest", figure: String(play.largestPush), line: "Committed to a quest that succeeded" }]),
    { id: "heroes", title: "Heroes lost", figure: String(play.heroesDestroyed) },
    { id: "allies", title: "Allies lost", figure: String(play.alliesDestroyed) },
    ...play.deadliest.map((quest) => ({ id: `deadly-${quest.scenarioId}`, title: scenarioName(quest.scenarioId), figure: perGameWords(quest.perGame), line: `Heroes lost a game · ${plural(quest.games, "game")}` })),
  ];
  return (
    <Block id="play" title="In play" note={sourceWords(play.games, play.of)}>
      <Columns wide={wide}>
        {facts.map((fact) => (
          <FactRow key={fact.id} testID={`profile-play-${fact.id}`} title={fact.title} figure={fact.figure} line={fact.line} said={`${fact.title}, ${fact.figure}${fact.line ? `, ${fact.line}` : ""}`} />
        ))}
      </Columns>
    </Block>
  );
}
