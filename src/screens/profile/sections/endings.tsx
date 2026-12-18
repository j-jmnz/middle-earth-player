// "Defeats" and "Threat" (docs/design-system.md, Profile): the causes of the lost games, in all and by quest, then the threat at the end and
// the closest escapes. A section with nothing to show is not drawn.
import type { Endings } from "../../../campaign/profile/endings";
import { scenarioName } from "../../data/campaign-data";
import { FactRow } from "../rows";
import { causeLine, escapeLine, lossWords, threatLine, threatWords } from "../words";
import { Block, Columns } from "./block";
import { useWords } from "../../../ui/words";

const slug = (words: string): string => words.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function EndingsSections({ endings, wide }: { endings: Endings; wide: boolean }) {
  const w = useWords();
  const { losses, threat, escapes } = endings;
  return (
    <>
      {losses.games > 0 ? (
        <Block id="endings" title={w.pfDefeats}>
          <Columns wide={wide}>
            {[
              ...losses.causes.map((one) => <FactRow key={`all:${one.cause}`} testID={`profile-endings-${slug(one.cause)}`} title={one.cause} figure={lossWords(one.games, w)} said={`${one.cause}, ${lossWords(one.games, w)}`} />),
              ...losses.byScenario.map((quest) => {
                const name = scenarioName(quest.scenarioId);
                const line = causeLine(quest.causes, undefined, w);
                return <FactRow key={quest.scenarioId} testID={`profile-endings-quest-${quest.scenarioId}`} title={name} figure={lossWords(quest.games, w)} line={line} said={`${name}, ${lossWords(quest.games, w)}, ${line}`} />;
              }),
            ]}
          </Columns>
        </Block>
      ) : null}
      {threat || escapes.length > 0 ? (
        <Block id="threat" title={w.pfThreat}>
          <Columns wide={wide}>
            {[
              ...(threat ? [<FactRow key="average" testID="profile-threat-average" title={w.pfThreatAtEnd} figure={threatWords(threat.average)} line={threatLine(threat.games, w)} said={`${w.pfThreatAtEnd}, ${threatWords(threat.average)}, ${threatLine(threat.games, w)}`} />] : []),
              ...escapes.map((escape) => {
                const name = scenarioName(escape.scenarioId);
                const line = escapeLine(escape.rounds, escape.endedAt, w);
                return <FactRow key={escape.runId} testID={`profile-threat-escape-${escape.runId}`} title={w.pfCloseCall({ name })} figure={w.pfThreatFigure({ threat: escape.threat })} line={line} said={w.pfCloseCallSaid({ name, threat: escape.threat, line })} />;
              }),
            ]}
          </Columns>
        </Block>
      ) : null}
    </>
  );
}
